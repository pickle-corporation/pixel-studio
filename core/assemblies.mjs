import { check, json } from './io.mjs'
import { decodeRGBA, encodeRGBA } from './png.mjs'
import { sample, mapPalette } from './sprites.mjs'
import { layerProjection } from './projection.mjs'
import { isometric } from './isometric.mjs'
import { chartShop } from './models/chart-shop.mjs'

const modes = { layers: 'Layers', volume: 'Volume' }
const valid = (id) => typeof id === 'string' && /^[a-z][a-z0-9_-]*$/.test(id)
const text = (s) => typeof s === 'string' && s.trim()
const color = (s) => typeof s === 'string' && /^#[a-f0-9]{6}$/i.test(s)
const point = (p, size) =>
  Array.isArray(p) &&
  p.length === 2 &&
  p.every((x, i) => Number.isInteger(x) && x >= 0 && x <= size[i])
function labels(list, max) {
  check(
    Array.isArray(list) &&
      list.length > 0 &&
      list.length <= max &&
      list.every((p) => valid(p.id) && text(p.title)) &&
      new Set(list.map((p) => p.id)).size === list.length,
    'Invalid part or control list',
  )
}
function validateParts(parts, controls) {
  labels(parts, 24)
  const keys = parts.filter((p) => p.control !== undefined).map((p) => p.control)
  check(
    keys.every((k) => controls.some((c) => c.id === k)) &&
      controls.every((c) => keys.includes(c.id)),
    'Unknown or unused control',
  )
}
function layered(snap, { size, assembly: { layers: parts, projection } }) {
  const project = layerProjection(size, projection, parts)
  const bank = parts.map((p) => {
    check(
      Array.isArray(p.files) && p.files.length === (p.control ? 2 : 1),
      'Missing sources · ' + p.id,
    )
    return p.files.map((file, pose) => {
      check(
        typeof file === 'string' && /^sources\/(layers|imagegen)\/.+\.png$/.test(file),
        'Invalid layer source',
      )
      let im = decodeRGBA(snap.read(file), file)
      if (p.sample) {
        const { padding, palette } = p.sample
        check(
          Number.isInteger(padding) &&
            padding >= 0 &&
            padding * 2 < Math.min(...size) &&
            Array.isArray(palette) &&
            palette.length > 0 &&
            palette.length <= 256 &&
            palette.every(color),
          'Invalid sampling',
        )
        im = mapPalette(sample(im, { format: size, padding }), palette)
      }
      check(im.width === size[0] && im.height === size[1], 'Invalid layer size · ' + file)
      for (let i = 3; i < im.pixels.length; i += 4)
        check(im.pixels[i] === 0 || im.pixels[i] === 255, 'Partial alpha · ' + file)
      return project(im.pixels, p.id, pose)
    })
  })
  return {
    parts,
    draw: (state) => parts.map((p, i) => bank[i][p.control && state[p.control] ? 1 : 0]),
  }
}

function boxes(ctx, model, state) {
  for (const p of model.parts) {
    ctx.layer(p.id)
    const rows = p.control && state[p.control] ? p.on : p.boxes
    check(Array.isArray(rows) && rows.length <= 1024, 'Invalid blocks')
    for (const row of rows) {
      check(Array.isArray(row) && row.length === 8, 'Incomplete block')
      const [x, y, z, w, d, h, key, tone] = row
      check(
        [x, y, z, w, d, h].every((n) => Number.isFinite(n) && Math.abs(n) <= 2048) &&
          Math.min(w, d, h) > 0 &&
          Object.hasOwn(model.ramps, key) &&
          Number.isInteger(tone) &&
          tone >= 1 &&
          tone <= 5,
        'Invalid block · ' + p.id,
      )
      ctx.box(x, y, z, w, d, h, model.ramps[key], tone, 0, true)
    }
  }
}
function volumetric(snap, { size, assembly: { volume, controls } }) {
  check(
    typeof volume === 'string' && /^sources\/volumes\/.+\.json$/.test(volume),
    'Invalid volume source',
  )
  const model = snap.parse(volume)
  const { parts, ramps, origin, type, hinge, cutaway } = model
  validateParts(parts, controls)
  check(
    point(origin, size) && ['chart-shop', 'boxes'].includes(type),
    'Invalid model or origin',
  )
  check(
    ramps &&
      Object.values(ramps).every((r) => Array.isArray(r) && r.length === 7 && r.every(color)),
    'Invalid color ramp',
  )
  if (type === 'chart-shop') {
    check(
      ['stone', 'wood', 'copper', 'sun', 'tile', 'red', 'blue', 'plaster'].every((k) =>
        Object.hasOwn(ramps, k),
      ),
      'Missing material',
    )
    check(
      ['sign', 'door', 'light'].every((k) => controls.some((c) => c.id === k)),
      'Missing shop controls',
    )
  }
  if (hinge) {
    const { angles, ms, control } = hinge
    check(
      type === 'chart-shop' &&
        control === 'door' &&
        Number.isInteger(ms) &&
        ms > 0 &&
        Array.isArray(angles) &&
        angles.length >= 3 &&
        angles.length <= 31 &&
        angles[0] === 0 &&
        angles.at(-1) === 90 &&
        angles.every((a, i) => Number.isFinite(a) && (!i || a > angles[i - 1])),
      'Invalid hinge',
    )
  }
  if (cutaway)
    check(
      Array.isArray(cutaway) &&
        cutaway.length &&
        cutaway.every((id) => parts.some((p) => p.id === id)),
      'Invalid cutaway',
    )
  function draw(state, angle) {
    const ctx = isometric(size, origin)
    if (type === 'chart-shop') chartShop(ctx, ramps, state, angle)
    else boxes(ctx, model, state)
    check(
      JSON.stringify(Object.keys(ctx.result)) === JSON.stringify(parts.map((p) => p.id)),
      'Invalid part order',
    )
    return Object.values(ctx.result)
  }
  return { parts, draw, hinge, cutaway }
}
function compose(layers) {
  const pixels = Buffer.alloc(layers[0].length)
  for (const layer of layers)
    for (let i = 0; i < layer.length; i += 4)
      if (layer[i + 3]) pixels.writeUInt32BE(layer.readUInt32BE(i), i)
  return pixels
}
function atlas([w, h], columns, frames) {
  const width = w * columns,
    height = h * Math.ceil(frames.length / columns)
  const pixels = Buffer.alloc(width * height * 4)
  frames.forEach((frame, index) => {
    const x = (index % columns) * w,
      y = Math.floor(index / columns) * h
    for (let j = 0; j < h; j++)
      frame.copy(pixels, ((y + j) * width + x) * 4, j * w * 4, (j + 1) * w * 4)
  })
  return encodeRGBA({ width, height, pixels }).toString('base64')
}
function audit(parts, from, to, key) {
  const changed = []
  for (let i = 0; i < parts.length; i++) {
    if (from.layers[i].equals(to.layers[i])) continue
    check(parts[i].control === key, 'Unexpected change · ' + key + ' / ' + parts[i].id)
    changed.push(parts[i].id)
  }
  let pixels = 0
  for (let i = 0; i < from.pixels.length; i += 4)
    if (from.pixels.readUInt32BE(i) !== to.pixels.readUInt32BE(i)) pixels++
  check(pixels > 0, 'Invisible action · ' + key)
  return { control: key, from: from.index, to: to.index, changed, pixels }
}
function buildVariant(a, id, renderer) {
  const { parts, draw, hinge, cutaway } = renderer
  const {
    size: [w, h],
    assembly: { controls, pivot },
  } = a
  const count = 2 ** controls.length,
    columns = Math.min(4, count)
  const n = count + (hinge ? ((hinge.angles.length - 2) * count) / 2 : 0) + (cutaway ? 1 : 0)
  check(
    w * h * columns * Math.ceil(n / columns) * (parts.length + 1) <= 32000000,
    'Assembly too large',
  )
  const frames = [],
    clips = [],
    checks = [],
    transitions = []
  const state = (i) => Object.fromEntries(controls.map((c, k) => [c.id, Boolean(i & (1 << k))]))
  function append(layers) {
    const index = frames.length
    const frame = { index, layers, pixels: compose(layers) }
    frames.push(frame)
    return frame
  }
  const pose = ({ index }, ms = 1000) => ({
    x: (index % columns) * w,
    y: Math.floor(index / columns) * h,
    ms,
    pivot,
  })
  for (let i = 0; i < count; i++) {
    const frame = append(draw(state(i)))
    clips.push({ id: 'state_' + i, loop: false, state: state(i), frames: [pose(frame)] })
  }
  controls.forEach(({ id: key }, k) => {
    const bit = 1 << k
    for (let i = 0; i < count; i++) {
      if (i & bit) continue
      const start = frames[i],
        end = frames[i | bit]
      checks.push(audit(parts, start, end, key))
      if (hinge?.control !== key) continue
      const sequence = [start]
      for (const angle of hinge.angles.slice(1, -1)) {
        const step = append(draw(state(i), angle))
        audit(parts, start, step, key)
        sequence.push(step)
      }
      sequence.push(end)
      const name = 'swing_' + i
      transitions.push({ from: i, to: i | bit, control: key, clip: name })
      clips.push({
        id: name,
        loop: false,
        frames: sequence.map((f, j) => ({ ...pose(f, hinge.ms), angle: hinge.angles[j] })),
      })
    }
  })
  if (cutaway) {
    const f = append(
      frames[0].layers.map((l, i) => (cutaway.includes(parts[i].id) ? l : Buffer.alloc(l.length))),
    )
    clips.push({ id: 'inside', loop: false, frames: [pose(f)] })
  }
  const layers = parts.map(({ id, title, control }, i) => ({
    id,
    title,
    control,
    png: atlas(
      a.size,
      columns,
      frames.map((f) => f.layers[i]),
    ),
  }))
  return {
    id,
    title: modes[id],
    clips,
    checks,
    transitions,
    layers,
    png: atlas(
      a.size,
      columns,
      frames.map((f) => f.pixels),
    ),
  }
}

export function assemble(snap, a) {
  const { assembly: s } = a
  check(
    valid(a.id) &&
      ['objects', 'buildings'].includes(a.kind) &&
      !a.rig &&
      !a.generation &&
      !a.variants,
    'Invalid assembly record',
  )
  check(
    point(s.pivot, a.size) &&
      point(s.gridOrigin ?? s.pivot, a.size) &&
      ['layers', 'volume', 'both'].includes(s.mode),
    'Invalid mode or pivot',
  )
  check(a.size[0] * a.size[1] <= 16000000, 'Frame too large')
  labels(s.controls, 5)
  check(
    s.controls.every((c) => text(c.on) && text(c.off)) &&
      Number.isInteger(s.initial) &&
      s.initial >= 0 &&
      s.initial < 2 ** s.controls.length,
    'Invalid states',
  )
  // Bound memory before sampling even the first layer.
  if (s.mode !== 'volume') {
    validateParts(s.layers, s.controls)
    check(
      a.size[0] * a.size[1] * (s.layers.length + 1) * 2 ** s.controls.length <= 32000000,
      'Assembly too large',
    )
  }
  const variants = []
  if (s.mode !== 'volume') variants.push(buildVariant(a, 'layers', layered(snap, a)))
  if (s.mode !== 'layers') variants.push(buildVariant(a, 'volume', volumetric(snap, a)))
  return {
    id: a.id,
    title: a.title,
    size: a.size,
    kind: a.kind,
    assembly: {
      mode: s.mode,
      pivot: s.pivot,
      gridOrigin: s.gridOrigin,
      initial: s.initial,
      controls: s.controls,
    },
    variants,
  }
}

export function* assemblyFiles(a) {
  for (const v of a.variants) {
    const dir = 'reviews/' + a.kind + '/' + a.id + '/' + v.id + '/'
    yield { file: dir + 'sheet.png', bytes: Buffer.from(v.png, 'base64') }
    const layers = v.layers.map(({ id, title, control }) => ({
      id,
      title,
      control,
      file: 'layers/' + id + '.png',
    }))
    for (const [i, l] of layers.entries())
      yield { file: dir + l.file, bytes: Buffer.from(v.layers[i].png, 'base64') }
    yield {
      file: dir + 'sheet.json',
      bytes: json({
        version: 1,
        id: a.id,
        mode: v.id,
        size: a.size,
        pivot: a.assembly.pivot,
        image: 'sheet.png',
        initial: a.assembly.initial,
        controls: a.assembly.controls,
        layers,
        clips: v.clips,
        transitions: v.transitions,
        checks: v.checks,
      }),
    }
  }
}
