// This factory runs unchanged in Node and in standalone reviews.
export function effectRuntime(pixelSequence, catalog) {
  const rgba = (color) =>
    [1, 3, 5, 7].map((i) => (i < color.length ? parseInt(color.slice(i, i + 2), 16) : 255))
  const rgb = (...channels) =>
    '#' + channels.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')

  const { round: R, floor: F, sin, cos, min, max, abs, sqrt, PI } = Math
  const tau = PI * 2,
    sat = (v) => min(1, max(0, v))
  const definitions = [
    ['Smoke', 'Smoke', 288, 200, 144, 177, 42, 2800, 7, '#8997ba', false, 15],
    ['Rain', 'Rain', 160, 112, 80, 102, 128, 8000, 16, '#70b8ea', true, 8],
    ['Sparks', 'Sparks', 224, 144, 68, 103, 18, 600, 6, '#ff912b', false, 3],
    ['Impact', 'Impact', 192, 144, 96, 98, 24, 800, 6, '#ffa058', false, 3],
    ['Arcane', 'Magic blast', 256, 208, 128, 145, 44, 1760, 8, '#9762ff', false, 10],
  ].map(([key, title, w, h, x, y, n, ms, cols, color, loop, best], index) => ({
    key,
    title,
    w,
    h,
    x,
    y,
    n,
    ms,
    cols,
    color,
    loop,
    best,
    index,
  }))
  if (catalog)
    for (const d of catalog.entries) definitions.push({ ...d, index: definitions.length })
  function defaults(k) {
    let { ms, color } = definitions[k]
    return { seed: definitions[k].seed ?? 4271, color, ms, power: 100, scale: 100 }
  }
  function ramp(c) {
    const [r, g, b] = rgba(c)
    const values = [
      [0.08, 13, 16, 34],
      [0.24, 17, 14, 28],
      [0.48, 15, 12, 22],
      [0.74, 9, 5, 12],
      [1, 0, 0, 0],
      [0.62, 97, 96, 82],
      [0.29, 181, 183, 165],
      [0.07, 237, 237, 227],
    ]
    return values.map(([v, x, y, z]) =>
      rgb(min(255, r * v + x), min(255, g * v + y), min(255, b * v + z)),
    )
  }
  // Same per-effect random stream on every full reconstruction.
  function stream(seed) {
    let s = seed >>> 0
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0
      return s / 4294967296
    }
  }
  function checked(o) {
    if (
      typeof o.color !== 'string' ||
      !/^#[\da-f]{6}$/i.test(o.color) ||
      !Number.isInteger(o.seed) ||
      o.seed < 1 ||
      o.seed > 2147483647 ||
      o.ms < 240 ||
      o.ms > 15000 ||
      ![o.ms, o.power, o.scale].every(Number.isInteger) ||
      o.power < 10 ||
      o.power > 175 ||
      o.scale < 50 ||
      o.scale > 125
    )
      throw Error('Invalid effect setting')
    return o
  }

  const fade = (c, v) =>
    v >= 0.997
      ? c
      : c +
        R(sat(v) * 255)
          .toString(16)
          .padStart(2, '0')
  const ease = (t) => 1 - (1 - sat(t)) ** 3
  const frac = (x) => x - F(x)
  function studioSequence(d, o) {
    const pal = ramp(o.color),
      K = o.power / 100
    const frames = []
    const salt = stream(o.seed)
    const P = Array.from({ length: 400 }, (_, i) => Array.from({ length: 10 }, () => salt()))
    let layer
    const disk = (x, y, r, c, a = 1, h = r, filled = true) => {
      if (a <= 0.007 || r < 0 || h < 0) return
      const x0 = R(x - r),
        x1 = R(x + r),
        y0 = R(y - h),
        y1 = R(y + h),
        ink = rgba(fade(pal[c], a))
      const inside = (u, v) =>
        ((2 * u - x0 - x1) / (x1 - x0 + 1)) ** 2 + ((2 * v - y0 - y1) / (y1 - y0 + 1)) ** 2 <= 1
      for (let v = max(0, y0); v <= min(d.h - 1, y1); v++)
        for (let u = max(0, x0); u <= min(d.w - 1, x1); u++) {
          if (
            inside(u, v) &&
            (filled ||
              !inside(u - 1, v) ||
              !inside(u + 1, v) ||
              !inside(u, v - 1) ||
              !inside(u, v + 1))
          )
            layer.set(ink, (v * d.w + u) * 4)
        }
    }
    const line = (x, y, u, v, c, a = 1, w = 1) => {
      if (a <= 0.007) return
      const ink = rgba(fade(pal[c], a)),
        size = max(1, R(w))
      x = R(x)
      y = R(y)
      u = R(u)
      v = R(v)
      const dx = abs(u - x),
        dy = -abs(v - y),
        sx = x < u ? 1 : -1,
        sy = y < v ? 1 : -1
      let error = dx + dy
      while (true) {
        for (let i = 0; i < size; i++)
          for (let j = 0; j < size; j++) {
            if ((2 * i + 1 - size) ** 2 + (2 * j + 1 - size) ** 2 > size * size) continue
            const px = x + i - F(size / 2),
              py = y + j - F(size / 2)
            if (px >= 0 && py >= 0 && px < d.w && py < d.h) layer.set(ink, (py * d.w + px) * 4)
          }
        if (x === u && y === v) break
        const twice = 2 * error
        if (twice >= dy) {
          error += dy
          x += sx
        }
        if (twice <= dx) {
          error += dx
          y += sy
        }
      }
    }
    function ring(x, y, r, b, alpha = 1, ratio = 1, width = 1, from = 0, to = tau) {
      if (alpha < 0.01 || r < 1) return
      const n = max(12, Math.ceil((to - from) * r * 0.85))
      let a = x + r * cos(from),
        v = y + r * ratio * sin(from)
      for (let i = 1; i <= n; i++) {
        let f = from + ((to - from) * i) / n,
          u = x + r * cos(f),
          w = y + r * ratio * sin(f)
        line(a, v, u, w, b, alpha, width)
        a = u
        v = w
      }
    }
    function beam(x, y, angle, len, w, tint = 6, a = 1, from = 0) {
      let dx = cos(angle),
        dy = sin(angle)
      for (let j = R(from * len); j < len; j++) {
        let u = w * (1 - j / len) ** 1.65,
          X = x + j * dx,
          Y = y + j * dy
        line(X - u * dy, Y + u * dx, X + u * dy, Y - u * dx, j > len * 0.67 ? tint - 1 : tint, a)
      }
    }
    function star(x, y, r, c, a = 1, angle = 0) {
      if (r < 0.25) return
      for (let i = 0; i < 4; i++)
        beam(x, y, angle + i * PI * 0.5, r * (i % 2 ? 1.18 : 0.82), r * 0.21, c, a)
      disk(x, y, r * 0.16, 7, a)
    }
    function halo(x, y, r, a, ratio = 1) {
      for (let i = 12; i > 0; i--)
        disk(x, y, (r * i) / 12, i > 5 ? 3 : 4, a * (1 - i / 13) ** 2, ((r * i) / 12) * ratio)
    }
    function puff(x, y, r, a, j, tone = 0) {
      if (a < 0.018 || r < 0.2) return
      const parts = [
        [-0.54, 0.06, 0.65],
        [0.03, -0.39, 0.74],
        [0.51, 0.05, 0.6],
        [0.14, 0.33, 0.72],
        [-0.21, 0.06, 0.8],
      ]
      for (let s = 0; s < 3; s++)
        for (let i = 0; i < parts.length; i++) {
          let [u, v, w] = parts[(i + j) % 5]
          disk(
            x + u * r - 0.05 * r * s,
            y + v * r - r * 0.135 * s,
            r * (w - s * 0.11),
            1 + tone + s,
            a,
            r * (w - s * 0.11) * 0.87,
          )
        }
      disk(x - 0.22 * r, y - 0.82 * r, 0.24 * r, 5, a * 0.86, 0.094 * r)
      disk(x - 0.57 * r, y - 0.49 * r, 0.13 * r, 5, a * 0.78, 0.1 * r)
    }
    function smoke(t) {
      // Adapted from the Studio scene smoke track. Each emission has its own drift and lifetime.
      const every = 0.34 / R(19 * K + 2),
        count = R(19 * K + 2)
      const X = d.x,
        Y = d.y
      let clouds = []
      for (let j = 0; j < count; j++) {
        const [a, b, c, e, f, g, h, q] = P[j]
        const age = (t - j * every) / (0.58 + e * 0.15 - j * every * 0.35)
        if (age <= 0 || age >= 1) continue
        let x =
          X +
          (j % 2 ? 1 : -1) * a * 45 * ease(age) +
          14 * age ** 1.4 +
          sin(age * 5 + b * tau) * 5 * age
        let y = Y - 8 - (52 + 70 * c) * age ** 0.83
        let r = (16 + g * 13) * sqrt(ease(age)) * (1 - sat((age - 0.54) / 0.5) * 0.8)
        clouds.push({ x, y, r, a: sat((1 - age) * 3.2), j, age })
      }
      clouds.sort((a, b) => a.y - b.y)
      for (const c of clouds) {
        const { x, y, r, a, j } = c
        const light = 2 + Number(j % 3 !== 0)
        disk(x, y, r, light - 1, a, r * 0.84)
        disk(x - r * 0.08, y - r * 0.17, r * 0.9, light, a, r * 0.68)
        disk(x - r * 0.26, y - r * 0.41, r * 0.68, light + 1, a, r * 0.47)
        disk(x + r * 0.34, y - r * 0.23, r * 0.52, light, a, r * 0.53)
        disk(x - r * 0.12, y - r * 0.02, r * 0.56, light, a, r * 0.43)
        disk(x - r * 0.47, y - r * 0.64, r * 0.26, light + 2, a, r * 0.11)
        if (c.age > 0.52) disk(c.x - 8, c.y - 11, c.r * 0.28, 4, c.a * 0.75)
      }
      for (let i = 0; i < 20 * K; i++) {
        let [a, b, c, e] = P[80 + i],
          u = (t - a * 0.22) / (0.5 + c * 0.46)
        if (u < 0 || u >= 1) continue
        let x = X + (b - 0.5) * 122 * ease(u) + 27 * u,
          y = Y - 4 - u * (65 + 75 * e)
        disk(x, y, 2 * sin(PI * u), 4, sin(u * PI) * 0.72)
      }
    }
    function rain(t) {
      // P4 streaks on three planes. Whole numbers of falls make the cycle close.
      for (let i = 0; i < 147 * K; i++) {
        const [u, v, r, k, b, f] = P[i],
          stage = i % 3,
          pass = 11 + F(k * 7) + stage * 4
        const age = frac(t * pass + v),
          h = stage ? 100 + R(8 * r) : 78 + R(25 * r)
        const x = F(frac(u - advection(age, h) + 0.013 * sin(t * tau * 2 + f * tau)) * d.w),
          y = F(age * (h + 12) - 10)
        const l = 2 + stage * 3 + F(3 * b)
        function advection(a, H) {
          return (a * (H + 10) * 0.19) / d.w
        }
        if (age < 0.98) {
          line(x, y, x + R(l * 0.21), y - l, 2 + stage, 0.32 + 0.14 * stage)
          line(x, y, x + 1, y - F(l * 0.44), 4 + stage, 0.46 + 0.19 * stage)
        }
        if (stage && age < 0.26) {
          const q = age / 0.26,
            bx = R(frac(u - advection(1, h) + 0.013 * sin(t * tau * 2 + f * tau)) * d.w)
          if (stage === 2 && k > 0.35) ring(bx, h, 1 + 6 * q, 5, (1 - q) * 0.8, 0.26)
          else
            for (let j of [-1, 1])
              line(
                bx + j * 5 * q,
                h - 4 * sin(PI * q),
                bx + j * (4 * q + 1),
                h - 3 * sin(PI * q),
                6,
                0.7 * (1 - q),
              )
        }
      }
    }
    function sparks(t) {
      const X = d.x,
        Y = d.y - 20
      halo(X, Y, 25 * (1 - t), 0.91 * Math.exp(-t * 9))
      if (t < 0.21) star(X, Y, 22 * (1 - t / 0.21), 6, 1, -0.28)
      for (let i = 0; i < R(34 * K); i++) {
        const [a, b, c, f, g, h, q] = P[i]
        let u = (t - a * 0.105) / (0.58 + 0.42 * f)
        if (u < 0 || u >= 1) continue
        let dx = 24 + 88 * b,
          dy = -12 - 104 * c,
          gravity = 114 + 24 * f
        if (i % 6 === 0) dx *= -0.42
        const hit = (-dy + sqrt(dy * dy + 80 * gravity)) / (2 * gravity)
        const xy = (v) => [
          X + dx * v,
          Y +
            (v < hit
              ? dy * v + gravity * v * v
              : 20 - min(9, max(0, 39 * (v - hit) - 113 * (v - hit) ** 2))),
        ]
        const [x, y] = xy(u),
          [l, m] = xy(max(0, u - (0.02 + 0.13 * g) * (1 - u)))
        line(l, m, x, y, 3, 0.94 * (1 - u), 2)
        line((x + l) * 0.5, (y + m) * 0.5, x, y, u > 0.62 ? 4 : 6, 1 - u * u)
        disk(x, y, (1 - u) * 1.25, u < 0.55 ? 7 : 5, 1 - u * u)
        if (i % 5 === 0 && abs(u - 0.2 - q * 0.51) < 0.055) star(x, y, 4, 6, 0.86)
      }
    }
    function impact(t) {
      const X = d.x,
        Y = d.y - 22,
        u = ease(t * 2.15),
        a = sat(1 - t / 0.6)
      halo(X, Y, 45 * (0.8 + 0.2 * u), a * 0.91)
      ring(X, d.y, 47 * ease(t * 1.65), 4, a, 0.22, 1.5)
      for (let j = 0; j < R(14 * K); j++) {
        const [b, c, e, f] = P[j],
          s = j % 2 ? 1 : -1,
          h = sat((t - b * 0.06) / (0.6 + 0.4 * f))
        if (h > 0 && h < 1)
          puff(
            X + s * (11 + 39 * c) * ease(h),
            d.y - 4 - e * 11 * h,
            (2 + 6 * e) * sin(PI * h) ** 0.68,
            sat(1.5 - 1.6 * h),
            j,
          )
      }
      if (t < 0.42) {
        for (let j = 0; j < 12; j++) {
          const [b, c] = P[j],
            th = (j * tau) / 12 - 0.23 + 0.23 * b
          const l = (18 + 27 * c) * (1 - t * 0.75)
          beam(X, Y, th, l, 8 - t * 13, 1, 1, t * 1.8)
          beam(X, Y, th, l * 0.88, 5 - t * 10, 5, 1, t * 1.9)
        }
        disk(X, Y, 16 * (1 - t * 2.35), 6)
        star(X, Y, 23 * (1 - t * 2.35), 7)
        ring(X, Y, 8 + 27 * u, 6, a, 0.88, 2.1 * (1 - t))
      }
      for (let i = 0; i < R(22 * K); i++) {
        const [b, c, e, f] = P[50 + i],
          v = t / (0.55 + 0.45 * f)
        if (v > 1) continue
        let x = X + 100 * (b - 0.5) * ease(v),
          y = Y - 75 * v * c + 94 * v * v
        if (y > d.y) y = d.y - 3 * abs(sin(v * 16))
        line(x, y, x + 2 * e, y - 2 * c, i % 3 ? 3 : 6, 1 - v ** 3, 1 + e)
      }
    }
    function arcane(t) {
      const X = d.x,
        Y = d.y - 28
      const charge = sat(t / 0.13),
        v = sat((t - 0.13) / 0.87),
        dim = sat((1 - v) * 1.6)
      halo(X, d.y, 73, charge * dim * 0.6, 0.22)
      if (t < 0.13) {
        halo(X, Y, 27, 0.68)
        ring(X, Y, 33 * (1 - charge) + 4, 5, charge)
        star(X, Y, 4 + charge * 10, 6)
        return
      }
      const swell = ease(v * 1.57),
        r = 8 + swell * 51
      halo(X, Y, 76 * dim, 0.74 * (1 - v))
      if (v < 0.62) {
        let a = 1 - v / 0.62
        ring(X, d.y - 1, 12 + 56 * ease(v * 2), 5, a, 0.235, 2)
        for (let j = 0; j < 8; j++) {
          const [u, b, c] = P[j],
            theta = j * PI * 0.25 - 0.23 + v * 0.63
          ring(X, Y, r, 5, a, 0.94, 1.3, theta, theta + 0.58)
          ring(X, Y, r - 4, 4, a, 0.94, 1, theta + 0.07, theta + 0.56)
          let l = (j % 2 ? 40 : 61) * (0.48 + swell * 0.68)
          beam(X, Y, theta, l, max(0.3, 8 * a), j % 2 ? 5 : 6, dim, sat(v * 1.8))
          if (v > 0.04) star(X + r * cos(theta), Y + 0.94 * r * sin(theta), 3 + 2 * c, 6, a, theta)
        }
        if (v < 0.27) {
          let z = 1 - v / 0.27
          disk(X, Y, 18 * z, 5, z)
          star(X, Y, 49 * z, 7, z, 0)
        }
        for (let j = 0; j < 4; j++)
          ring(
            X,
            Y,
            58 * ease(v * 2.7),
            6,
            a,
            0.68,
            2 * a,
            j * PI * 0.5 - v * 3,
            j * PI * 0.5 + 1.12 - v * 3,
          )
      }
      for (let i = 0; i < R(48 * K); i++) {
        const [u, b, c, e, f, g] = P[20 + i],
          age = (v - 0.085 * u) / (0.5 + 0.41 * g)
        if (age <= 0 || age >= 1) continue
        const th = tau * f + age * (b - 0.5) * 0.81,
          L = (27 + 60 * c) * ease(age)
        const x = X + L * cos(th),
          y = Y + L * sin(th) * 0.66 - 18 * age
        const a = sat(2 - 2 * age),
          r = (1 - age) * (1 + u * 2)
        if (i % 5 === 0) {
          star(x, y, 1 + r * 2, 6, a, (PI / 4) * age)
          ring(x, y, r * 3, 4, a * 0.85)
        } else {
          line(x, y, x - cos(th) * r * 3, y - sin(th) * r * 2, 4, a * 0.84)
          disk(x, y, r * 0.54, 6, a)
        }
      }
    }
    for (let i = 0; i < d.n; i++) {
      layer = new Uint8ClampedArray(d.w * d.h * 4)
      const t = i / (d.loop ? d.n : d.n - 1)
      ;[smoke, rain, sparks, impact, arcane][d.index](t)
      frames.push(layer)
    }
    return frames
  }

  function generate(engine, k, settings = defaults(k)) {
    if (definitions[k]?.catalog) {
      if (engine !== 'pixelfx') throw Error('Choose the catalog renderer for this preset')
      const d = definitions[k],
        o = { ...checked(settings) }
      if (o.ms < d.n) throw Error('Duration is shorter than the frame count')
      return catalog.sequence(d, o)
    }
    if (engine !== 'studio' && (engine !== 'pixelfx' || !pixelSequence))
      throw Error('Renderer unavailable')
    const d = definitions[k],
      o = { ...checked(settings) }
    const w = R((d.w * o.scale) / 100),
      h = R((d.h * o.scale) / 100),
      x = R((d.x * o.scale) / 100),
      y = R((d.y * o.scale) / 100)
    const input = engine === 'studio' ? studioSequence(d, o) : pixelSequence(d, o, ramp),
      power = o.power / 100
    const frames = input.map((src, i) => {
      const data = new Uint8ClampedArray(w * h * 4)
      if (!d.loop && i === d.n - 1) return data
      for (let b = 0; b < h; b++) {
        let p = F(((b + 0.5) * d.h) / h) * d.w
        for (let a = 0; a < w; a++) {
          const j = (p + F(((a + 0.5) * d.w) / w)) * 4
          if (!src[j + 3]) continue
          const m = (b * w + a) * 4
          data[m + 3] = src[j + 3] * min(1, power ** 0.77)
          if (!data[m + 3]) continue
          const l = 0.76 + 0.24 * power
          for (let q = 0; q < 3; q++) data[m + q] = src[j + q] * l
        }
      }
      return data
    })
    const stops = Array.from({ length: d.n + 1 }, (_, i) => R((i * o.ms) / d.n))
    return { ...d, w, h, x, y, engine, settings: o, stops, ms: o.ms, frames }
  }
  function indexAt(seq, t) {
    const v = min(seq.ms - 1, max(0, F(t)))
    let i = min(seq.n - 1, F((v * seq.n) / seq.ms))
    while (seq.stops[i + 1] <= v) i++
    while (seq.stops[i] > v) i--
    return i
  }

  function atlas(s) {
    const width = s.cols * s.w,
      height = Math.ceil(s.n / s.cols) * s.h
    const pixels = new Uint8Array(width * height * 4)
    const frames = s.frames.map((p, i) => {
      const x = (i % s.cols) * s.w,
        y = F(i / s.cols) * s.h
      for (let r = 0; r < s.h; r++)
        pixels.set(p.subarray(r * s.w * 4, (r + 1) * s.w * 4), 4 * ((y + r) * width + x))
      return { x, y, pivot: [s.x, s.y], ms: s.stops[i + 1] - s.stops[i] }
    })
    return {
      width,
      height,
      pixels,
      clip: { id: s.key.toLowerCase().replace('/', '-'), loop: s.loop, frames },
    }
  }
  return { definitions, defaults, generate, indexAt, atlas, checked, ramp }
}
