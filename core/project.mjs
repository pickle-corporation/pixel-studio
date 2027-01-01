import * as fs from 'node:fs'
import path from 'node:path'
import { check, hash, json, local, replace, snapshot } from './io.mjs'
import { makeEffect, backdrop } from './effects.mjs'
import { makeField } from './field.mjs'
import { makePanorama } from './panorama.mjs'
import { makeVolume } from './volumes.mjs'
import { makeScene } from './maps.mjs'
import { makeKit } from './terrain.mjs'
import { assemble } from './assemblies.mjs'
import { castAsset } from './cast.mjs'
import { bake, loadCharacter } from './characters.mjs'
import { readStyle } from './direction.mjs'
import { prepare, inspectSprite } from './sprites.mjs'
import { decodeRGBA, inspectPNG } from './png.mjs'

const kinds = ['characters', 'objects', 'buildings', 'tilesets', 'effects', 'scenes']
const point = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
const text = (s) => typeof s === 'string' && s.trim().length > 0
const id = (s) => typeof s === 'string' && /^[a-z][a-z0-9_-]*$/.test(s)
const positive = (v) => Number.isSafeInteger(v) && v > 0

function unique(list, field, label) {
  check(Array.isArray(list) && list.length > 0, label + ' · empty list')
  const ids = list.map((x) => x?.[field])
  check(
    ids.every(id) && new Set(ids).size === ids.length,
    label + ' · invalid or duplicate ID',
  )
}

export function init(root, title = path.basename(path.resolve(root))) {
  check(text(title), 'Missing project name')
  fs.mkdirSync(root)
  for (const dir of [
    'art-direction',
    'references',
    'sources/images',
    'sources/layers',
    'sources/rigs',
    'sources/volumes',
    'sources/planes',
    'sources/materials',
    'overrides',
    'reviews',
    'scenes',
    ...kinds.slice(0, -1).map((k) => 'assets/' + k),
    'exports/aseprite',
    'exports/godot',
    'exports/unity',
    'exports/png',
  ]) {
    fs.mkdirSync(path.join(root, dir), { recursive: true })
  }
  fs.writeFileSync(path.join(root, 'studio.json'), json({ version: 5, title, resources: [] }), {
    flag: 'wx',
  })
}

function manifest(snap) {
  const doc = snap.parse('studio.json')
  check(doc?.version === 5, 'Pixel Studio V5 format required')
  check(text(doc.title) && Array.isArray(doc.resources), 'Incomplete project')
  return doc
}

// Import a still as a new resource. Publish the project manifest last.
export function add(root, key, file, title = key) {
  const snap = snapshot(root)
  const project = manifest(snap)
  check(id(key) && text(title), 'Invalid ID or name')
  const source = 'sources/images/' + key + '.png'
  const asset = 'assets/objects/' + key + '.json'
  const bytes = fs.readFileSync(file)
  const size = inspectPNG(bytes, file)
  const doc = {
    id: key,
    title,
    kind: 'objects',
    size,
    variants: [{ id: 'original', title: 'Original', source }],
  }
  for (const name of project.resources)
    check(snap.parse(name).id !== key, 'ID already exists')
  const created = []
  try {
    for (const [name, data] of [
      [source, bytes],
      [asset, json(doc)],
    ]) {
      const dest = local(root, name)
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.writeFileSync(dest, data, { flag: 'wx' })
      created.push(dest)
    }
    project.resources.push(asset)
    replace(local(root, 'studio.json'), json(project))
  } catch (error) {
    for (const name of created) fs.unlinkSync(name)
    throw error
  }
}

export function addVariant(root, assetId, key, file, title = key) {
  check(id(assetId) && id(key) && text(title), 'Invalid ID or name')
  const { project } = loadProject(root)
  const snap = snapshot(root)
  const index = project.assets.findIndex((a) => a.id === assetId)
  check(index >= 0, 'Unknown asset · ' + assetId)
  const resource = manifest(snap).resources[index]
  const doc = snap.parse(resource)
  check(!doc.terrain && !doc.layout, 'Configure versions in the tileset')
  check(!doc.panorama, 'Configure layers in the scene')
  check(!doc.volume, 'Configure the renderer in the volume record')
  check(!doc.effect, 'Configure renderers in the effect record')
  check(!doc.assembly, 'Configure controls in the assembly record')
  check(!doc.cast, 'Edit the cast design instead')
  check(!doc.rig, 'Configure equipment in the character record')
  check(!doc.generation, 'Create a new record for each generation')
  check(
    doc.variants.every((v) => !v.clips),
    'Atlases require an explicit timeline',
  )
  check(!doc.variants.some((v) => v.id === key), 'Version already exists')
  const source = 'sources/images/' + assetId + '-' + key + '.png'
  const bytes = fs.readFileSync(file)
  check(String(inspectPNG(bytes, file)) === String(doc.size), 'Incompatible dimensions')
  doc.variants.push({ id: key, title, source })
  const dest = local(root, source)
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.writeFileSync(dest, bytes, { flag: 'wx' })
  try {
    replace(local(root, resource), json(doc))
  } catch (error) {
    fs.unlinkSync(dest)
    throw error
  }
}

export function setMode(root, key, mode) {
  check(id(key), 'Invalid ID')
  const snap = snapshot(root)
  const files = manifest(snap).resources.filter((file) =>
    ['assets/buildings/' + key + '.json', 'assets/objects/' + key + '.json'].includes(file),
  )
  check(files.length === 1, 'Unknown or ambiguous assembly · ' + key)
  const asset = snap.parse(files[0])
  check(
    asset.id === key &&
      asset.assembly &&
      point(asset.size) &&
      asset.size.every(positive) &&
      files[0] === 'assets/' + asset.kind + '/' + key + '.json',
    'Invalid assembly record',
  )
  asset.assembly.mode = mode
  // Check only the sources of the requested mode before publishing the new setting.
  assemble(snap, asset)
  replace(local(root, files[0]), json(asset))
}

export function character(root, id) {
  return bake(root, id, clipsFor)
}

function clipsFor(v, size, dims) {
  const [w, h] = size
  const [width, height] = dims
  if (v.clips === undefined) {
    check(w === width && h === height, 'Incompatible image dimensions')
    return [{ id: 'still', loop: false, frames: [{ x: 0, y: 0, ms: 1000 }] }]
  }
  unique(v.clips, 'id', 'Clips')
  for (const clip of v.clips) {
    check(
      typeof clip.loop === 'boolean' && Array.isArray(clip.frames) && clip.frames.length,
      'Incomplete clip',
    )
    for (const f of clip.frames) {
      const inside = (p) => point(p) && p[0] >= 0 && p[0] <= w && p[1] >= 0 && p[1] <= h
      check(
        Number.isInteger(f.x) &&
          Number.isInteger(f.y) &&
          f.x >= 0 &&
          f.y >= 0 &&
          f.x + w <= width &&
          f.y + h <= height &&
          positive(f.ms),
        'Invalid frame or duration · ' + clip.id,
      )
      if (f.pivot !== undefined) check(inside(f.pivot), 'Pivot out of bounds')
      if (f.root !== undefined) check(point(f.root), 'Invalid movement')
      const points = f.points === undefined ? {} : f.points
      check(
        points &&
          typeof points === 'object' &&
          !Array.isArray(points) &&
          Object.values(points).every(inside),
        'Anchor out of bounds',
      )
      check(
        Array.isArray(f.contacts ?? []) &&
          (f.contacts ?? []).every((k) => typeof k === 'string' && Object.hasOwn(points, k)),
        'Contact without an anchor',
      )
    }
  }
  return v.clips
}

export function loadProject(root) {
  const snap = snapshot(root)
  const doc = manifest(snap)
  const { title, resources } = doc
  const style = readStyle(snap, doc)
  const kits = new Map()
  const assets = resources.map((file) => {
    check(
      typeof file === 'string' && /^(assets|scenes)\/.+\.json$/.test(file),
      'Invalid reference · ' + file,
    )
    const a = snap.parse(file)
    check(
      kinds.includes(a.kind) && text(a.title) && point(a.size) && a.size.every(positive),
      file + ' · invalid description',
    )
    if(a.field!==undefined){
      check(resources.length===1 && id(a.id) && file==='scenes/'+a.id+'.json','A field needs its own scene project')
      return makeField(snap,a)
    }
    if (a.panorama !== undefined) {
      check(id(a.id) && file === 'scenes/' + a.id + '.json', 'Invalid panorama path')
      return makePanorama(snap, a)
    }
    if (a.volume !== undefined) {
      check(file === 'assets/objects/' + a.id + '.json', 'Invalid volume path')
      return makeVolume(snap, a)
    }
    if (a.effect !== undefined) {
      check(id(a.id) && file === 'assets/effects/' + a.id + '.json', 'Invalid effect path')
      return makeEffect(a)
    }
    if (a.terrain) {
      check(file === 'assets/tilesets/' + a.id + '.json' && !a.layout, 'Invalid tileset path')
      const kit = makeKit(snap, a)
      kits.set(a.id, kit)
      return kit.asset
    }
    if (a.layout) {
      check(file === 'scenes/' + a.id + '.json', 'Invalid scene path')
      return a
    }
    if (a.assembly) {
      check(file === 'assets/' + a.kind + '/' + a.id + '.json', 'Invalid assembly path')
      return assemble(snap, a)
    }
    if (a.cast !== undefined) {
      check(id(a.id) && a.kind === 'characters' && file === 'assets/characters/' + a.id + '.json', 'Invalid character path')
      return castAsset(a)
    }
    if (a.rig) {
      check(file === 'assets/characters/' + a.id + '.json', 'Invalid character path')
      return loadCharacter(snap, a, clipsFor)
    }
    unique(a.variants, 'id', file)
    const art = a.generation ? prepare(snap, style, a) : null
    let timing
    const variants = a.variants.map((v) => {
      check(text(v.title) && /^sources\/.+\.png$/.test(v.source), file + ' · PNG source required')
      let bytes = art ? art.variants[v.id] : snap.read(v.source)
      const base = hash(bytes)
      const dims = inspectPNG(bytes, v.source)
      if (v.override !== undefined) {
        check(
          /^overrides\/.+\.png$/.test(v.override?.file) && v.override.base === hash(bytes),
          'Conflicting edit · ' + v.source,
        )
        bytes = snap.read(v.override.file)
        check(
          String(inspectPNG(bytes, v.override.file)) === String(dims),
          'Incompatible edit dimensions',
        )
      }
      const clips = clipsFor(v, a.size, dims)
      const signature = JSON.stringify(clips.map((c) => [c.id, c.loop, c.frames.map((f) => f.ms)]))
      check(!timing || timing === signature, file + ' · incompatible timelines')
      timing = signature
      return {
        id: v.id,
        title: v.title,
        source: v.source,
        override: v.override,
        clips,
        ...(art ? { base, metrics: inspectSprite(decodeRGBA(bytes, a.id), style) } : {}),
        png: bytes.toString('base64'),
      }
    })
    return {
      id: a.id,
      title: a.title,
      kind: a.kind,
      size: a.size,
      variants,
      provenance: art?.provenance,
    }
  })
  if (assets.length) unique(assets, 'id', 'Assets')
  for (const [i, a] of assets.entries())
    if (a.layout) assets[i] = makeScene(a, kits.get(a.layout.tileset))
  const effectBackdrop =
    doc.effectBackdrop === undefined ? undefined : backdrop(snap, doc.effectBackdrop)
  return {
    project: { title, assets, style, anchor: doc.anchor, effectBackdrop },
    inputs: snap.hashes(),
  }
}
