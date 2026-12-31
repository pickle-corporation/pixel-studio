import { check, hash, json } from './io.mjs'
import { decodeRGBA, encodeRGBA } from './png.mjs'
import { readTask } from './direction.mjs'

function bounds({ width, height, pixels }) {
  let x0 = width,
    y0 = height,
    x1 = -1,
    y1 = -1
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] < 128) continue
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }
  check(x1 >= x0 && y1 >= y0, 'No visible silhouette')
  return [x0, y0, x1, y1]
}

// Each cell samples a small area around its centre. Alpha coverage decides
// occupancy independently from colour so transparent RGB cannot bleed in.
export function sample(input, { format: [width, height], padding }) {
  const [x0, y0, x1, y1] = bounds(input)
  const w = x1 - x0 + 1,
    h = y1 - y0 + 1
  const s = Math.min((width - 2 * padding) / w, (height - 2 * padding) / h)
  const dw = Math.max(1, Math.round(w * s)),
    dh = Math.max(1, Math.round(h * s))
  const left = Math.floor((width - dw) / 2),
    top = height - padding - dh
  const pixels = Buffer.alloc(width * height * 4)
  const steps = Math.min(8, Math.ceil(1 / s))
  for (let y = 0; y < dh; y++)
    for (let x = 0; x < dw; x++) {
      let a = 0,
        r = 0,
        g = 0,
        b = 0
      for (let j = 0; j < steps; j++)
        for (let i = 0; i < steps; i++) {
          const ix = x0 + Math.floor(((x + 0.15 + (0.7 * (i + 0.5)) / steps) * w) / dw)
          const iy = y0 + Math.floor(((y + 0.15 + (0.7 * (j + 0.5)) / steps) * h) / dh)
          const k = (iy * input.width + ix) * 4
          const alpha = input.pixels[k + 3]
          a += alpha
          r += alpha * input.pixels[k]
          g += alpha * input.pixels[k + 1]
          b += alpha * input.pixels[k + 2]
        }
      if (a < 127.5 * steps * steps) continue
      const p = ((y + top) * width + x + left) * 4
      pixels.set([Math.round(r / a), Math.round(g / a), Math.round(b / a), 255], p)
    }
  const out = { width, height, pixels }
  const bottom = bounds(out)[3],
    shift = height - padding - 1 - bottom
  if (shift > 0) {
    pixels.copyWithin(shift * width * 4, 0)
    pixels.fill(0, 0, shift * width * 4)
  }
  return out
}

export function mapPalette(sprite, colors) {
  const pixels = Buffer.from(sprite.pixels)
  const palette = colors.map((s) => Buffer.from(s.slice(1), 'hex'))
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) continue
    let best = Infinity,
      match
    for (const entry of palette) {
      const dr = pixels[i] - entry[0],
        dg = pixels[i + 1] - entry[1],
        db = pixels[i + 2] - entry[2]
      const cost = 3 * dr * dr + 4 * dg * dg + 2 * db * db
      if (cost < best) {
        best = cost
        match = entry
      }
    }
    pixels.set(match, i)
  }
  return { ...sprite, pixels }
}

export function inspectSprite(image, style) {
  const { width, height, pixels } = image
  const box = bounds(image),
    palette = new Set(style.palette.map((c) => c.toLowerCase()))
  const colors = new Set()
  let occupied = 0,
    outside = 0,
    partial = 0
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) continue
    if (pixels[i + 3] !== 255) partial++
    const rgb = '#' + pixels.toString('hex', i, i + 3)
    colors.add(rgb)
    if (!palette.has(rgb)) outside++
    occupied++
  }
  const bottom = height - 1 - style.padding
  const checks = {
    dimensions: width === style.format[0] && height === style.format[1],
    palette: outside === 0,
    alpha: partial === 0,
    alignment: box[3] === bottom,
    padding: Math.min(box[0], box[1], width - 1 - box[2], height - 1 - box[3]) >= style.padding,
  }
  return {
    box,
    occupied,
    colors: colors.size,
    outside,
    partial,
    checks,
    pass: Object.values(checks).every(Boolean),
  }
}

export function prepare(snap, style, a) {
  const task = readTask(snap, style, a.id)
  const file = 'sources/imagegen/' + a.id + '.png'
  check(
    a.variants.length === 2 &&
      a.variants[0].id === 'sample' &&
      a.variants[1].id === 'palette' &&
      a.variants.every((v) => v.source === file && !v.clips),
    'Invalid generated versions',
  )
  check(
    hash(json(task)) === a.generation.brief && String(a.size) === String(style.format),
    'Brief mismatch · ' + a.id,
  )
  const raw = snap.read(file)
  check(hash(raw) === a.generation.original, 'Original changed · ' + a.id)
  const image = decodeRGBA(raw, file)
  const draft = sample(image, style)
  return {
    variants: { sample: encodeRGBA(draft), palette: encodeRGBA(mapPalette(draft, style.palette)) },
    provenance: {
      prompt: task.prompt,
      reference: task.reference,
      provider: task.provider,
      original: a.generation.original,
      sourceSize: [image.width, image.height],
    },
  }
}
