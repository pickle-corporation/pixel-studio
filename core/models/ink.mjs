// Integer, unfiltered scan conversion in local joint coordinates. Keeping the
// visible owner of each pixel gives Aseprite exactly the same flattened pose.
export function inkFrame(size, pivot) {
  const pixels = Buffer.alloc(size * size * 4),
    owners = new Uint8Array(size * size)
  const stack = [],
    colors = new Map()
  const { min, max, sin, cos, ceil, floor, round, hypot } = Math
  let m = [1, 0, 0, 1, ...pivot],
    group = 0,
    clipMask = null,
    stencil = null
  function save() {
    stack.push([m, group, clipMask])
  }
  function restore() {
    ;[m, group, clipMask] = stack.pop()
  }
  function point(x, y) {
    return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
  }
  function localPoint(x, y) {
    const [a, b, c, d, u, v] = m,
      det = a * d - b * c
    return [((x - u) * d - (y - v) * c) / det, ((y - v) * a - (x - u) * b) / det]
  }
  function translate(x, y) {
    m = [...m.slice(0, 4), ...point(x, y)]
  }
  function rotate(a) {
    const [u, v, w, z, x, y] = m,
      c = cos(a),
      s = sin(a)
    m = [u * c + w * s, v * c + z * s, w * c - u * s, z * c - v * s, x, y]
  }
  function scale(x, y) {
    m = [m[0] * x, m[1] * x, m[2] * y, m[3] * y, m[4], m[5]]
  }
  function color(c) {
    if (!colors.has(c)) {
      if (!/^#[0-9a-f]{6}$/i.test(c)) throw Error('Invalid ink ' + c)
      colors.set(c, parseInt(c.slice(1) + 'ff', 16))
    }
    return colors.get(c)
  }
  function span(x, x2, y, c) {
    if (x2 < x) return
    if (x < 0 || x2 >= size || y < 0 || y >= size)
      throw Error('Pose exceeds frame at ' + [x, x2, y])
    const p = y * size
    for (let i = p + x; i <= p + x2; i++) {
      if (clipMask && !clipMask[i]) continue
      if (stencil) {
        stencil[i] = 1
        continue
      }
      pixels.writeUInt32BE(c, i * 4)
      owners[i] = group
    }
  }
  function ellipse(x, y, w, h, fill, angle = 0) {
    const [cx, cy] = point(x, y),
      c = cos(angle),
      s = sin(angle)
    const a = (m[0] * c + m[2] * s) * w,
      b = (m[1] * c + m[3] * s) * w
    const d = (m[2] * c - m[0] * s) * h,
      e = (m[3] * c - m[1] * s) * h
    const r = hypot(b, e),
      slope = (a * b + d * e) / (r * r),
      half = Math.abs(a * e - d * b) / r,
      ink = color(fill)
    if (!r) return
    for (let j = ceil(cy - r); j <= cy + r; j++) {
      const k = j - cy,
        mid = cx + slope * k,
        dx = half * Math.sqrt(max(0, 1 - (k / r) ** 2))
      span(ceil(mid - dx), floor(mid + dx), j, ink)
    }
  }
  function line(path, fill, width = 1) {
    const r = max(0.56, width * hypot(m[0], m[1]) * 0.5),
      ink = color(fill)
    let [x, y] = point(path[0], path[1])
    for (let i = 2; i < path.length; i += 2) {
      const [u, v] = point(path[i], path[i + 1]),
        n = max(1, ceil(hypot(u - x, v - y) * 1.5))
      for (let j = 0; j <= n; j++) {
        const a = round(x + ((u - x) * j) / n),
          b = round(y + ((v - y) * j) / n)
        for (let k = -floor(r); k <= r; k++) {
          const dx = floor(Math.sqrt(r * r - k * k))
          span(a - dx, a + dx, b + k, ink)
        }
      }
      x = u
      y = v
    }
  }
  function poly(path, fill, edge, width = 1.6) {
    if (edge) line([...path, path[0], path[1]], edge, width)
    const pts = []
    let lo = Infinity,
      hi = -Infinity
    for (let i = 0; i < path.length; i += 2) {
      const q = point(path[i], path[i + 1])
      pts.push(q)
      lo = min(lo, q[1])
      hi = max(hi, q[1])
    }
    const ink = color(fill)
    for (let y = ceil(lo); y < hi; y++) {
      let prev = pts.at(-1)
      const hits = []
      for (const p of pts) {
        if (prev[1] > y !== p[1] > y)
          hits.push(prev[0] + ((p[0] - prev[0]) * (y - prev[1])) / (p[1] - prev[1]))
        prev = p
      }
      hits.sort((a, b) => a - b)
      for (let i = 1; i < hits.length; i += 2) span(ceil(hits[i - 1]), floor(hits[i]), y, ink)
    }
  }
  // Clustered highlights sit one pixel inside the outline. Match each
  // shadow to the visible layer so details stay sharp when parts overlap.
  function finish() {
    const ink = 0x170f23ff
    const tinted = new Map()
    function tone(base, lit) {
      const key = lit ? base : -base
      if (!tinted.has(key)) {
        const r = base >>> 24,
          g = (base >>> 16) & 255,
          b = (base >>> 8) & 255
        const rgb = lit
          ? [r * 0.68 + 81, g * 0.7 + 65, b * 0.7 + 50]
          : [r * 0.68 + 10, g * 0.61 + 8, b * 0.76 + 15]
        tinted.set(
          key,
          ((round(rgb[0]) << 24) | (round(rgb[1]) << 16) | (round(rgb[2]) << 8) | 255) >>> 0,
        )
      }
      return tinted.get(key)
    }
    for (let n = size * 2 + 2; n < owners.length - size * 2 - 2; n++) {
      const c = pixels.readUInt32BE(n * 4)
      if (!c || c === ink) continue
      const upper = n - size
      if (
        !pixels[4 * (upper - size) + 3] ||
        !pixels[4 * (upper - 1) + 3] ||
        !pixels[4 * (n - 2) + 3]
      ) {
        pixels.writeUInt32BE(tone(c, true), n * 4)
      } else if (
        owners[upper - size] > owners[n] ||
        !pixels[4 * (n + size * 2) + 3] ||
        !pixels[4 * (n + 2) + 3]
      ) {
        pixels.writeUInt32BE(tone(c, false), n * 4)
      }
    }
  }
  // The same scan converter defines the iris aperture and moving tail markings.
  function clip(path) {
    stencil = new Uint8Array(size * size)
    poly(path, '#000000')
    clipMask = stencil
    stencil = null
  }
  function joint(x, y, angle = 0) {
    save()
    translate(x, y)
    rotate(angle)
  }
  function layer(i) {
    group = i
  }
  return {
    pixels,
    clip,
    owners,
    finish,
    point,
    localPoint,
    save,
    restore,
    translate,
    rotate,
    scale,
    ellipse,
    line,
    poly,
    joint,
    layer,
  }
}
