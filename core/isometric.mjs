// Orthographic 2:1 rasterizer. Preserve occluded pixels on previous layers.
const { floor, min, max, hypot, abs } = Math
export function noise(a, b, c = 1) {
  return (
    ((Math.imul(floor(a) + 1931, 347) * 17) ^
      Math.imul(floor(b) + 23, 2347) ^
      Math.imul(c, 221)) >>>
    0
  )
}

export function isometric([width, height], [ox, oy]) {
  const result = Object.create(null),
    depth = new Float64Array(width * height).fill(-Infinity)
  let buffer
  function layer(key) {
    buffer = result[key] = Buffer.alloc(width * height * 4)
  }
  function pixel(x, y, z, c) {
    if (!c) return
    if (x < 0 || x >= width || y < 0 || y >= height)
      throw Error('Volume out of bounds · ' + x + ',' + y)
    let i = y * width + x
    if (z + 1e-6 < depth[i]) return
    depth[i] = z
    buffer.writeUInt32BE(parseInt(c.slice(1) + 'ff', 16), i * 4)
  }
  const project = ([x, y, z]) => [ox + x - y, oy + (x + y) * 0.5 - z, x + y + z]
  // A parallelogram specified by an origin and two world-space basis vectors.
  function face(o, a, b, texture) {
    let [X, Y, D] = project(o),
      u = a[0] - a[1],
      v = (a[0] + a[1]) * 0.5 - a[2],
      r = b[0] - b[1],
      s = (b[0] + b[1]) * 0.5 - b[2],
      det = u * s - r * v
    if (abs(det) < 1e-6) return
    const w = hypot(...a),
      h = hypot(...b),
      da = a[0] + a[1] + a[2],
      db = b[0] + b[1] + b[2]
    for (let y = floor(Y + min(0, v) + min(0, s)); y < Y + max(0, v) + max(0, s); y++)
      for (let x = floor(X + min(0, u) + min(0, r)); x < X + max(0, u) + max(0, r); x++) {
        const dx = x + 0.5 - X,
          dy = y + 0.5 - Y,
          t = (dx * s - dy * r) / det,
          k = (dy * u - dx * v) / det
        if (t < 0 || k < 0 || t >= 1 || k >= 1) continue
        pixel(
          x,
          y,
          D + da * t + db * k,
          typeof texture === 'function' ? texture(t * w, k * h, w, h) : texture,
        )
      }
  }
  function paint(ramp, tone, grain = 0, detail = false) {
    return (a, b, w, h) => {
      if (detail && (w <= 1 || h <= 1)) return ramp[tone]
      if (a < 0.8 || b < 0.8) return ramp[0]
      if (b >= h - 1 || a >= w - 1) return ramp[min(6, tone + 1)]
      let f = grain && noise(a / 3, b, 8) % 9 === 0 ? 1 : 0
      return ramp[tone + f]
    }
  }
  function box(x, y, z, w, d, h, p, t = 3, g = 0, detail = false) {
    face([x, y + d, z], [w, 0, 0], [0, 0, h], paint(p, t, g, detail))
    face([x + w, y, z], [0, d, 0], [0, 0, h], paint(p, max(1, t - 1), g, detail))
    face([x, y, z + h], [w, 0, 0], [0, d, 0], paint(p, min(t + 1, 5), g, detail))
  }
  const front = (x, y, z, w, h, fn) => face([x, y, z], [w, 0, 0], [0, 0, h], fn)

  function badge(x, y, z, r, texture) {
    let [X, Y, D] = project([x, y, z])
    for (let a = -r; a <= r; a++)
      for (let b = -r; b <= r; b++)
        pixel(Math.round(X) + a, Math.round(Y) + b, D, texture(a, b, hypot(a, b)))
  }

  return { box, face, front, layer, badge, result }
}
