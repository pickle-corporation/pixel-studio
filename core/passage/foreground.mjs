// Foreground rig. Draw each bent blade and hinged leaf in its own local frame.
// Camera coordinates stay fractional until projection onto the pixel grid.
const { sin, cos, min, max, hypot, round, floor, ceil, abs, PI } = Math
const W = 640,
  H = 360,
  S = 2,
  L = W * S,
  high = new Uint32Array(L * H * S)
let seed = 1,
  drift = 0
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const pick = (a, b) => a + (b - a) * rand()
const mix = (a, b, t) => a + (b - a) * t
const C = (r, g, b) => (r << 16) + (g << 8) + b
const shade = (c, k) =>
  C(min(255, round((c >> 16) * k)), min(255, round(((c >> 8) & 255) * k)), min(255, round((c & 255) * k)))
function poly(p, c) {
  let top = H * S,
    bot = 0
  for (let i = 1; i < p.length; i += 2) {
    top = min(top, ceil(p[i] * S))
    bot = max(bot, ceil(p[i] * S))
  }
  for (let y = max(0, top); y < min(H * S, bot); y++) {
    let a = L,
      b = 0
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      let A = p[i + 1] * S,
        B = p[j + 1] * S
      if (y < A != y < B) {
        let x = S * (p[i] + ((y - A) * (p[j] - p[i])) / (B - A))
        if (x < a) a = x
        if (x > b) b = x
      }
    }
    if (a < b) high.fill(c, y * L + max(0, ceil(a)), y * L + min(L, ceil(b)))
  }
}
function line(x, y, X, Y, r, R, c) {
  const l = hypot(X - x, Y - y) || 1,
    dx = (Y - y) / l,
    dy = (x - X) / l
  poly([x - r * dx, y - r * dy, X - R * dx, Y - R * dy, X + R * dx, Y + R * dy, x + r * dx, y + r * dy], c)
}
function wind(x, t, p = 0) {
  x += drift
  return (
    sin(1.63 * t - 0.012 * x + p) * 0.62 +
    sin(2.94 * t - 0.021 * x + p) * 0.23 +
    cos(0.76 * t - 0.017 * x) * 0.52
  )
}
const tones = [0x07141d, 0x0b1c25, 0x102732, 0x173336, 0x243b39, 0x344332, 0x6b5027, 0xae6927, 0xc18934]
function leaf(x, y, angle, len, w, t, id, lit) {
  let breeze = wind(x, t, id)
  angle += 0.19 * breeze
  let dx = cos(angle),
    dy = sin(angle),
    h = w * (0.78 + 0.22 * sin(t * 2.7 + id)),
    bend = 0.14 * len * sin(id + 1.4 * t)
  const color = tones[lit],
    second = shade(color, 0.69)
  function pt(u, v) {
    const b = v * h + bend * sin(u * PI)
    return [x + dx * len * u - dy * b, y + dy * len * u + dx * b]
  }
  let a = pt(0, 0),
    b = pt(0.42, -0.81),
    d = pt(0.77, -0.5),
    e = pt(1, 0),
    f = pt(0.56, 0.9),
    g = pt(0.26, 0.64),
    m = pt(0.49, 0.04)
  poly([...a, ...b, ...d, ...e, ...m], color)
  poly([...a, ...m, ...e, ...f, ...g], second)
  if (lit >= 5 || id > 5) line(...b, ...d, 0.51, 0.21, shade(color, 1.56))
}
function bough(x, y, angle, len, w, level, t, id, light) {
  let a = angle + wind(x, t, id) * (0.012 + 0.048 / (level + 1))
  const theta = a + pick(-0.38, 0.35),
    mx = x + cos(theta) * len * 0.53,
    my = y + sin(theta) * len * 0.53
  const X = x + cos(a) * len,
    Y = y + sin(a) * len
  const dark = level > 1 ? 0x08131b : 0x0e1a20
  line(x, y, mx, my, w, w * 0.81, dark)
  line(mx, my, X, Y, w * 0.82, w * 0.56, dark)
  if (level >= 2) {
    line(x, y + w * 0.75, mx, my + w * 0.6, w * 0.17, w * 0.19, 0x16232a)
    line(mx, my + w * 0.6, X, Y + w * 0.38, w * 0.19, w * 0.09, 0x142128)
  }
  if (level) {
    // Smaller offshoots on the older wood have a shorter, faster wind response.
    if (level === 1 || level === 2) {
      const keep = seed
      const side = rand() < 0.5 ? 1 : -1
      const tip = a + pick(0.71, 1.44) * side + 0.14 * wind(mx, t, id + 0.18)
      const length = pick(11, 28),
        ax = mx + length * cos(tip),
        ay = my + length * sin(tip)
      line(mx, my, ax, ay, 1.17, 0.41, 0x0b161b)
      const ochre = rand() < light * 0.52
      for (let n = 0; n < 6; n++) {
        const k = (n + 1) / 6,
          u = mix(mx, ax, k),
          v = mix(my, ay, k)
        const theta = tip + (n % 2 ? 1 : -1) * pick(0.31, 1.46)
        let r = pick(10, 21)
        leaf(u, v, theta, r, r * pick(0.17, 0.31), t, id + n, ochre ? floor(pick(4, 8)) : floor(pick(0, 5)))
      }
      seed = keep
    }
    let d = level % 2 ? -1 : 1
    let side = pick(0.38, 0.93) * d
    bough(mx, my, a + side, len * pick(0.52, 0.86), w * 0.48, level - 1, t, id + 0.18, light)
    bough(X, Y, a - pick(0.24, 0.57) * d, len * pick(0.52, 0.79), w * 0.62, level - 1, t, id + 0.42, light)
    if (rand() < 0.46 || level === 3)
      bough(X, Y, a + pick(0.27, 0.75) * d, len * pick(0.38, 0.69), w * 0.44, level - 1, t, id + 0.72, light)
  } else {
    const autumn = rand() < light
    let count = 3 + floor(rand() * 5)
    for (let i = 0; i < count; i++) {
      let u = i / count,
        l = pick(8, 21),
        A = a + (i % 2 ? 1 : -1) * pick(0.48, 1.38)
      l *= 1.11
      let color = autumn ? floor(pick(4, 9)) : floor(pick(0, 5))
      leaf(mix(mx, X, u), mix(my, Y, u), A, l, l * pick(0.17, 0.33), t, pick(0, 6), color)
    }
  }
}
function reeds(bx, by, height, width, count, t, near, anchor = false) {
  for (let i = 0; i < count; i++) {
    const z = rand(),
      x = bx + pick(-1, 1) * width,
      y = by + pick(-4, 7)
    const head = i % 8 === 0,
      stem = head ? height * pick(0.8, 1.04) : height * pick(0.58, 1.12)
    const arc = pick(-0.8, 0.75) * (head ? 0.24 : 1),
      curl = head ? 0 : pick(0.12, 0.49)
    const w = head ? 1.18 : pick(1.5, 4.7) * (near ? 1.2 : 0.81)
    const hue = pick(0.63, 1.29) * (near ? 0.86 : 1.04),
      p = pick(-0.46, 0.46)
    const base = shade(z > 0.53 ? 0x10252b : 0x101c23, hue)
    const brim = shade(z > 0.8 ? 0x66542e : z > 0.57 ? 0x405043 : 0x1e3334, hue)
    if (anchor) line(x, y - 1, x, y + 210, w, w * 1.1, base)
    let A = x,
      B = y,
      P = x - w,
      Q = x + w
    const n = 15
    const windOffset = wind(bx, t, p) * 0.053 + 0.008 * sin(x + drift + t * 5)
    for (let j = 1; j <= n; j++) {
      const u = j / n,
        tip = u * u
      let a = x + stem * (arc * (0.26 * u + 0.74 * tip) + windOffset * tip)
      let b = y - stem * (u - curl * u ** 4)
      const r = head ? w * (1 - 0.46 * u) : w * (1 - u ** 2.75) * (0.94 + 0.26 * sin(PI * u))
      const b1 = a - r,
        b2 = a + r
      poly([P, B, Q, B, b2, b, b1, b], base)
      poly([P, B, P + (Q - P) * 0.24, B, b1 + r * 0.48, b, b1, b], brim)
      A = a
      B = b
      P = b1
      Q = b2
    }
    if (head) {
      const len = pick(11, 24),
        R = pick(2.1, 3.8)
      const a = A + len * (arc * 1.72 + windOffset * 2),
        b = B - len
      line(A, B, a, b, R * 0.84, R, 0x11151a)
      line(a, b, a + (a - A) * 0.12, b - len * 0.12, R, 0.92, 0x11151a)
      line(A, B, A - (a - A) * 0.1, B + len * 0.1, R * 0.84, 0.9, 0x11151a)
      line(A - R * 0.58, B, a - R * 0.58, b, R * 0.31, R * 0.36, shade(0x754028, hue))
      line(A - R * 0.79, B - 3, a - R * 0.82, b, 0.47, 0.74, shade(0xc18944, hue))
      line(a, b, a + (a - A) * 0.36, b - len * 0.36, 0.86, 0.27, 0x30251e)
    }
  }
}
function composite(out, stats) {
  // A narrow lens footprint on the close silhouettes only. The railway and actor stay sharp.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const k = 2 * y * L + 2 * x
      if (
        !(
          high[k] |
          high[k + 1] |
          high[k + L] |
          high[k + L + 1] |
          high[k - 1] |
          high[k + 2] |
          high[k - L] |
          high[k + 2 * L] |
          high[k + L - 1] |
          high[k + L + 2] |
          high[k + 1 - L] |
          high[k + 2 * L + 1]
        )
      )
        continue
      let r = 0,
        g = 0,
        b = 0,
        total = 0
      for (let j = -1; j < 3; j++) {
        if (y * 2 + j < 0 || y * 2 + j >= 2 * H) continue
        for (let i = -1; i < 3; i++) {
          if (x * 2 + i < 0 || x * 2 + i >= L) continue
          const c = high[k + j * L + i]
          if (!c) continue
          const n = (j === 0 || j === 1 ? 2 : 1) * (i === 0 || i === 1 ? 2 : 1)
          r += n * (c >> 16)
          g += n * ((c >> 8) & 255)
          b += n * (c & 255)
          total += n
        }
      }
      if (!total) continue
      if (!stats) {
        const p = 4 * (y * W + x)
        out.set([r / total, g / total, b / total, (255 * total) / 36], p)
        continue
      }
      const gap = stats ? stats(x, y) : Infinity
      if (gap <= 2) continue
      const ix = 4 * (y * W + x),
        weight = min(1, (gap - 2) / 12),
        n = 36 - total * weight
      out[ix] = (r * weight + out[ix] * n) / 36
      out[ix + 1] = (g * weight + out[ix + 1] * n) / 36
      out[ix + 2] = (b * weight + out[ix + 2] * n) / 36
    }
}
// Anchor groups outside the viewport. The layer depth sets both its
// projected travel and wind phase. Evergreen sprays keep the tips flexible.
function pine(x, y, a, l, t, id, layer) {
  const bend = wind(x, t, id) * 0.035
  const X = x + cos(a + bend) * l,
    Y = y + sin(a + bend) * l
  line(x, y, X, Y, layer * 2 + 0.58, 0.42, 0x0b1325)
  if (layer) {
    for (let i = 1; i <= 6; i++) {
      const u = i / 6
      for (let side of [-1, 1]) {
        const length = l * (0.43 - 0.26 * u) * pick(0.78, 1.22)
        pine(mix(x, X, u), mix(y, Y, u), a + side * pick(0.44, 0.94) + bend, length, t, id + u, layer - 1)
      }
    }
  } else {
    for (let i = 0; i < 9; i++) {
      const u = i / 9,
        theta = a + (i % 2 ? 1 : -1) * 0.52 + bend
      const c = mix(x, X, u),
        d = mix(y, Y, u),
        n = pick(6, 13)
      line(
        c,
        d,
        c + n * cos(theta),
        d + n * sin(theta),
        1.85,
        0.18,
        sin(theta) < -0.3 ? (i % 4 ? 0x253c62 : 0x51759b) : 0x0a1630,
      )
    }
  }
}
function stone(x, y, w, h, t) {
  const top = y - h
  poly(
    [x - w, y, x - w, top + 9, x - w * 0.45, top, x + w * 0.36, top + 6, x + w, top + 31, x + w, y],
    0x121725,
  )
  poly([x - w, y, x - w, top + 9, x - w * 0.45, top, x - w * 0.23, top + 41, x - w * 0.7, y], 0x353243)
  line(x - w, top + 9, x - w * 0.45, top, 2, 1, 0xe68c47)
  for (let j = 0; j < 6; j++) {
    const u = x - w * 0.8 + j * w * 0.23
    const end = u + wind(x, t, j * 0.04) * 2
    line(u, top + 19, end, top + 40 + 12 * sin(j), 1.6, 0.6, 0x594634)
  }
}
// A free camera can reveal the end of a branch that was outside the
// cinematic route. Extend the trunk past the full vertical camera range.
function anchor(x, y, a, w, top) {
  const dx = -cos(a) * 77
  const dy = top ? -105 : 105
  line(x, y, x + dx, y + dy, w, w * 1.42, 0x08131b)
  line(x + dx, y + dy, x + dx * 1.55, y + dy * 2.7, w * 1.42, w * 1.87, 0x08131b)
}
export function undergrowth(out, { camX: cx, camY: cy, t }, stats, recipe) {
  high.fill(0)

  const style = recipe.foreground
  // Keep roots out of the picture when the auto-fitted grade is steep.
  if (stats) cy = Math.min(cy, style === 'pine' ? 94 : 137)
  if (stats && recipe.land !== 'halt') cy = Math.max(cy, cx * 0.27)
  if (style === 'pine') {
    for (const [x, y, a, l, z] of [
      [-45, 391, -1.06, 131, 1.55],
      [696, -38, 2.52, 180, 1.62],
      [954, 35, 2.75, 174, 2.2],
      [1325, 173, 2.79, 190, 2.09],
      [416, 523, -1.9, 141, 2.35],
      [684, 574, -1.81, 159, 2.12],
      [1126, 539, -1.07, 149, 1.83],
      [1460, 629, -2.14, 208, 2.37],
    ]) {
      if (recipe.band && (z < 1.95 ? 1 : 2) !== recipe.band) continue
      seed = x * x + (recipe.seed % 473)
      drift = cx * (recipe.rate ?? z)
      if (recipe.band) anchor(x - drift, y - cy * recipe.rate, a, 4.7, y < 300)
      pine(x - drift, y - cy * (recipe.rate ?? z), a, l, t, x, 2)
    }
  } else if (style === 'stone' || style === 'cables') {
    for (const [x, y, z, h] of [
      [-7, 383, 1.62, 102],
      [381, 562, 2, 218],
      [721, 596, 2.07, 143],
      [1210, 644, 2.1, 204],
    ]) {
      if (recipe.band && (z < 1.95 ? 1 : 2) !== recipe.band) continue
      drift = (recipe.rate ?? z) * cx
      if (recipe.band) {
        const X = x - drift,
          Y = y - cy * recipe.rate
        poly([X - 47, Y - 1, X + 47, Y - 1, X + 47, Y + 300, X - 47, Y + 300], 0x121725)
      }
      stone(x - drift, y - cy * (recipe.rate ?? z), 47, h, t)
    }
    if (style === 'cables') {
      for (const z of [1.73, 2.3]) {
        if (recipe.band && (z < 1.95 ? 1 : 2) !== recipe.band) continue
        let last
        for (let i = 0; i <= 200; i++) {
          const x = i * 8 - (recipe.rate ?? z) * cx,
            y = 90 + sin(i * 0.042 + t * 0.015 + z) * 93 - (recipe.rate ?? z) * cy + wind(i, t) * 2
          if (last) line(...last, x, y, 1.6, 1.6, 0x0a0f1a)
          if (i % 11 === 0) line(x, y, x + sin(t + i) * 2, y + 9, 2, 1.8, 0x783c23)
          last = [x, y]
        }
      }
    }
  } else {
    for (const [x, y, a, l, w, h, z, id, light] of [
      [723, -15, 2.77, 101, 12, 3, 1.75, 129, 0.22],
      [913, 68, 2.76, 107, 10, 3, 2.12, 57, 0.16],
      [1290, 184, 2.76, 107, 13, 3, 1.93, 920, 0.26],
      [-53, 413, -0.82, 73, 9, 3, 2.11, 21, 0.12],
      [282, 578, -1.92, 76, 6, 3, 2.2, 38, 0.22],
      [725, 690, -2.14, 119, 9, 3, 2.22, 135, 0.13],
      [1417, 701, -2.46, 88, 9, 3, 2.23, 63, 0.37],
    ]) {
      if (recipe.band && (z < 1.95 ? 1 : 2) !== recipe.band) continue
      seed = id * 100 + (recipe.land === 'halt' ? 0 : recipe.seed % 109)
      drift = (recipe.rate ?? z) * cx
      if (recipe.band) anchor(x - drift, y - cy * recipe.rate, a, w, y < 300)
      bough(x - drift, y - (recipe.rate ?? z) * cy, a, l, w, h, t, id, light)
    }
    if (style === 'marsh')
      for (const [x, y, h, w, n, z, id] of [
        [51, 448, 143, 46, 24, 1.49, 71],
        [296, 544, 158, 51, 21, 1.65, 61],
        [596, 587, 142, 58, 27, 1.54, 44],
        [869, 628, 110, 43, 22, 1.64, 82],
        [85, 486, 171, 44, 21, 2.06, 78],
        [427, 623, 184, 39, 20, 2.15, 12],
        [844, 717, 144, 48, 26, 2.36, 95],
        [1320, 706, 151, 87, 31, 2.39, 36],
      ]) {
        if (recipe.band && (z < 1.95 ? 1 : 2) !== recipe.band) continue
        seed = id
        drift = (recipe.rate ?? z) * cx
        reeds(x - drift, y - (recipe.rate ?? z) * cy, h, w, n, t, z > 1.8, !!recipe.band)
      }
  }
  composite(out, stats)
}
