import { halt, lamps } from './halt.mjs'
import { lightingPlan } from './plan.mjs'
import { decodeImage } from '../png.mjs'
import { mistTexture, atmosphere } from '../atmosphere.mjs'
import { smooth, sat } from './rig.mjs'
const { abs, sin, cos, min, max, exp, round, floor } = Math
export function lighting(image, recipe) {
  const { cold, wet, seed: sceneSeed, beams, mist: mistAmount } = recipe
  const layers = atmosphere('sunlit', image, [
    { kind: 'rays', strength: 0.8, x: 91, y: 56 },
    { kind: 'haze', strength: 0.87, y: 168, h: 86 },
  ]).layers
  const mist = decodeImage(mistTexture(), 'fog').pixels
  const fogs = layers.filter((e) => e.brush === 'mist')
  const art = decodeImage(image, 'land')
  const W = 960,
    H = 540,
    N = W * H
  if (art.width < 640 || art.height < 360 || Math.abs(art.width / art.height - 16 / 9) > 0.08)
    throw Error('Use a 16:9 landscape of at least 640 by 360')
  const ink = Buffer.alloc(N * 4, 255),
    water = new Float32Array(N),
    limit = new Float32Array(N),
    plane = new Float32Array(N),
    shade = new Float32Array(N),
    wind = new Float32Array(N)

  function inside(x, y, pts) {
    let hit = false
    for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
      const a = pts[i],
        b = pts[i + 1],
        c = pts[j],
        d = pts[j + 1]
      if (y < b != y < d && x < ((c - a) * (y - b)) / (d - b) + a) hit = !hit
    }
    return hit
  }
  const gauss = (x, s) => exp(-(x * x) / (s * s))
  let seed = sceneSeed
  function rng() {
    return (seed = (seed * 16807) % 2147483647) / 2147483647
  }
  const R = Float32Array.from({ length: 65536 }, rng)
  function noise(x, y) {
    let a = floor(x),
      b = floor(y),
      p = (a + b * 271) & 65535,
      u = smooth(x - a),
      v = smooth(y - b)
    return (
      (R[p] * (1 - u) + R[(p + 1) & 65535] * u) * (1 - v) +
      (R[(p + 271) & 65535] * (1 - u) + R[(p + 272) & 65535] * u) * v
    )
  }
  // World-space depth layers and masks for the reflected lights and surface ripples.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let k = y * W + x,
        X = ((x + 0.5) * art.width) / W,
        Y = ((y + 0.5) * art.height) / H
      for (let c = 0; c < 3; c++) {
        let n = 0
        for (let j of [-0.42, 0.42])
          for (let i of [-0.42, 0.42]) n += art.pixels[4 * (floor(Y + j) * art.width + floor(X + i)) + c]
        ink[k * 4 + c] = n / 4
      }
      let r = ink[k * 4],
        g = ink[k * 4 + 1],
        b = ink[k * 4 + 2]
      const track = recipe.path[0] + x * recipe.path[1],
        dy = y - track
      if (recipe.land === 'halt') {
        const [pool, depth, opacity] = halt(inside, x, y, r, g, b, dy)
        water[k] = wet && pool ? 1 : 0
        limit[k] = depth
        shade[k] = opacity
      } else {
        const deep = dy < -35,
          close = dy > 65
        const dark = smooth((81 - g) / 66)
        limit[k] = deep ? 0.94 - 0.48 * dark : close ? 0.54 - 0.35 * dark : 0.67
        shade[k] = 1 - dark * 0.65
        water[k] = wet && dy > 78 && b > r && g >= r * 0.95 ? 1 : 0
        for (const zone of recipe.zones)
          if (inside(x, y, zone.points)) {
            limit[k] = zone.depth
            shade[k] = 0.24 + 0.76 * zone.depth
            water[k] = wet && zone.water ? 1 : 0
          }
      }
      plane[k] = dy
      wind[k] = noise(x * 0.12, y * 0.15)
    }
  // Feather the depth transition along painted edges. Hard polygon seams
  // would otherwise show up as cuts in both mist and directional light.
  if (recipe.land !== 'halt') {
    const copy = new Float32Array(N)
    for (const stride of [1, W, 1, W]) {
      for (let i = 0; i < N; i++) {
        const pos = stride === 1 ? i % W : Math.floor(i / W),
          end = stride === 1 ? W : H
        let sum = 0,
          count = 0
        for (let d = Math.max(-7, -pos); d <= Math.min(7, end - 1 - pos); d++) {
          sum += limit[i + d * stride]
          count++
        }
        copy[i] = sum / count
      }
      limit.set(copy)
    }
  }
  const plan = lightingPlan(recipe, ink, lamps)
  const dim = 1450,
    canopy = new Float32Array(dim * 720)
  for (let v = 0; v < 720; v++)
    for (let u = 0; u < dim; u++) {
      const x = u - 336
      let gap = 0
      for (const [center, width, strength] of plan.gaps) gap += strength * gauss(x - center, width)
      const fine = noise(u / 4, v / 5),
        mid = noise(u / 11, v / 13),
        coarse = noise(u / 34, v / 37)
      const leaf = coarse * 0.39 + mid * 0.39 + fine * 0.22 - 0.5
      const streak = 0.11 * cos(x * 0.34 + sin(x * 0.073)) + 0.12 * cos(x * 0.128)
      canopy[v * dim + u] = sat((gap * 0.56 + leaf * 1.8 + streak - 0.375) * 3.2)
    }
  let offX = 0,
    offY = 0
  const rayW = 320,
    rayH = 180,
    beam = new Float32Array(rayW * rayH),
    ground = new Float32Array(beam.length),
    edge = new Float32Array(beam.length),
    blur = new Float32Array(beam.length)
  const sun = 0.53
  // March from the hit layer towards the camera. Integrate sunlit openings
  // next to shadow, rejecting uninterrupted skylight.
  function volume(cx, cy, t) {
    offX = cx & 1
    offY = cy & 1
    cx -= offX
    cy -= offY
    for (let j = 0; j < rayH; j++)
      for (let i = 0; i < rayW; i++) {
        const x = cx + 2 * i,
          y = cy + 2 * j,
          k = y * W + x,
          m = j * rayW + i,
          depth = limit[k]
        const u = x - y * sun + 336 + 2.6 * sin(0.96 * t + 0.027 * x) + 1.4 * cos(t * 1.72 + y * 0.029),
          v = 49 + 0.72 * y + 5 * cos(t * 0.66 + x * 0.016)
        let vis = 0,
          local = 0
        const n = 20
        for (let l = 0; l < n; l++) {
          let z = depth * (1 - l / n),
            a = u + z * 7,
            b = v + z * 211,
            K = floor(b) * dim + floor(a),
            s = a - floor(a),
            p = b - floor(b)
          let w =
            (canopy[K] * (1 - s) + canopy[K + 1] * s) * (1 - p) +
            (canopy[K + dim] * (1 - s) + canopy[K + dim + 1] * s) * p
          if (!l) local = w
          const contrast = 1 - 0.5 * (canopy[K - 18] + canopy[K + 18])
          vis += w * (0.18 + 0.82 * contrast)
        }
        ground[m] = beams * local * shade[k]
        edge[m] = depth
        beam[m] = beams * (vis / n) * depth * (1.55 - 0.9 * smooth((plane[k] + 115) / 220))
      }
    for (let j = 0; j < rayH; j++)
      for (let i = 0; i < rayW; i++) {
        const m = j * rayW + i
        let v = beam[m] * 4,
          n = 4
        for (let d = -3; d <= 3; d++) {
          let a = i + round(d * sun),
            b = j + d
          if (!d || a < 0 || b < 0 || a >= 320 || b >= 180) continue
          let h = a + b * 320
          if (abs(edge[m] - edge[h]) > 0.11) continue
          v += beam[h] * (4 - abs(d))
          n += 4 - abs(d)
        }
        blur[m] = v / n
      }
  }
  function sample(x, y) {
    const m = max(0, min(179, (y + offY) >> 1)) * 320 + max(0, min(319, (x + offX) >> 1))
    return [ground[m], blur[m]]
  }
  const glow = new Float32Array(N),
    halo = new Float32Array(N)
  for (const [x0, y0, a] of plan.lamps) {
    const x = round(x0),
      y = round(y0)
    for (let j = -70; j <= 70; j++)
      for (let i = -70; i <= 70; i++) {
        if (x + i < 0 || x + i >= W || y + j < 0 || y + j >= H) continue
        let k = (y + j) * W + x + i,
          d = i * i + j * j
        glow[k] += a * (exp(-d / 131) * 0.84 + exp(-d / 800) * 0.37)
        halo[k] += a * exp(-d / 28)
      }
  }
  function landscape(frame, strength = 1, vignette = true) {
    const { t, cx, cy } = frame
    volume(cx, cy, t)
    const out = new Uint8ClampedArray(640 * 360 * 4),
      light = 1 + 0.09 * sin(t * 4) + 0.04 * cos(t * 13)
    const ripple = Float32Array.from(
      { length: 360 },
      (_, i) => sin(i * 1.36 + cy * 1.36 + t * 2.7) + sin(i * 0.67 + cy * 0.67 - t * 2.3),
    )
    const line = Float32Array.from({ length: 960 }, (_, i) => sin(i * 0.064 + t * 1.86))
    const u1 = round(t * fogs[0].speed),
      u2 = round(t * fogs[1].speed)
    for (let j = 0; j < 360; j++)
      for (let i = 0; i < 640; i++) {
        const x = cx + i,
          y = cy + j,
          k = y * W + x,
          m = min(179, (j + offY) >> 1) * 320 + min(319, (i + offX) >> 1),
          dy = plane[k],
          p = (j * 640 + i) * 4
        let ref = k,
          shimmer = 0
        if (water[k]) {
          const d = ripple[j] + line[x],
            dx = round(d * 1.3),
            dh = round(0.51 * d)
          if (water[k + dx + W * dh]) ref = k + dx + W * dh
          shimmer = max(0, d - 1.46) * (0.2 + wind[k]) * 0.14
        }
        let r = ink[ref * 4],
          g = ink[ref * 4 + 1],
          b = ink[ref * 4 + 2]
        const fy = floor(64 + (dy + 83) * 0.83),
          by = floor(64 + (dy - 145) * 1.01)
        let fog = 0
        if (fy >= 0 && fy < 128 && limit[k] > 0.46) {
          fog = mist[(fy * 512 + ((x - u1) & 511)) * 4 + 3] * fogs[0].alpha * 0.0057
          if (fy < 128) fog += mist[(fy * 512 + ((x - u2) & 511)) * 4 + 3] * fogs[1].alpha * 0.0027
        }
        if (by >= 0 && by < 128 && water[k]) fog = mist[4 * (by * 512 + ((x - u2) & 511)) + 3] * 0.00152
        if (recipe.land !== 'halt') fog *= smooth((limit[k] - 0.46) / 0.2)
        fog *= mistAmount
        const l = glow[k] * light,
          core = halo[k] * light
        const ray = strength * blur[m] * 0.88,
          spot = strength * ground[m] * 0.38
        const veil = ray * 0.54 + fog * strength
        const sunlit = 0.89 + spot * 0.58 - veil * 0.56
        let vign = vignette ? 1 - 0.22 * ((i - 315) ** 2 / 102400 + (j - 176) ** 2 / 32400) ** 2 * 0.52 : 1
        out[p] =
          ((r * 0.97 - 5) * sunlit +
            ray * (cold ? 80 : 168) +
            spot * (cold ? 17 : 53) +
            fog * 140 +
            l * 119 +
            core * 118 +
            shimmer * 140) *
          vign
        out[p + 1] =
          ((g + 2) * sunlit +
            ray * (cold ? 126 : 132) +
            spot * 31 +
            fog * 188 +
            l * 65 +
            core * 86 +
            shimmer * 172) *
          vign
        out[p + 2] =
          ((b * 1.09 + 6) * (sunlit - spot * 0.44) +
            ray * (cold ? 183 : 78) +
            fog * 198 +
            l * 8 +
            core * 22 +
            shimmer * 184) *
          vign
        out[p + 3] = 255
      }
    return out
  }

  return { landscape, sample, rng, plan, inside }
}
