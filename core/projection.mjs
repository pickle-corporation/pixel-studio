import { check } from './io.mjs'

// A shared inverse map keeps touching parts registered. Vertices are pixel
// boundaries [sourceX, sourceY, targetX, targetY]. Sample once at cell centres.
function meshMap([width, height], rows) {
  const inside = (x, y) => x >= 0 && y >= 0 && x <= width && y <= height
  check(
    Array.isArray(rows) &&
      rows.length >= 2 &&
      rows.length <= 64 &&
      Array.isArray(rows[0]) &&
      rows[0].length >= 2 &&
      rows[0].length <= 64,
    'Incomplete mesh',
  )
  const indices = new Int32Array(width * height).fill(-1)
  function triangle(a, b, c) {
    const u = b[2] - a[2],
      v = b[3] - a[3],
      r = c[2] - a[2],
      s = c[3] - a[3]
    const area = u * s - r * v
    check(
      area > 0 && (b[0] - a[0]) * (c[1] - a[1]) > (b[1] - a[1]) * (c[0] - a[0]),
      'Inverted or flat projection triangle',
    )
    const left = Math.min(a[2], b[2], c[2]),
      right = Math.max(a[2], b[2], c[2])
    const top = Math.min(a[3], b[3], c[3]),
      bottom = Math.max(a[3], b[3], c[3])
    for (let y = top; y < bottom; y++)
      for (let x = left; x < right; x++) {
        const dx = x + 0.5 - a[2],
          dy = y + 0.5 - a[3]
        const p = dx * s - dy * r,
          q = dy * u - dx * v
        if (p < 0 || q < 0 || p + q > area) continue
        const source = (k) => Math.floor(((area - p - q) * a[k] + p * b[k] + q * c[k]) / area)
        indices[y * width + x] = source(1) * width + source(0)
      }
  }
  for (const [j, row] of rows.entries()) {
    check(
      Array.isArray(row) &&
        row.length === rows[0].length &&
        row.every(
          (p) =>
            Array.isArray(p) &&
            p.length === 4 &&
            p.every(Number.isInteger) &&
            inside(p[0], p[1]) &&
            inside(p[2], p[3]),
        ),
      'Invalid projection vertex',
    )
    for (const [i, [sx, sy, tx, ty]] of row.entries()) {
      if (i === 0) check(sx === 0 && tx === 0, 'Incomplete left edge')
      if (i === row.length - 1) check(sx === width && tx === width, 'Incomplete right edge')
      if (j === 0) check(sy === 0 && ty === 0, 'Incomplete top edge')
      if (j === rows.length - 1) check(sy === height && ty === height, 'Incomplete bottom edge')
    }
    if (j === 0) continue
    for (let i = 1; i < row.length; i++) {
      const a = rows[j - 1][i - 1],
        b = rows[j - 1][i],
        c = row[i],
        d = row[i - 1]
      triangle(a, b, c)
      triangle(a, c, d)
    }
  }
  check(!indices.includes(-1), 'Incomplete mesh · frame partly uncovered')
  return indices
}

export function layerProjection(size, recipe, parts) {
  if (recipe === undefined) return (pixels) => pixels
  const [width, height] = size
  check(recipe && typeof recipe === 'object', 'Invalid projection')
  const map = meshMap(size, recipe.mesh)
  // Badges facing the camera can be attached without distorting their artwork.
  const offsets = new Map()
  for (const [id, positions] of Object.entries(recipe.offsets ?? {})) {
    const part = parts.find((p) => p.id === id)
    check(
      part &&
        Array.isArray(positions) &&
        positions.length === part.files.length &&
        positions.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isInteger)),
      'Invalid part offset · ' + id,
    )
    offsets.set(id, positions)
  }
  return (pixels, id, pose) => {
    const out = Buffer.alloc(pixels.length)
    const shift = offsets.get(id)?.[pose]
    if (shift) {
      const [dx, dy] = shift
      for (let i = 0; i < map.length; i++) {
        if (!pixels[4 * i + 3]) continue
        const x = (i % width) + dx,
          y = Math.floor(i / width) + dy
        check(x >= 0 && x < width && y >= 0 && y < height, 'Part out of bounds · ' + id)
        out.writeUInt32BE(pixels.readUInt32BE(i * 4), (y * width + x) * 4)
      }
    } else {
      for (let i = 0; i < map.length; i++) out.writeUInt32BE(pixels.readUInt32BE(map[i] * 4), i * 4)
    }
    return out
  }
}
