import { inkFrame } from './ink.mjs'

// Local contours use absolute move, line and quadratic commands. They are
// independent of the pose, so flatten each authored curve just once.
const contours = new Map()
function flatten(shape) {
  if (typeof shape !== 'string') return shape
  if (contours.has(shape)) return contours.get(shape)
  const tokens = shape.match(/[MLQZ]|-?(?:\d*\.)?\d+/g)
  const pts = []
  for (let i = 0; i < tokens.length;) {
    const op = tokens[i++]
    if (op === 'Z') break
    const a = +tokens[i++],
      b = +tokens[i++]
    if (op === 'M' || op === 'L') pts.push(a, b)
    else if (op === 'Q') {
      const x = pts.at(-2),
        y = pts.at(-1),
        u = +tokens[i++],
        v = +tokens[i++]
      for (let j = 1; j <= 6; j++) {
        const t = j / 6,
          w = 1 - t
        pts.push(x * w * w + 2 * a * t * w + u * t * t, y * w * w + 2 * b * t * w + v * t * t)
      }
    } else throw Error('Unsupported contour ' + op)
  }
  contours.set(shape, pts)
  return pts
}

// Subpixel articulation with hard alpha at game size. Keep the owner of the
// centre sample so the five exported layers reconstruct the exact same cel.
export function cel(size, pivot) {
  const n = 3,
    w = size * n,
    c = inkFrame(
      w,
      pivot.map((x) => n * x - 0.5),
    )
  c.scale(n, n)
  const path = (v, f, o, width = 0.84) => c.poly(flatten(v), f, o, width)
  const line = (v, col, width = 0.55) => c.line(v, col, width)
  function oval(x, y, rx, ry, col, edge = '', width = 0.85, angle = 0) {
    if (edge) c.ellipse(x, y, rx + width * 0.5, ry + width * 0.5, edge, angle)
    c.ellipse(x, y, rx, ry, col, angle)
  }
  function resolve() {
    const pixels = Buffer.alloc(size * size * 4),
      owners = new Uint8Array(size * size)
    const src = c.pixels
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const i = y * size + x,
          base = (y * w + x) * n
        // One occupied row alone cannot meet the four-sample coverage threshold.
        if (
          !src[(base + w) * 4 + 3] &&
          !src[(base + w + 1) * 4 + 3] &&
          !src[(base + w + 2) * 4 + 3] &&
          !src[base * 4 + 3] &&
          !src[(base + 1) * 4 + 3] &&
          !src[(base + 2) * 4 + 3]
        )
          continue
        let r = 0,
          g = 0,
          b = 0,
          count = 0,
          owner
        for (let v = 0; v < n; v++)
          for (let u = 0; u < n; u++) {
            const k = base + v * w + u
            if (!src[4 * k + 3]) continue
            if (owner === undefined || (u === 1 && v === 1)) owner = c.owners[k]
            r += src[4 * k]
            g += src[4 * k + 1]
            b += src[4 * k + 2]
            count++
          }
        if (count < 4) continue
        owners[i] = owner
        pixels[i * 4] = Math.round(r / count)
        pixels[i * 4 + 1] = Math.round(g / count)
        pixels[i * 4 + 2] = Math.round(b / count)
        pixels[i * 4 + 3] = 255
      }
    return { pixels, owners }
  }
  function snap(x, y) {
    const pixel = (v) => Math.floor((v + 0.5) / n) * n + (n - 1) / 2
    return c.localPoint(...c.point(x, y).map(pixel))
  }
  return { c, path, line, oval, resolve, snap }
}
