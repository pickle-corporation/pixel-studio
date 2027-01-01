import { undergrowth } from './foreground.mjs'
import { journey, size } from './travel.mjs'
import { lighting } from './light.mjs'

const { abs, min, max, sin, cos, round } = Math
export function scene(recipe, land, character) {
  const { landscape, sample, rng, plan } = lighting(land, recipe)
  const { timeline, actor, field } = journey(recipe, character)
  const motes = Array.from({ length: 620 }, () => [rng() * 1120, rng() * 620, rng(), rng() * 9, rng()])
  const leaves = Array.from({ length: 46 }, () => [rng() * 1250, rng() * 650, rng() * 5, rng()])
  function tint(out, x, y, r, g, b, a) {
    if (x < 0 || y < 0 || x >= 640 || y >= 360) return
    const k = 4 * (y * 640 + x)
    out[k] += a * (r - out[k])
    out[k + 1] += a * (g - out[k + 1])
    out[k + 2] += a * (b - out[k + 2])
  }
  function particles(out, frame, fore) {
    const { t, cx, cy } = frame
    for (let [a, b, z, phi, vel] of motes) {
      if (z > 0.72 !== fore) continue
      let x = round(((a + 15 * sin(phi + t * 0.71) + t * (2 + vel * 5)) % 1120) - cx * (0.96 + z * 0.1)),
        y = round(((b + 9 * sin(phi + t * 1.25) - t * (2 + z * 2) + 620) % 620) - cy * (0.96 + z * 0.1))
      if (x < 2 || y < 2 || x >= 638 || y >= 358) continue
      let [spot, beam] = sample(x, y),
        pulse = 0.5 + 0.5 * cos(phi * 8 + t * (1 + vel))
      let alpha = min(1, (0.17 + spot * 0.61 + beam * 3) * (0.5 + z * 0.64) * pulse)
      tint(out, x, y, 255, 236, 164, alpha)
      if (z > 0.77) {
        tint(out, x, y + 1, 255, 211, 118, alpha * 0.65)
        tint(out, x + 1, y, 255, 197, 90, alpha * 0.32)
      }
    }
    if (recipe.snow) {
      for (const [a, b, z, phi, vel] of motes) {
        if (z > 0.72 !== fore) continue
        const x = round(((a + 15 * sin(phi + t * 0.71) + t * (6 + vel * 9)) % 1120) - cx * (0.96 + z * 0.13)),
          y = round(((b + 9 * sin(phi + t * 1.25) + t * (19 + z * 28)) % 620) - cy * (0.95 + z * 0.17))
        tint(out, x, y, 220, 241, 255, 0.32 + z * 0.61)
        if (z > 0.77) tint(out, x + 1, y, 190, 228, 255, 0.59)
      }
      return
    }
    if (!recipe.leaves) return
    for (let [a, b, phi, z] of leaves) {
      if (z > 0.69 !== fore) continue
      const q = t * (1.9 + z) + phi * 3
      const x = round(((a + 20 * sin(q * 0.7) + t * (14 + z * 10)) % 1250) - cx * (0.92 + z * 0.19) - 48)
      const y = round(((b + 7 * sin(q) + t * (14 + 12 * z)) % 650) - cy * (0.92 + z * 0.19) - 56)
      if (x < 4 || y < 5 || x >= 636 || y >= 355) continue
      const [spot, rays] = sample(x, y)
      const f = 0.49 + 0.46 * spot + 1.1 * rays + 0.2 * cos(q * 2)
      const len = 2 + round(z * 1.4)
      for (let i = -len; i <= len; i++) {
        let dx = round(i * cos(q * 0.92)),
          dy = round(i * sin(q * 0.92) * 0.55),
          h = 1 - abs(i) / len
        tint(out, x + dx, y + dy, 228 * f, 134 * f, 39 * f, 0.98)
        if (h > 0.3) tint(out, x + dx, y + dy - 1, 252 * f, 202 * f, 66 * f, 0.9)
        if (h > 0.6) tint(out, x + dx, y + dy + 1, 127 * f, 68 * f, 23 * f, 0.87)
      }
    }
  }
  function sprite(out, frame) {
    const { src, feet, f } = actor(frame)
    const X = frame.x - frame.cx,
      Y = frame.y - frame.cy
    shadePose(
      src,
      feet,
      X,
      Y,
      sample,
      recipe,
      (i, j, a) => tint(out, X + i, Y + j, 6, 9, 21, a),
      (...args) => tint(out, ...args),
    )
    return { src, joints: f.p }
  }
  function shot(i, review) {
    const frame = timeline[i],
      out = landscape(frame)
    particles(out, frame, false)
    const { src: actorImage, joints } = sprite(out, frame)
    particles(out, frame, true)
    const [left, top, right, bottom] = actorImage.bounds
    const x = frame.x - frame.cx,
      y = frame.y - frame.cy
    const bounds = [
      x + (left / 3 - 57) * size,
      y + (top / 3 - 108) * size,
      x + (right / 3 - 57) * size,
      y + (bottom / 3 - 108) * size,
    ]
    let margin = Infinity
    if (recipe.parallax)
      undergrowth(
        out,
        frame,
        (px, py) => {
          const d = Math.max(bounds[0] - px, bounds[1] - py, px - bounds[2], py - bounds[3])
          margin = Math.min(margin, d)
          return d
        },
        recipe,
      )
    if (review) review({ ...frame, joints }, actorImage, bounds, margin)
    return Buffer.from(out.buffer)
  }
  return { shot, timeline, actor, field, plan }
}
export function shadePose(src, feet, X, Y, sample, recipe, dark, paint, mirror = false) {
  const [pool, ray] = sample(X, Y)
  const w = 104,
    h = 124,
    pic = new Uint8ClampedArray(w * h * 4),
    shadow = new Float32Array(152 * 70)
  const s = 3 / size

  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let k = 4 * (y * w + x),
        u = (x - 57) * s + 171,
        v = (y - 108) * s + 324
      if (u < 1 || v < 1 || u >= src.width - 2 || v >= src.height - 2) continue
      let r = 0,
        g = 0,
        b = 0,
        a = 0
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const n = 4 * ((round(v) + j) * src.width + round(u) + i)
          if (src.pixels[n + 3]) {
            const weight = i || j ? 1 : 2
            r += src.pixels[n] * weight
            g += src.pixels[n + 1] * weight
            b += src.pixels[n + 2] * weight
            a += weight
          }
        }
      if (!a) continue
      pic[k] = r / a
      pic[k + 1] = g / a
      pic[k + 2] = b / a
      pic[k + 3] = min(255, max(0, (a - 1) * 32))
      const z = src.depth[round(v) * src.width + round(u)] * size
      const elev = z < -100 ? max(0, 108 - y) : max(0, (108 - y + z * 0.405) / 1.164025)
      const sx = round((mirror ? 57 - x : x - 57) + 49 + elev * 0.68),
        sy = round(24 + y - 108 + elev * 1.31)
      if (sy > 0 && sy < 69 && sx > 0 && sx < 151)
        for (let i = -1; i <= 1; i++)
          shadow[sx + (sy + i) * 152] = max(shadow[sx + (sy + i) * 152], a * 0.097)
    }
  for (let j = -20; j < 44; j++)
    for (let i = -45; i < 99; i++) {
      const n = (j + 24) * 152 + i + 49
      let blur = 0
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) blur += shadow[n + v * 152 + u]
      const [hot] = sample(X + i, Y + j)
      let shade = (blur / 9) * (0.3 + 0.34 * hot + 0.22 * pool)
      if (abs(i) < 45 && abs(j) < 24) {
        shade += 0.36 * max(0, 1 - (i / 23) ** 2 - (j / 7) ** 2) ** 2
        for (let [px, py, lift] of feet) {
          let dx = X + i - px,
            dy = Y + j - py
          shade +=
            0.74 * max(0, 1 - lift / 11) * max(0, 1 - (dx / 8) ** 2 - ((dy - dx * 0.25) / 3.2) ** 2) ** 2
        }
      }
      dark(i, j, min(0.85, shade))
    }
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const k = 4 * (y * w + x)
      if (!pic[k + 3]) continue
      const px = X + (mirror ? 57 - x : x - 57),
        py = Y + y - 108
      const [gap, beam] = sample(px, py)
      let direct = gap * 0.44 + pool * 0.24 + beam * 0.98 + ray * 0.43
      let edge = 1 - (pic[k - 4 + 3] + pic[k - 4 * w + 3] + pic[k - 4 * w - 4 + 3]) / 765
      const highlight = edge * (0.19 + direct * 0.7)
      const gain = 1.03 + direct * 0.155
      let r = pic[k] * gain + highlight * (recipe.cold ? 97 : 168) + beam * 32
      let g = pic[k + 1] * gain + highlight * 133 + beam * 24
      let b = pic[k + 2] * (1.04 + direct * 0.044) + highlight * (recipe.cold ? 184 : 64) + 3
      paint(px, py, r, g, b, pic[k + 3] / 255)
    }
}
