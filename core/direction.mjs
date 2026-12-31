import fs from 'node:fs'
import path from 'node:path'
import { check, hash, json, local, replace, snapshot } from './io.mjs'
import { decodeRGBA, inspectPNG } from './png.mjs'

const styleFile = 'art-direction/style.json'
const text = (v) => typeof v === 'string' && v.trim().length
const validKey = (id) => typeof id === 'string' && /^[a-z][a-z0-9_-]*$/.test(id)
const briefFile = (id) => 'art-direction/briefs/' + id + '.json'
export function validateStyle(style) {
  for (const key of ['name', 'camera', 'silhouette', 'lighting', 'language'])
    check(text(style?.[key]), 'Incomplete art direction · ' + key)
  check(
    Array.isArray(style.format) &&
      style.format.length === 2 &&
      style.format.every((v) => Number.isInteger(v) && v >= 8 && v <= 512),
    'Expected a size from 8 to 512 px',
  )
  check(
    Number.isInteger(style.padding) &&
      style.padding >= 1 &&
      2 * style.padding < Math.min(...style.format) - 2,
    'Invalid padding',
  )
  const p = style.palette
  check(
    Array.isArray(p) &&
      p.length >= 2 &&
      p.length <= 256 &&
      p.every((v) => typeof v === 'string' && /^#[a-f0-9]{6}$/i.test(v)) &&
      new Set(p.map((v) => v.toLowerCase())).size === p.length,
    'Invalid or duplicate palette colors',
  )
  if (style.reference !== undefined)
    check(
      typeof style.reference === 'string' && /^references\/.+\.png$/.test(style.reference),
      'Expected a reference under references/',
    )
}
function reference(snap, file) {
  if (!file) return null
  const bytes = snap.read(file)
  inspectPNG(bytes, file)
  return { file, sha256: hash(bytes) }
}
export function readStyle(snap, doc) {
  if (doc.artDirection === undefined) {
    check(doc.anchor === undefined, 'Reference without art direction')
    return null
  }
  check(doc.artDirection === styleFile, 'Invalid art direction file')
  const style = snap.parse(styleFile)
  validateStyle(style)
  reference(snap, style.reference)
  if (doc.anchor !== undefined) {
    const key = doc.anchor?.id
    check(validKey(key), 'Invalid anchor')
    const ref = reference(snap, 'sources/imagegen/' + key + '.png')
    check(doc.anchor.sha256 === ref.sha256, 'Anchor changed · ' + key)
  }
  return style
}
function project(snap) {
  const doc = snap.parse('studio.json')
  check(doc.version === 5 && Array.isArray(doc.resources), 'V5 project required')
  return doc
}
export function setStyle(root, file) {
  const snap = snapshot(root),
    doc = project(snap)
  check(doc.artDirection === undefined, 'Style already installed')
  const style = JSON.parse(fs.readFileSync(file, 'utf8'))
  validateStyle(style)
  reference(snap, style.reference)
  const dest = local(root, styleFile)
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.writeFileSync(dest, json(style), { flag: 'wx' })
  try {
    replace(local(root, 'studio.json'), json({ ...doc, artDirection: styleFile }))
  } catch (e) {
    fs.unlinkSync(dest)
    throw e
  }
}
function compile(snap, style, id, title, subject, guide) {
  check(style, 'Missing art direction')
  check(validKey(id) && text(subject) && text(title), 'Invalid ID, title or subject')
  check(guide === undefined || (validKey(guide) && guide !== id), 'Invalid guide')
  const ref = reference(snap, guide ? 'sources/imagegen/' + guide + '.png' : style.reference)
  const prompt = [
    'Create a single original polished pixel art game sprite on a truly transparent background.',
    'Subject: ' + subject,
    ref
      ? 'Use the attached image as an art direction reference only. Keep the same pixel scale, materials, lighting and motif. Draw the new subject by itself. Do not copy the shape or add the reference object.'
      : '',
    style.language,
    style.camera,
    style.silhouette,
    style.lighting,
    'Target palette: ' + style.palette.join(' ') + '.',
    'Design for ' +
      style.format.join(' × ') +
      ' pixels with ' +
      style.padding +
      ' pixels clear margin. Center the complete isolated object on a transparent canvas with no clipping. No labels, typography, UI, borders, ground plane, scenery, palette swatches, other objects or checkerboard.',
  ]
    .filter(Boolean)
    .join('\n')
  return {
    version: 1,
    id,
    title,
    subject,
    guide,
    provider: 'codex-imagegen',
    style: hash(json(style)),
    reference: ref,
    transparent_background: true,
    prompt,
  }
}
// Pin a collected original for future requests. Existing briefs retain their guide.
export function anchor(root, id) {
  const snap = snapshot(root),
    doc = project(snap)
  const style = readStyle(snap, doc)
  check(style && validKey(id), 'Missing anchor or style')
  const a = doc.resources.map((name) => snap.parse(name)).find((item) => item.id === id)
  check(a?.generation, 'Expected an original generated PNG')
  const task = readTask(snap, style, id),
    ref = reference(snap, 'sources/imagegen/' + id + '.png')
  check(
    hash(json(task)) === a.generation.brief && ref.sha256 === a.generation.original,
    'Original or brief changed',
  )
  doc.anchor = { id, sha256: ref.sha256 }
  replace(local(root, 'studio.json'), json(doc))
  return doc.anchor
}

export function brief(root, id, title, subject, guide) {
  const snap = snapshot(root),
    doc = project(snap)
  check(validKey(id), 'Invalid ID')
  const file = local(root, briefFile(id))
  const pinned = fs.existsSync(file) ? snap.parse(briefFile(id)).guide : doc.anchor?.id
  const task = compile(snap, readStyle(snap, doc), id, title, subject, guide ?? pinned)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  if (fs.existsSync(file))
    check(
      fs.readFileSync(file, 'utf8') === json(task),
      'Brief already used · choose a new ID',
    )
  else fs.writeFileSync(file, json(task), { flag: 'wx' })
  return task
}
export function readTask(snap, style, id) {
  check(validKey(id), 'Invalid ID')
  const task = snap.parse(briefFile(id))
  const expected = compile(snap, style, id, task.title, task.subject, task.guide)
  check(json(expected) === json(task), 'Outdated or modified brief · ' + id)
  return task
}

export function collect(root, id, file) {
  const snap = snapshot(root),
    doc = project(snap),
    style = readStyle(snap, doc)
  const task = readTask(snap, style, id)
  for (const name of doc.resources) check(snap.parse(name).id !== id, 'ID already exists')
  const source = 'sources/imagegen/' + id + '.png',
    key = 'assets/objects/' + id + '.json'
  const raw = fs.readFileSync(file)
  const { width, height, pixels } = decodeRGBA(raw, file)
  let ink = 0
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i] >= 128) ink++
  check(ink > 0 && ink < width * height, 'Empty silhouette or opaque background')
  const obj = {
    id,
    title: task.title,
    kind: 'objects',
    size: style.format,
    generation: { brief: hash(json(task)), original: hash(raw) },
    variants: [
      { id: 'sample', title: 'Sample', source },
      { id: 'palette', title: 'Shared palette', source },
    ],
  }
  const created = []
  try {
    for (const [name, bytes] of [
      [source, raw],
      [key, json(obj)],
    ]) {
      const dest = local(root, name)
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.writeFileSync(dest, bytes, { flag: 'wx' })
      created.push(dest)
    }
    doc.resources.push(key)
    replace(local(root, 'studio.json'), json(doc))
  } catch (error) {
    for (const dest of created) fs.unlinkSync(dest)
    throw error
  }
  return source
}
