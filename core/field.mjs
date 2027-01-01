import fs from 'node:fs'
import path from 'node:path'
import { check, json, snapshot } from './io.mjs'
import { inspectPNG } from './png.mjs'
import { loadStudies } from './studies.mjs'
import { loadCompositions } from './scenes.mjs'
import { travelAtlas } from './travel.mjs'
import { canStand } from './ground.mjs'
import { traceRoute } from './route.mjs'

const tuple = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite)
export function makeField(snap, a) {
  const {
    field: f,
    size: [w, h],
  } = a
  check(
    a.kind === 'scenes' &&
      w >= 480 &&
      h >= 270 &&
      w <= 4096 &&
      h <= 2048 &&
      /^sources\/images\/.+\.png$/.test(f?.source),
    'Invalid field',
  )
  const bytes = snap.read(f.source)
  const [iw, ih] = inspectPNG(bytes, f.source)
  check(Math.abs(iw / ih - w / h) < 0.01, 'Forest aspect ratio must match the field')
  check(
    Array.isArray(f.bounds) &&
      f.bounds.length >= 2 &&
      f.bounds.every(
        (p, i) =>
          tuple(p, 3) &&
          p[0] >= 0 &&
          p[0] <= w &&
          (!i || p[0] > f.bounds[i - 1][0]) &&
          p[1] >= 80 &&
          p[1] < p[2] &&
          p[2] <= h - 12,
      ),
    'Invalid path limits',
  )
  check(
    Array.isArray(f.rocks) && f.rocks.every((p) => tuple(p, 4) && p[2] > 0 && p[3] > 0),
    'Invalid obstacle',
  )
  check(
    Array.isArray(f.plants) &&
      f.plants.every(
        (p) =>
          tuple(p, 5) &&
          p.every(Number.isInteger) &&
          p[0] >= 0 &&
          p[1] >= 0 &&
          p[2] > 0 &&
          p[3] > 0 &&
          p[0] + p[2] <= w &&
          p[1] + p[3] <= h &&
          p[4] >= p[1] &&
          p[4] <= p[1] + p[3],
      ),
    'Invalid plant',
  )
  if (f.stream !== undefined)
    check(
      tuple(f.stream, 2) &&
        f.stream.every(Number.isInteger) &&
        f.stream[0] >= 0 &&
        f.stream[0] < f.stream[1] &&
        f.stream[1] <= h / 2,
      'Invalid stream band',
    )
  check(tuple(f.light, 3) && f.light[2] > 0, 'Invalid light')
  const { trees = [] } = f
  check(Array.isArray(trees), 'Invalid trees')
  const objects = trees
    .map((tree) => {
      const { source, x, y, width, height, pivot, radius, parallax } = tree ?? {}
      check(
        typeof source === 'string' &&
          /^sources\/objects\/[a-z0-9_-]+\.png$/.test(source) &&
          tuple([x, y, width, height, parallax], 5) &&
          x >= 0 &&
          x <= w &&
          y >= 0 &&
          y <= h &&
          width > 0 &&
          width <= w &&
          height > 0 &&
          height <= 2 * h &&
          tuple(pivot, 2) &&
          pivot.every((v) => v >= 0 && v <= 1) &&
          pivot[1] * height >= 1 &&
          tuple(radius, 2) &&
          radius.every((v) => v > 0) &&
          parallax >= 0 &&
          parallax <= 0.2,
        'Invalid tree placement',
      )
      const png = snap.read(source)
      inspectPNG(png, source)
      check(png[25] === 6, 'Expected RGBA tree artwork')
      return { ...tree, png: png.toString('base64') }
    })
    .sort((a, b) => a.y - b.y)
  const rocks = [...f.rocks, ...objects.map(({ x, y, radius }) => [x, y, ...radius])]
  const field = { ...f, trees: objects, rocks, background: bytes.toString('base64') }
  check(tuple(f.spawn, 2) && canStand(field, ...f.spawn), 'Spawn outside path')
  for (const key of ['backpack', 'footsteps', 'fireflies'])
    check(typeof f[key] === 'boolean', 'Expected a switch for ' + key)
  check(Array.isArray(f.route) && f.route.length >= 2, 'Invalid auto route')
  for (const [i, point] of f.route.entries())
    check(tuple(point, 2) && canStand(field, ...point), `Invalid auto route[${i}]`)
  field.passes = []
  field.flowers = f.plants
    .map(([left, , width, , y]) => ({ x: left + width / 2, y }))
    .filter(({ x, y }) => canStand({ bounds: f.bounds, rocks: [] }, x, y))
  if (objects.length || field.flowers.length) {
    const walk = traceRoute(field, false)
    const run = traceRoute(field, true)
    field.passes = walk.passes.map((tree, i) => ({
      ...tree,
      behind: tree.behind && run.passes[i].behind,
      front: tree.front && run.passes[i].front,
    }))
    for (const flower of field.flowers) {
      flower.blocked = !canStand(field, flower.x, flower.y)
      flower.brushed = walk.brushed.has(flower) && run.brushed.has(flower)
    }
  }
  const { compositions, studies, ...scene } = a
  const entries = [
    ...(studies === undefined ? [] : loadStudies(snap, studies)),
    ...(compositions === undefined ? [] : loadCompositions(snap, compositions)),
  ]
  return {
    ...scene,
    field,
    studies: entries.length ? entries : undefined,
    variants: [travelAtlas(f.backpack)],
  }
}

export function createCompositions(root, recipe) {
  const snap = snapshot(path.dirname(recipe))
  const compositions = snap.parse(path.basename(recipe))
  // Persist the default only for new projects. Rebuilds of old projects stay unchanged.
  for (const scene of Object.values(compositions ?? {})) {
    if (scene && typeof scene === 'object' && !Array.isArray(scene) && scene.atmosphere === undefined)
      scene.atmosphere = 'auto'
  }
  loadCompositions(snap, compositions)
  const images = new Set(Object.values(compositions).flatMap(({ art }) => Object.values(art)))
  check(!images.has('sources/images/clearing.png'), 'Use a distinct name for your landscape')
  createField(root, undefined, false, undefined, compositions)
  for (const name of images) fs.writeFileSync(path.join(root, name), snap.read(name), { flag: 'wx' })
}

export function createField(root, image, withTrees = false, studies, compositions) {
  const source = new URL('../examples/crossing/', import.meta.url)
  const scene = JSON.parse(fs.readFileSync(new URL('scenes/crossing.json', source)))
  scene.studies = studies
  scene.compositions = compositions
  const png = fs.readFileSync(image ?? new URL(scene.field.source, source))
  if (image) {
    const [w, h] = inspectPNG(png, image)
    check(Math.abs(w / h - 2) < 0.01, 'Provide a 2:1 landscape PNG')
    Object.assign(scene.field, {
      rocks: [],
      plants: [],
      trees: withTrees ? scene.field.trees : [],
      bounds: [
        [24, 160, 312],
        [744, 160, 312],
      ],
      spawn: withTrees ? scene.field.spawn : [384, 240],
      light: [384, 240, 115],
    })
  }
  fs.mkdirSync(root)
  for (const [name, bytes] of [
    ['studio.json', fs.readFileSync(new URL('studio.json', source))],
    ['scenes/crossing.json', json(scene)],
    [scene.field.source, png],
    ...Array.from(new Set(scene.field.trees.map((t) => t.source)), (name) => [
      name,
      fs.readFileSync(new URL(name, source)),
    ]),
  ]) {
    const file = path.join(root, name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, bytes, { flag: 'wx' })
  }
}
