import fs from 'node:fs'
import path from 'node:path'
import { deflateSync } from 'node:zlib'
import { characterStudies, resolveStudies } from './character-studies.mjs'
import { check, json } from './io.mjs'
import { actions, directions, projection } from './motion.mjs'
import { encodeRGBA } from './png.mjs'
import { usesArticulatedRig } from './models/animal.mjs'
import { designCharacter } from './models/brief.mjs'
import { cell, pivot, paintPose, layers } from './models/actor.mjs'
import { animationDocument } from './animation-aseprite.mjs'
import { maxContactDrift } from './characters.mjs'

const actionTitles = {
  idle: 'Idle',
  walk: 'Walk',
  run: 'Run',
  jump: 'Jump',
  wave: 'Wave',
  bow: 'Bow',
}
const extra = {
  jump: { count: 16, ms: 55, stride: 0 },
  wave: { count: 16, ms: 75, stride: 0 },
  bow: { count: 16, ms: 75, stride: 0 },
}
const size = [cell, cell]
export function castDesign(brief) {
  check(
    brief && Object.keys(brief).every((k) => ['prompt', 'design'].includes(k)),
    'Expected a character prompt and optional design',
  )
  return designCharacter(brief.prompt, brief.design)
}

// Scene atlases deliberately use the native gait × compass layout. The
// standalone sheet appends gestures without changing movement frame addresses.
function draw(spec, full) {
  const custom = Object.fromEntries(
    spec.motions.map(({ id, ms, loop }) => [id, { ms, loop, count: 16, stride: 0 }]),
  )
  const sequences = full ? { ...actions, ...extra, ...custom } : actions
  const width = cell * 16,
    height = cell * directions.length * Object.keys(sequences).length
  const pixels = Buffer.alloc(width * height * 4),
    mask = full ? Buffer.alloc(pixels.length) : null
  const clips = [],
    timeline = { w: cell, h: cell, frames: [], owners: [], parts: layers, tags: [], stops: [0] }
  for (const [action, { count, ms, stride }] of Object.entries(sequences)) {
    for (const [octant, direction] of directions.entries()) {
      const frames = [],
        id = action + '-' + direction,
        y = clips.length * cell
      const first = timeline.frames.length,
        loop = sequences[action].loop ?? Object.hasOwn(actions, action)
      for (let i = 0; i < count; i++) {
        const x = i * cell,
          phase = i / count
        let pose
        try {
          pose = paintPose(spec, direction, action, !loop && custom[action] ? i / (count - 1) : phase, stride)
        } catch (e) {
          throw Error(id + ' frame ' + i + ' · ' + e.message)
        }
        const { points, contacts } = pose
        let coverage = 0
        for (let j = 0; j < cell; j++) {
          const off = ((y + j) * width + x) * 4
          pose.pixels.copy(pixels, off, j * cell * 4, (j + 1) * cell * 4)
          for (let k = 0; k < cell; k++) {
            const n = j * cell + k
            if (!pose.pixels[n * 4 + 3]) continue
            coverage++
            if (mask) {
              mask[off + k * 4] = pose.owners[n] + 1
              mask[off + k * 4 + 3] = 255
            }
          }
        }
        check(coverage > 36, 'Empty pose · ' + id)
        const root = [
          Math.cos((octant * Math.PI) / 4) * phase * stride,
          Math.sin((octant * Math.PI) / 4) * projection * phase * stride,
        ]
        const depth = Object.fromEntries(Object.entries(points).map(([k, p]) => [k, p[1] - pivot[1]]))
        const events = contacts
          .filter((key) => !frames.at(-1)?.contacts.includes(key))
          .map((key) => key + ' down')
        if (action === 'jump' && i === 3) events.push('takeoff')
        if (action === 'jump' && i === 13) events.push('land')
        frames.push({ x, y, ms, pivot, points, contacts, root, depth, events })
        if (full) {
          timeline.frames.push(pose.pixels)
          timeline.owners.push(pose.owners)
          timeline.stops.push(timeline.stops.at(-1) + ms)
        }
      }
      if (full) timeline.tags.push({ key: id, first, last: timeline.frames.length - 1, loop })
      const drift = spec.form === 'biped' ? maxContactDrift(frames) : 0
      check(drift <= 1.42, 'Planted foot drift · ' + id)
      clips.push({ id, action, direction, stride, loop, frames, maxContactDriftPx: drift })
    }
  }
  const png = encodeRGBA({ width, height, pixels }).toString('base64')
  const sheet = { id: 'original', title: 'Original', size, pivot, directions, clips, png }
  if (full) {
    sheet.mask = encodeRGBA({ width, height, pixels: mask }).toString('base64')
    sheet.remove = []
    sheet.warnings = []
    Object.defineProperty(sheet, 'timeline', { value: timeline })
  }
  return sheet
}
export function sceneActor(design) {
  return draw(design, false)
}
export function castAsset(doc) {
  const spec = castDesign(doc.cast)
  check(String(doc.size) === String(size), 'Unexpected cast cell')
  const rig = {
    engine: 'pixel-studio',
    actions: [
      ...Object.entries(actionTitles).map(([id, title]) => ({ id, title })),
      ...spec.motions.map(({ id }) => ({ id, title: id })),
    ],
    layers: layers.map((title) => ({ id: title.toLowerCase(), title })),
    chains: usesArticulatedRig(spec)
      ? [
          ['nose', 'head', 'chest', 'hips'],
          ...['L', 'R'].flatMap((k) => [
            ['head', 'ear' + k, 'earTip' + k],
            ['chest', 'shoulder' + k, 'elbow' + k, 'wrist' + k, 'paw' + k],
            ['hips', 'hip' + k, 'knee' + k, 'heel' + k, 'foot' + k, 'tip' + k],
          ]),
          ['hips', ...Array.from({ length: 7 }, (_, i) => 'tail' + i)],
        ]
      : [
          ['head', 'chest', 'hips', 'wheel'],
          ['left', 'chest', 'right'],
          ['footL', 'hips', 'footR'],
        ],
  }
  return { ...doc, rig, variants: [draw(spec, true)] }
}

// A native-size contact sheet makes the same action comparable across views.
// Read the actual export frames, including a contact, flight and gesture peak.
function reviewPoses(sheet) {
  const rows = { idle: 0, walk: 4, run: 7, jump: 8, wave: 6, bow: 8 }
  const actions = Object.keys(rows)
  const width = cell * directions.length,
    height = cell * actions.length
  const pixels = Buffer.alloc(width * height * 4)
  let first = 0
  for (const clip of sheet.clips) {
    const row = actions.indexOf(clip.action)
    if (row >= 0) {
      const col = directions.indexOf(clip.direction)
      const frame = sheet.timeline.frames[first + rows[clip.action]]
      for (let y = 0; y < cell; y++) {
        const start = ((row * cell + y) * width + col * cell) * 4
        for (let x = 0; x < cell; x++) {
          const src = (y * cell + x) * 4
          pixels.writeUInt32BE(
            frame[src + 3] ? frame.readUInt32BE(src) : row % 2 ? 0xa4b4c8ff : 0x424e6bff,
            start + x * 4,
          )
        }
      }
    }
    first += clip.frames.length
  }
  return encodeRGBA({ width, height, pixels })
}

export function* castFiles(asset) {
  const [sheet] = asset.variants
  const base = 'reviews/characters/' + asset.id + '/'
  yield { file: base + 'poses.png', bytes: reviewPoses(sheet) }
  const writer = animationDocument(sheet.timeline)
  let result = writer.next()
  while (!result.done) result = writer.next(deflateSync(result.value, { level: 3 }))
  yield { file: base + 'animation.aseprite', bytes: result.value }
  yield { file: base + 'sheet.png', bytes: Buffer.from(sheet.png, 'base64') }
  yield {
    file: base + 'sheet.json',
    bytes: Buffer.from(
      json({
        version: 1,
        image: 'sheet.png',
        size,
        clips: sheet.clips,
        design: castDesign(asset.cast),
        prompt: asset.cast.prompt,
      }),
    ),
  }
}

// Publish the source only after the entire model has passed a pose check.
export function createCast(root, id, prompt, file) {
  check(/^[a-z][a-z0-9_-]{0,62}$/.test(id), 'Invalid character ID')
  const { design, studies } = file ? resolveStudies(JSON.parse(fs.readFileSync(file, 'utf8')), prompt) : {}
  const cast = { prompt, ...(file ? { design } : {}) }
  const spec = castDesign(cast)
  const plan = characterStudies(prompt, design)
  const doc = { id, kind: 'characters', size, title: id, cast }
  draw(spec, true)
  const resource = 'assets/characters/' + id + '.json'
  fs.mkdirSync(root)
  fs.mkdirSync(path.join(root, 'art-direction'))
  fs.writeFileSync(
    path.join(root, 'art-direction', id + '.references.json'),
    json({ ...plan, studied: studies ?? [] }),
    { flag: 'wx' },
  )
  fs.mkdirSync(path.join(root, 'assets/characters'), { recursive: true })
  fs.writeFileSync(path.join(root, resource), json(doc), { flag: 'wx' })
  fs.writeFileSync(path.join(root, 'studio.json'), json({ version: 5, title: id, resources: [resource] }), {
    flag: 'wx',
  })
}
