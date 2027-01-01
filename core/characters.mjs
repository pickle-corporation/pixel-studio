import * as fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { check, hash, json, local, replace, snapshot } from './io.mjs'
import { decodeRGBA, encodeRGBA } from './png.mjs'

const directions = ['s', 'se', 'e', 'ne', 'n', 'nw', 'w', 'sw']
const valid = (s) => typeof s === 'string' && /^[a-z][a-z0-9_-]*$/.test(s)
const packPath = (id) => 'sources/characters/' + id + '.json'

function sources(snap, a) {
  const { rig: r, size } = a
  check(
    valid(a.id) &&
      a.kind === 'characters' &&
      r?.engine === 'spritekiln' &&
      !a.variants &&
      !a.generation,
    'Invalid character record',
  )
  check(
    size.length === 2 &&
      size[0] === size[1] &&
      Number.isInteger(size[0]) &&
      size[0] > 0 &&
      size[0] <= 512 &&
      Number.isInteger(r.columns) &&
      r.columns > 0 &&
      r.columns <= 256,
    'Invalid grid',
  )
  for (const list of [r.actions, r.outfits, r.layers]) {
    check(
      Array.isArray(list) &&
        list.length &&
        list.every((v) => valid(v.id) && typeof v.title === 'string' && v.title.trim()) &&
        new Set(list.map((v) => v.id)).size === list.length,
      'Invalid rig IDs or titles',
    )
  }
  const parts = r.layers.flatMap((l) => l.parts)
  check(
    r.layers.length <= 255 &&
      r.layers.some((l) => l.id === 'outline') &&
      r.layers.every((l) => Array.isArray(l.parts)) &&
      new Set(parts).size === parts.length,
    'Invalid layer assignments',
  )
  check(
    r.outfits.every(
      (v) =>
        !['model', 'colors'].includes(v.id) &&
        !v.id.endsWith('-parts') &&
        Array.isArray(v.remove) &&
        v.remove.every((key) => r.layers.some((l) => l.id === key && l.socket)),
    ),
    'Invalid equipment',
  )
  check(
    r.actions.every(
      (action) => typeof action.loop === 'boolean' && Number.isFinite(action.stride ?? 0),
    ),
    'Invalid action',
  )
  check(
    Array.isArray(r.chains) &&
      r.chains.every((c) => Array.isArray(c) && c.every((p) => typeof p === 'string')),
    'Invalid chains',
  )
  function yaml(file) {
    check(
      typeof file === 'string' && /^sources\/rigs\/.+\.ya?ml$/.test(file),
      'Invalid rig source',
    )
    return snap.read(file)
  }
  return { 'character.json': json(a), 'model.yaml': yaml(r.model), 'colors.yaml': yaml(r.palette) }
}
const digest = (files) => hash(json(Object.values(files).map(hash)))
function unpack(pack, id) {
  check(
    pack.version === 1 && pack.id === id && hash(JSON.stringify(pack.data)) === pack.sha256,
    'Render changed or unknown · ' + id,
  )
  return pack.data
}
// Measure each continuous contact from its first projected position within the clip.
export function maxContactDrift(frames) {
  let maximum = 0,
    anchored = new Map()
  for (const f of frames) {
    const next = new Map()
    for (const key of f.contacts) {
      const [x, y] = f.points[key].map((p, i) => p + f.root[i])
      const start = anchored.get(key) ?? [x, y]
      maximum = Math.max(maximum, Math.hypot(x - start[0], y - start[1]))
      next.set(key, start)
    }
    anchored = next
  }
  return Number(maximum.toFixed(5))
}

function validate(a, data, clipsFor) {
  const { rig: r, size } = a
  const { motion: m, sheets } = data
  check(
    m.engine === r.engine && m.version === '0.4.0' && m.backend === 'numpy',
    'Unknown renderer',
  )
  const ids = new Map(m.clips.map((c) => [c.id, c]))
  check(m.clips.length === r.actions.length * 8, 'Invalid clip count')
  for (const action of r.actions)
    for (const d of directions) {
      const c = ids.get(action.id + '_' + d)
      check(
        c && c.action === action.id && c.direction === d && c.loop === action.loop,
        'Missing or inconsistent direction · ' + d,
      )
      for (const steps of Object.values(action.contacts ?? {}))
        check(
          steps.every((i) => Number.isInteger(i) && i >= 0 && i < c.frames.length),
          'Contact outside animation',
        )
    }
  const frames = m.clips.flatMap((c) => c.frames)
  const [w, h] = size,
    width = w * r.columns,
    height = h * Math.ceil(frames.length / r.columns)
  clipsFor(m, size, [width, height])
  frames.forEach((f, i) => {
    check(
      f.x === (i % r.columns) * w &&
        f.y === Math.floor(i / r.columns) * h &&
        Array.isArray(f.contacts) &&
        f.pivot &&
        f.root &&
        Array.isArray(f.events) &&
        f.events.every((e) => typeof e === 'string') &&
        Object.keys(f.points).every((k) => Number.isFinite(f.depth[k])),
      'Incomplete pose · ' + i,
    )
  })
  const measured = m.clips.map((c) => ({ ...c, maxContactDriftPx: maxContactDrift(c.frames) }))
  const variants = r.outfits.map(({ id, title, remove }) => {
    const { color: png, parts: mask } = sheets[id]
    const image = decodeRGBA(Buffer.from(png, 'base64'), id)
    const map = decodeRGBA(Buffer.from(mask, 'base64'), id)
    check(
      [image, map].every((im) => im.width === width && im.height === height),
      'Grid mismatch',
    )
    const hidden = r.layers.filter((l) => remove.includes(l.id))
    const allowed = r.layers.map((l) => !hidden.includes(l))
    for (let i = 0; i < image.pixels.length; i += 4) {
      const alpha = image.pixels[i + 3],
        layer = map.pixels[i]
      check(
        alpha === map.pixels[i + 3] && (alpha ? allowed[layer - 1] : layer === 0),
        'Layer mask mismatch',
      )
    }
    const clips = structuredClone(measured)
    for (const c of clips)
      for (const f of c.frames)
        for (const l of hidden) {
          delete f.points[l.socket]
          delete f.depth[l.socket]
        }
    const warnings = m.warnings[id]
    check(
      Array.isArray(warnings) && warnings.every((v) => typeof v === 'string'),
      'Invalid render report',
    )
    return { id, title, source: packPath(a.id), clips, png, mask, warnings, remove }
  })
  return { ...a, variants }
}

export function loadCharacter(snap, a, clipsFor) {
  const inputs = digest(sources(snap, a))
  const data = unpack(snap.parse(packPath(a.id)), a.id)
  check(inputs === data.inputs, 'Rig or palette changed · rerun character for ' + a.id)
  return validate(a, data, clipsFor)
}

export function bake(root, id, clipsFor) {
  const snap = snapshot(root),
    doc = snap.parse('studio.json'),
    file = 'assets/characters/' + id + '.json'
  check(valid(id) && doc.version === 5 && doc.resources.includes(file), 'Unregistered character')
  const a = snap.parse(file)
  check(a.id === id, 'ID mismatch')
  const files = sources(snap, a)
  const dest = local(root, packPath(id))
  const previous = fs.existsSync(dest) ? snap.read(packPath(id)) : null
  if (previous) unpack(JSON.parse(previous), id)
  const tmp = fs.mkdtempSync(path.join(path.resolve(root), '.kiln-'))
  try {
    for (const [name, bytes] of Object.entries(files)) fs.writeFileSync(path.join(tmp, name), bytes)
    const script = fileURLToPath(new URL('../adapters/spritekiln/render.py', import.meta.url))
    const result = spawnSync(process.env.PIXEL_PYTHON || 'python3', ['-B', script], {
      cwd: tmp,
      stdio: 'inherit',
      env: { ...process.env, SPRITEKILN_BACKEND: 'numpy' },
    })
    if (result.error) throw result.error
    check(result.status === 0, 'Character render failed · see docs/characters.md')
    const read = (name) => fs.readFileSync(path.join(tmp, name))
    const sheets = Object.fromEntries(
      a.rig.outfits.map(({ id }) => [
        id,
        {
          color: read(id + '.png').toString('base64'),
          parts: read(id + '-parts.png').toString('base64'),
        },
      ]),
    )
    const data = { inputs: digest(files), motion: JSON.parse(read('motion.json')), sheets }
    validate(a, data, clipsFor)
    const fresh = snapshot(root)
    check(
      digest(sources(fresh, fresh.parse(file))) === data.inputs,
      'Sources changed while rendering',
    )
    check(
      previous ? previous.equals(fresh.read(packPath(id))) : !fs.existsSync(dest),
      'Concurrent render',
    )
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    replace(
      dest,
      JSON.stringify({ version: 1, id, sha256: hash(JSON.stringify(data)), data }) + '\n',
    )
    return packPath(id)
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

export function* characterFiles(a) {
  for (const v of a.variants) {
    const dir = 'reviews/characters/' + a.id + '/' + v.id + '/'
    const bytes = Buffer.from(v.png, 'base64')
    const { width, height, pixels } = decodeRGBA(bytes, v.id)
    const mask = decodeRGBA(Buffer.from(v.mask, 'base64'), v.id).pixels
    const layers = []
    for (const [index, l] of a.rig.layers.entries()) {
      if (v.remove.includes(l.id)) continue
      const output = Buffer.alloc(pixels.length)
      for (let i = 0; i < output.length; i += 4)
        if (mask[i] === index + 1) output.writeUInt32BE(pixels.readUInt32BE(i), i)
      const file = l.id + '.png'
      layers.push({ id: l.id, title: l.title, file })
      yield { file: dir + 'layers/' + file, bytes: encodeRGBA({ width, height, pixels: output }) }
    }
    yield { file: dir + 'sheet.png', bytes }
    yield {
      file: dir + 'sheet.json',
      bytes: json({
        version: 1,
        character: a.id,
        outfit: v.id,
        size: a.size,
        image: 'sheet.png',
        layers: layers.map((l) => ({ ...l, file: 'layers/' + l.file })),
        clips: v.clips,
        warnings: v.warnings,
      }),
    }
  }
}
