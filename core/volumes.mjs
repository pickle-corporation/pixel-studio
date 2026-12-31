import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { deflateSync, inflateSync } from 'node:zlib'
import { check, hash, json, local, replace, snapshot } from './io.mjs'
import { encodeRGBA, decodeRGBA } from './png.mjs'
import { volumeRuntime } from './volume-runtime.mjs'
import { animationDocument } from './animation-aseprite.mjs'

const plyPath = '../adapters/ply2d/ply2d.cjs'
const require = createRequire(import.meta.url)
const packPath = (id) => 'sources/volumes/' + id + '.spritekiln.json'
const headings = Array.from({ length: 8 }, (_, i) => 45 * i)
const bytesFor = (m) => m.size ** 2 * 5 * headings.length * m.steps.length
const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max
const vector = (v, n, min, max) =>
  Array.isArray(v) && v.length === n && v.every((x) => integer(x, min, max))
const name = (s) => typeof s === 'string' && /^[a-zA-Z][a-zA-Z0-9_-]{0,40}$/.test(s)
const validId = (s) => name(s) && s === s.toLowerCase()

function inputs(snap, a) {
  const v = a.volume
  check(
    validId(a.id) &&
      a.kind === 'objects' &&
      v &&
      !a.variants &&
      !a.terrain &&
      !a.generation &&
      !a.effect &&
      !a.layout &&
      !a.rig &&
      !a.assembly,
    'Invalid volume record',
  )
  const engine = v.engine ?? 'ply2d'
  check(['ply2d', 'both', 'spritekiln'].includes(engine), 'Unknown volume renderer')
  check(
    typeof v.model === 'string' && /^sources\/volumes\/.+\.json$/.test(v.model),
    'Expected a volume model',
  )
  const model = snap.parse(v.model)
  const { size, origin, hinge, steps, parts, moving, blocks, colors } = model
  check(
    integer(size, 16, 192) &&
      vector(a.size, 2, size, size) &&
      vector(origin, 2, 0, size - 1) &&
      origin[0] === size / 2 &&
      vector(hinge, 3, -size, size),
    'Invalid volume format or pivot',
  )
  check(
    Array.isArray(parts) &&
      integer(parts.length, 1, 16) &&
      parts.every(name) &&
      !parts.includes('Outline') &&
      new Set(parts).size === parts.length,
    'Invalid volume parts',
  )
  check(
    Array.isArray(steps) &&
      integer(steps.length, 1, 16) &&
      steps[0] === 0 &&
      steps.every((n, i) => integer(n, 0, 180) && (!i || n > steps[i - 1])) &&
      (steps.length === 1 ? !moving : parts.includes(moving)),
    'Invalid joint',
  )
  check(
    Array.isArray(blocks) &&
      integer(blocks.length, 1, 1024) &&
      colors &&
      typeof colors === 'object' &&
      Object.entries(colors).every(
        ([k, c]) => name(k) && typeof c === 'string' && /^[0-9a-f]{6}$/i.test(c),
      ),
    'Invalid materials or blocks',
  )
  for (const b of blocks) {
    check(
      parts.includes(b?.part) &&
        typeof b.color === 'string' &&
        Object.hasOwn(colors, b.color) &&
        vector(b.lo, 3, -size, size) &&
        vector(b.hi, 3, -size, size) &&
        b.hi.every((n, i) => n > b.lo[i]),
      'Invalid volume block',
    )
  }
  let cells = 0
  for (const part of parts) {
    const group = blocks.filter((b) => b.part === part)
    check(group.length, 'Empty part · ' + part)
    cells += [0, 1, 2].reduce(
      (n, i) =>
        n * (Math.max(...group.map((b) => b.hi[i])) - Math.min(...group.map((b) => b.lo[i]))),
      1,
    )
  }
  check(cells <= 2000000, 'Volume too large')
  let materials
  if (v.finish && engine !== 'spritekiln') {
    check(
      v.finish.type === 'chest' &&
        typeof v.finish.file === 'string' &&
        /^sources\/materials\/.+\.json$/.test(v.finish.file) &&
        parts.join(',') === 'Case,Lock,Treasure,Lid' &&
        moving === 'Lid',
      'Incompatible paint profile',
    )
    materials = snap.parse(v.finish.file)
    const { tiles, palette } = materials
    check(
      Array.isArray(palette) &&
        integer(palette.length, 1, 256) &&
        palette.every((c) => vector(c, 3, 0, 255)),
      'Invalid palette',
    )
    for (const key of [
      'wood',
      'front',
      'side',
      'lock',
      'shell',
      'end',
      'lining',
      'treasure',
      'edge',
    ]) {
      const t = tiles?.[key]
      check(
        t &&
          integer(t.w, 1, 512) &&
          integer(t.h, 1, 512) &&
          vector(t.p, t.w * t.h, 0, palette.length - 1),
        'Invalid texture · ' + key,
      )
    }
  }
  return { engine, model, materials }
}

function kilnFrames(model, raw) {
  const n = model.size ** 2
  return (direction, step) => {
    const off = (step * 8 + direction) * n * 5
    return [raw.subarray(off, off + n * 4), raw.subarray(off + n * 4, off + n * 5)]
  }
}
function unpack(snap, id, model) {
  const pack = snap.parse(packPath(id))
  check(pack.source === hash(json(model)), 'Model changed · run volume again')
  const raw = inflateSync(Buffer.from(pack.data, 'base64'), { maxOutputLength: bytesFor(model) })
  check(raw.length === bytesFor(model) && hash(raw) === pack.sha256, 'Corrupt pre-rendered atlas')
  return kilnFrames(model, raw)
}

export function bakeVolume(root, id) {
  check(validId(id), 'Invalid volume ID')
  const snap = snapshot(root),
    doc = snap.parse('studio.json'),
    path = 'assets/objects/' + id + '.json'
  check(
    doc.version === 5 && Array.isArray(doc.resources) && doc.resources.includes(path),
    'Unknown volume',
  )
  const a = snap.parse(path)
  check(a.id === id, 'ID mismatch')
  const { model, engine } = inputs(snap, a)
  check(engine !== 'ply2d', 'Enable pre-rendering in the volume record')
  const input = json(model)
  const result = spawnSync(
    process.env.PIXEL_PYTHON || 'python3',
    ['-B', fileURLToPath(new URL('../adapters/spritekiln/volume.py', import.meta.url))],
    { input, maxBuffer: bytesFor(model) + 1024 * 1024 },
  )
  check(
    result.status === 0 && result.stdout?.length === bytesFor(model),
    'Pre-rendering · ' + (result.error?.message || result.stderr?.toString() || 'incomplete render'),
  )
  const raw = result.stdout
  // Reject incomplete or cropped poses before replacing the last good bake.
  variant(model, 'spritekiln', kilnFrames(model, raw))
  check(
    hash(json(snapshot(root).parse(a.volume.model))) === hash(input),
    'Model changed while rendering',
  )
  replace(
    local(root, packPath(id)),
    json({ source: hash(input), sha256: hash(raw), data: deflateSync(raw).toString('base64') }),
  )
  return packPath(id)
}

function variant(model, id, frame) {
  const { size, origin, steps } = model
  // ply2d reserves the outermost pixel for rasterization. Require a clear
  // second row/column so clipped voxels cannot pass as a clean silhouette.
  const margin = id === 'spritekiln' ? 1 : 2
  const poses = steps.map((angle, j) =>
    headings.map((yaw, d) => {
      const [rgba, ids] = frame(d, j)
      let visible = false
      for (let i = 0; i < ids.length; i++)
        if (rgba[i * 4 + 3]) {
          check(
            ids[i] <= model.parts.length &&
              i % size >= margin &&
              i % size < size - margin &&
              i >= size * margin &&
              i < size * (size - margin),
            'Invalid part or clipped frame · ' + id + ' ' + yaw + '° / ' + angle + '°',
          )
          visible = true
        }
      check(visible, 'Invisible volume')
      return { rgba, ids }
    }),
  )
  const last = steps.length - 1,
    cols = 8,
    width = size * cols,
    height = size * (last ? 2 + steps.length * 2 : 1)
  const pixels = Buffer.alloc(width * height * 4),
    mask = Buffer.alloc(pixels.length)
  let cursor = 0
  function place(d, j, ms) {
    const { rgba, ids } = poses[j][d]
    const x = (cursor % cols) * size,
      y = Math.floor(cursor / cols) * size
    cursor++
    for (let r = 0; r < size; r++) {
      const offset = ((y + r) * width + x) * 4
      pixels.set(rgba.subarray(r * size * 4, (r + 1) * size * 4), offset)
      for (let u = 0; u < size; u++) {
        const i = r * size + u
        mask[offset + 4 * u] = ids[i]
        mask[offset + 4 * u + 3] = rgba[4 * i + 3]
      }
    }
    return { x, y, pivot: origin, ms, yaw: headings[d], angle: steps[j] }
  }
  const clips = [
    { id: 'turn_closed', loop: true, frames: headings.map((_, d) => place(d, 0, 240)) },
  ]
  if (last) {
    clips.push({ id: 'turn_open', loop: true, frames: headings.map((_, d) => place(d, last, 240)) })
    headings.forEach((yaw, d) => {
      for (const reverse of [false, true])
        clips.push({
          id: (reverse ? 'close_' : 'open_') + String(yaw).padStart(3, '0'),
          loop: false,
          frames: steps.map((_, i) => place(d, reverse ? last - i : i, 80)),
        })
    })
  }
  const png = (pixels) => encodeRGBA({ width, height, pixels }).toString('base64')
  return {
    id,
    title: { ply2d: 'Interactive', painted: 'Painted', spritekiln: 'Pre-rendered' }[id],
    clips,
    png: png(pixels),
    mask: png(mask),
  }
}

export function makeVolume(snap, a) {
  const { model, materials, engine } = inputs(snap, a)
  const variants = []
  if (engine !== 'spritekiln') {
    const render = volumeRuntime(require(plyPath), model, materials)
    for (const id of materials ? ['ply2d', 'painted'] : ['ply2d']) {
      variants.push(
        variant(model, id, (d, j) => render.draw(headings[d], model.steps[j], id === 'painted')),
      )
    }
  }
  if (engine !== 'ply2d') variants.push(variant(model, 'spritekiln', unpack(snap, a.id, model)))
  const { size, origin, steps, parts } = model
  return {
    id: a.id,
    kind: a.kind,
    title: a.title,
    size: a.size,
    variants,
    volume: {
      engine,
      model: engine === 'spritekiln' ? { size, origin, steps, parts } : model,
      materials,
    },
  }
}

export function volumeScript(assets) {
  if (!assets.some((a) => a.volume && a.volume.engine !== 'spritekiln')) return ''
  const text = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')
  return (
    '/*! ' +
    text('../adapters/ply2d/LICENSE') +
    '*/\nconst plyEngine=(()=>{const module={exports:{}};' +
    text(plyPath) +
    '\nreturn module.exports})()\n' +
    volumeRuntime.toString() +
    '\n'
  )
}

export function volumeFiles(a) {
  const [w, h] = a.size,
    parts = ['Outline', ...a.volume.model.parts]
  return a.variants.flatMap((v) => {
    const base = 'reviews/volumes/' + a.id + '/' + v.id
    const png = Buffer.from(v.png, 'base64'),
      mask = Buffer.from(v.mask, 'base64')
    const { pixels, width } = decodeRGBA(png, a.id),
      ids = decodeRGBA(mask, a.id).pixels
    const frames = [],
      owners = [],
      stops = [0],
      tags = []
    for (const c of v.clips) {
      const first = frames.length
      for (const f of c.frames) {
        const rgba = Buffer.alloc(w * h * 4),
          owner = new Uint8Array(w * h)
        for (let y = 0; y < h; y++) {
          const src = ((f.y + y) * width + f.x) * 4
          pixels.copy(rgba, y * w * 4, src, src + w * 4)
          for (let x = 0; x < w; x++) owner[y * w + x] = ids[src + x * 4]
        }
        frames.push(rgba)
        owners.push(owner)
        stops.push(stops.at(-1) + f.ms)
      }
      tags.push({ key: c.id, loop: c.loop, first, last: frames.length - 1 })
    }
    const writer = animationDocument({ w, h, frames, stops, parts, owners, tags })
    let step = writer.next()
    while (!step.done) step = writer.next(deflateSync(step.value))
    const meta = {
      file: v.id + '.png',
      mask: v.id + '-parts.png',
      size: a.size,
      parts,
      clips: v.clips,
    }
    return [
      { file: base + '.png', bytes: png },
      { file: base + '-parts.png', bytes: mask },
      { file: base + '.json', bytes: Buffer.from(json(meta)) },
      { file: base + '.aseprite', bytes: step.value },
    ]
  })
}
