import { attackSheet } from './attack-art.mjs'
import { enemyId } from './art-requests.mjs'
import { check } from './io.mjs'
import { decodeImage, encodeRGBA } from './png.mjs'
const { min, max, round, floor } = Math
function canvas(width, height) {
  return { width, height, pixels: Buffer.alloc(width * height * 4) }
}
// Image generators often shift rows or columns. Pick the emptiest seam
// near each nominal division, independently for every row.
function cuts(size, parts, histogram) {
  const step = size / parts,
    points = [0]
  for (let i = 1; i < parts; i++) {
    const nominal = i * step
    let score = Infinity,
      best = 0
    for (let k = round(nominal - step * 0.24); k <= nominal + step * 0.24; k++) {
      const cost = histogram[k] + histogram[k - 1] + Math.abs(k - nominal) / step
      if (cost < score) {
        score = cost
        best = k
      }
    }
    points.push(best)
  }
  return [...points, size]
}
export function cells(bytes, name, cols, rows) {
  const src = decodeImage(bytes, name, 16000000)
  const { width: w, height: h, pixels: p } = src
  check(w >= cols * 12 && h >= rows * 12, 'Sheet too small: ' + name)
  const rowInk = new Uint32Array(h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (p[(y * w + x) * 4 + 3] > 130) rowInk[y]++
  const ys = cuts(h, rows, rowInk),
    result = []
  for (let j = 0; j < rows; j++) {
    const colInk = new Uint32Array(w)
    for (let y = ys[j]; y < ys[j + 1]; y++)
      for (let x = 0; x < w; x++) if (p[(y * w + x) * 4 + 3] > 130) colInk[x]++
    const xs = cuts(w, cols, colInk)
    for (let i = 0; i < cols; i++) {
      const lo = xs[i],
        hi = xs[i + 1],
        top = ys[j],
        bottom = ys[j + 1]
      const ink = new Uint32Array(h),
        line = new Uint32Array(w)
      let total = 0,
        mass = 0
      for (let y = top; y < bottom; y++)
        for (let x = lo; x < hi; x++) {
          if (p[(y * w + x) * 4 + 3] < 130) continue
          ink[y]++
          line[x]++
          total++
          mass += x
        }
      const density = total / ((hi - lo) * (bottom - top))
      check(
        density > 0.014 && density < 0.91,
        name + ' cell ' + (j * cols + i + 1) + ' is empty or lacks transparency',
      )
      const minX = max(1, floor((bottom - top) * 0.013)),
        minY = max(1, floor((hi - lo) * 0.013))
      let a = lo,
        b = hi - 1,
        c = top,
        d = bottom - 1
      while (a <= b && line[a] < minX) a++
      while (b > a && line[b] < minX) b--
      while (c <= d && ink[c] < minY) c++
      while (d > c && ink[d] < minY) d--
      check(b > a && d > c, 'Invalid sprite extent: ' + name)
      const width = b - a + 1,
        height = d - c + 1
      // Find the upper edge of the widest continuous support, ignoring narrow rigging.
      let surface = c,
        widest = 0
      for (let y = c; y <= d; y++) {
        let run = 0
        for (let x = a; x <= b; x++) {
          run = p[(y * w + x) * 4 + 3] > 150 ? run + 1 : 0
          if (run > widest) {
            widest = run
            surface = y
          }
        }
      }
      while (surface > c && ink[surface - 1] >= widest * 0.81) {
        surface--
      }
      result.push({ src, x: a, y: c, width, height, center: mass / total - a, surface: surface - c })
    }
  }
  return result
}
function blit(frame, out, left, top, w, h, soft = false) {
  const { src, x, y, width, height } = frame
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const dx = left + i,
        dy = top + j
      if (dx < 0 || dy < 0 || dx >= out.width || dy >= out.height) continue
      const u = x + floor(((i + 0.5) * width) / w),
        v = y + floor(((j + 0.5) * height) / h)
      const a = 4 * (u + v * src.width),
        b = 4 * (dx + dy * out.width)
      if (soft) {
        out.pixels.writeUInt32LE(src.pixels.readUInt32LE(a), b)
        continue
      }
      if (src.pixels[a + 3] < 112) continue
      out.pixels.writeUInt32LE(src.pixels.readUInt32LE(a), b)
      out.pixels[b + 3] = 255
    }
}
function actorFrames(frames, cols, rows, cellW, cellH, px, py, maxH, pose) {
  const dst = canvas(cols * cellW, rows * cellH)
  const scale = min(
    ...frames.map((f) => min(maxH / f.height, (px - 2) / f.center, (cellW - px - 2) / (f.width - f.center))),
  )
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const [idx, dy] = pose(i, j)
      const f = frames[idx],
        w = round(f.width * scale),
        h = round(f.height * scale)
      const x = px - round(f.center * scale),
        y = py - h + dy
      check(
        w > 3 && h > 3 && x >= 0 && x + w <= cellW && y >= 0 && y + h <= cellH,
        'Inconsistent pose dimensions',
      )
      blit(f, dst, i * cellW + x, j * cellH + y, w, h)
    }
  return encodeRGBA(dst)
}
// Preserve proportions on non-exact generator aspect ratios, using the
// center cut of the reserved play area for the native light sampler.
export function projectedLand(bytes) {
  const src = decodeImage(bytes, 'landscape', 16000000)
  const { width: w, height: h } = src
  check(w >= h && w >= 640 && h >= 360, 'Expected a wide scene of at least 640 by 360')
  if (Math.abs(w / h - 16 / 9) < 0.08) return bytes
  const width = min(w, floor((h * 16) / 9)),
    height = min(h, floor((w * 9) / 16))
  const out = canvas(960, 540)
  blit({ src, x: floor((w - width) / 2), y: floor((h - height) / 2), width, height }, out, 0, 0, 960, 540)
  return encodeRGBA(out)
}
export function exportEnemies(attackFX, combat, generated, paths, read, texture) {
  if (!combat) return
  const sheets = []
  const files = Array.isArray(paths) ? paths : [paths]
  const count = combat.groups?.length ?? 1
  if (!generated) check(files.length === count, 'Expected one enemy sheet per group')
  for (let i = 0; i < count; i++) {
    const id = enemyId(i)
    check(generated ? generated[id] : files[i], 'Combat requires an enemy sprite sheet for ' + id)
    const sheet = enemySheet(generated ? generated[id] : read(files[i]), combat.groups?.[i].boss ? 2 : 1)
    texture(id, sheet)
    sheets.push(sheet)
  }
  texture('attacks', attackSheet(attackFX))
  return sheets
}
export function enemySheet(bytes, scale = 1) {
  return actorFrames(
    cells(bytes, 'enemy', 4, 2),
    4,
    2,
    64 * scale,
    56 * scale,
    32 * scale,
    50 * scale,
    42 * scale,
    (i, j) => [4 * j + i, 0],
  )
}
export function profileSheet(bytes) {
  const frames = cells(bytes, 'poses', 4, 4)
  return actorFrames(frames, 16, 6, 80, 56, 50, 46, 40, (i, j) => {
    if (j === 0) return [[0, 0, 1, 1, 2, 2, 1, 3][floor(i / 2)], 0]
    if (j === 1) return [4 + floor(i / 2), i % 8 === 0 || i % 8 === 1 ? -2 : 0]
    return [10 + j, 0]
  })
}
export function compassSheets(files) {
  const frames = ['rest', 'contact', 'passing', 'opposite'].flatMap((id) => cells(files[id], id, 4, 2))
  return [0, 1, 2].map((gait) =>
    actorFrames(frames, 24, 8, 160, 160, 60, 112, 83, (i, d) => {
      const part = floor(i / 6)
      return [
        d + (gait ? [8, 16, 24, 16][part] : 0),
        gait === 2 && part % 2 ? -4 : gait === 0 && part === 2 ? -1 : 0,
      ]
    }),
  )
}
export function foreground(bytes) {
  const tiles = cells(bytes, 'near', 2, 2)
  return tiles.map((f) => {
    const img = canvas(128, 128),
      scale = min(128 / f.width, 128 / f.height)
    const w = round(f.width * scale),
      h = round(f.height * scale)
    blit(f, img, round((128 - w) / 2), 128 - h, w, h)
    return encodeRGBA(img)
  })
}
export function depthSprites(bytes, front, texture) {
  return cells(bytes, 'depth', 3, 2)
    .slice(0, front ? 6 : 3)
    .map((f, i) => {
      const file = 'depth' + i,
        scale = Math.min(192 / f.width, 160 / f.height)
      const w = Math.max(1, round(scale * f.width)),
        h = Math.max(1, round(scale * f.height))
      const out = canvas(w, h)
      blit(f, out, 0, 0, w, h, true)
      texture(file, encodeRGBA(out))
      return { file, w, h }
    })
}
export function scenery(bytes, world, texture) {
  const [fixed, moving, gate, near] = cells(bytes, 'props', 2, 2)
  const painted = new Set()
  for (const p of world.platforms) {
    const f = p.hz ? moving : fixed,
      key = 'p' + p.w + (p.hz ? 'm' : '')
    const h = min(122, round((p.w * f.height) / f.width))
    p.offset = round((h * f.surface) / f.height)
    if (painted.has(key)) continue
    const img = canvas(p.w, 176)
    blit(f, img, 0, 0, p.w, h)
    texture(key, encodeRGBA(img))
    painted.add(key)
  }
  for (const [name, f, w, h] of [
    ['soleil', gate, 62, 80],
    ...(world.front.length ? [['near', near, 128, 128]] : []),
  ]) {
    const img = canvas(w, h),
      scale = min(w / f.width, h / f.height)
    const sw = round(scale * f.width),
      sh = round(scale * f.height)
    blit(f, img, round((w - sw) / 2), h - sh, sw, sh)
    texture(name, encodeRGBA(img))
  }
}
