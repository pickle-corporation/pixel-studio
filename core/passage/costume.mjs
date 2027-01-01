import { check } from '../io.mjs'
import { add, sub, mul, unit, cross, mix, lerp, PI, sin, cos, smooth } from './rig.mjs'

// A separate UV island for each joint. Discard stray translucent pixels in the gutters.
export function atlasCells(pixels, width, height) {
  check(
    width >= 256 && height >= 128 && width / height >= 1.35 && width / height <= 2.4,
    'Use a transparent 4 by 2 costume sheet',
  )
  return Array.from({ length: 8 }, (_, n) => {
    const left = Math.round(((n % 4) * width) / 4),
      top = Math.round((Math.floor(n / 4) * height) / 2)
    const w = Math.round((((n % 4) + 1) * width) / 4) - left,
      h = Math.round(((Math.floor(n / 4) + 1) * height) / 2) - top
    const cols = new Uint32Array(w),
      rows = new Uint32Array(h)
    let count = 0
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (pixels[4 * ((top + y) * width + left + x) + 3] > 155) {
          cols[x]++
          rows[y]++
          count++
        }
      }
    check(count > w * h * 0.023 && count < w * h * 0.93, 'Empty or opaque costume cell ' + (n + 1))
    const bounds = (a) => [a.findIndex((v) => v > 4), a.findLastIndex((v) => v > 4)]
    const [l, r] = bounds(cols),
      [t, b] = bounds(rows)
    check(r > l + 5 && b > t + 5, 'Unusable costume cell ' + (n + 1))
    return [left + l, top + t, r - l, b - t]
  })
}

// Attach a convex textured surface to each bone. The forearm remains continuous
// through the elbow, and the ankle and toe rotate about separate contact points.
export function dress({
  p,
  column,
  cells,
  tail,
  f,
  w,
  r,
  clock,
  basis,
  strip,
  v,
  use,
  soleY,
  view,
  ball,
  right,
  down,
}) {
  const uv = (n, P, a, b, l = 1) => {
    const [x, y, width, height] = cells[n]
    return v(P, x + a * width, y + b * height, l)
  }
  const move = (P, axis, u) => add(P, mul(axis, u))
  const limb = (n, A, B, width, start, end, layer, near) => {
    const axis = unit(sub(B, A)),
      across = unit(cross(view, axis)),
      front = unit(cross(axis, across))
    use(layer, 0, near ? 1.06 : 0.75, null, near ? 2 : -2)
    strip(14, 15, (a, b) => {
      const x = a * 2 - 1,
        rad = Math.sqrt(Math.max(0, 1 - x * x))
      const center = mix(A, B, lerp(start, end, b))
      return uv(
        n,
        move(move(center, across, (width * x) / 2), front, rad * width * 0.36),
        a,
        b,
        0.87 + 0.16 * rad,
      )
    })
  }
  const vertical = column === 0 || column === 3
  if (tail) {
    const root = basis(p.neck, vertical ? 0 : -4, -1, column >= 2 ? 9 : -5),
      path = [root]
    for (let j = 1; j <= 32; j++) {
      const k = j / 32,
        delay = k * 5.9
      const wave = 0.29 * sin(clock * 3.4 - delay) + 0.19 * w * sin(4 * PI * f.t - delay) + 0.17 - 0.22 * r
      path.push(
        vertical
          ? basis(path[j - 1], -0.45 + 0.28 * sin(delay + clock * 3), 0.52 + wave, column === 3 ? 0.8 : -0.79)
          : basis(path[j - 1], -1.11 * cos(wave), 1.11 * sin(wave), -0.18 + 0.24 * cos(clock * 2 - delay)),
      )
    }
    use(21, 0, 1, null, -3)
    strip(32, 12, (a, b) => {
      const n = Math.round(a * 32),
        bend = 0.38 * sin(2.7 * clock - a * 4),
        amp = (b - 0.35) * 13
      return uv(7, basis(path[n], vertical ? amp * 0.8 : 0, amp * cos(bend), amp * sin(bend)), 1 - a, b)
    })
  }
  for (const k of ['L', 'R']) {
    const near = k === 'R',
      hip = p['hip' + k],
      knee = p['knee' + k],
      ankle = p['heel' + k]
    const toe = p['toe' + k],
      tip = p['tip' + k],
      heel = p['rearfoot' + k]
    limb(4, hip, knee, 9, -0.17, 1.14, near ? 5 : 3, near)
    limb(5, knee, ankle, 9.3, -0.08, 1.09, near ? 6 : 4, near)
    use(near ? 6 : 4, 0, near ? 1.05 : 0.78, null, near ? 2 : -2)
    const ground = (P) => move(P, [0, 1, 0], -3.45)
    soleY[k] = Math.max(0, Math.min(heel[1], toe[1], tip[1]) - 3.45)
    if (column >= 0) ball(mix(heel, toe, 0.4), 3.7, 0x552432)
    if (vertical) {
      strip(14, 10, (a, b) =>
        uv(
          6,
          basis(mix(heel, tip, column === 3 ? 1 - b : b), (a - 0.5) * 7.4, 7 * b - 3, 3 * sin(a * PI)),
          column === 3 ? 0.12 + 0.25 * a : 0.54 + 0.44 * a,
          b,
        ),
      )
      continue
    }
    strip(22, 9, (a, b) => {
      const P = a < 0.76 ? mix(heel, toe, a / 0.76) : mix(toe, tip, (a - 0.76) / 0.24)
      const base = ground(P)
      const top = move(base, [0, 1, 0], 6.9)
      const high = mix(top, move(ankle, [0, 1, 0], 3.1), 0.35 * (1 - smooth(a / 0.64)))
      const surface = move(mix(high, base, b), view, 1.6 * sin(PI * b) + 1)
      return uv(6, surface, a, b)
    })
  }
  const spine = unit(sub(p.pelvis, p.shoulders)),
    across = unit(cross(view, spine))
  use(15, 0, 1.07, null, 3)
  strip(24, 22, (a, b) => {
    const center = mix(p.shoulders, p.pelvis, b * 1.52 - 0.26)
    const flare = smooth((b - 0.68) / 0.32),
      sway = flare * (sin(clock * 3) * 0.65 - r * 1.7)
    const height = flare * Math.max(0, (p.kneeL[1] + p.kneeR[1]) / 2 - p.pelvis[1] + 18) * 0.28
    const P = move(move(center, across, (a - 0.5) * 21 + sway), spine, -height)
    return uv(1, move(P, view, 6.1 * sin(PI * a)), a, b, 0.88 + 0.17 * sin(a * PI))
  })
  for (const k of ['L', 'R']) {
    const near = k === 'R',
      elbow = p['elbow' + k]
    limb(2, p['shoulder' + k], elbow, 11, -0.33, 1.17, near ? 11 : 7, near)
    limb(3, elbow, p['paw' + k], 7.9, -0.19, 1.14, near ? 13 : 9, near)
  }
  use(19, 0x231e40)
  ball(p.neck, 4.7, 0x3c2856)
  use(23, 0, 1.04, null, 5)
  const angle = 0.14 * (f.lean - 0.13) + 0.29 * f.nod
  strip(24, 22, (a, b) => {
    const X = (a - 0.51) * 22.5,
      Y = (b - 0.52) * 22.8
    const depth = 6.4 * Math.sqrt(Math.max(0, 1 - (a * 2 - 1) ** 2 - (b * 2 - 1) ** 2))
    const P = basis(
      p.skull,
      X * cos(angle) - Y * sin(angle) + f.look * 0.89,
      Y * cos(angle) + X * sin(angle),
      depth,
    )
    return uv(0, P, a, b)
  })
}
