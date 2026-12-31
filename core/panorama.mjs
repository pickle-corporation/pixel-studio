import { deflateSync } from 'node:zlib'
import { check, json, hash } from './io.mjs'
import { decodeRGBA, inspectPNG } from './png.mjs'
import { animationDocument } from './animation-aseprite.mjs'
import { merge } from './retouch.mjs'
import { walk } from './models/walker.mjs'

const between = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi
const pair = (p, w, h) =>
  Array.isArray(p) && p.length === 2 && between(p[0], 0, w - 1) && between(p[1], 0, h - 1)

function actorStudies(snap, path, route, count, selected) {
  check(path === 'sources/walker/poses.json', 'Invalid walk data for Rowan')
  const record = snap.parse(path)
  check(hash(json(route)) === record.path, 'Route changed · rebuild the walk for Rowan')
  const { supports } = record
  check(
    Array.isArray(supports) &&
      supports.length === count &&
      supports.every(
        (feet) =>
          Array.isArray(feet) &&
          feet.length === 2 &&
          feet.every(
            (p) =>
              Array.isArray(p) &&
              p.length === 3 &&
              pair(p.slice(0, 2), 80, 88) &&
              [0, 1].includes(p[2]),
          ) &&
          feet.some((p) => p[2]),
      ),
    'Invalid foot contacts',
  )
  function readAtlas(id, info) {
    check(info, 'Unknown walk selection')
    const file = 'sources/walker/' + id + '-walk.png'
    const raw = snap.read(file)
    check(
      hash(raw) === info.hash && hash(snap.read('sources/walker/' + id + '.png')) === info.source,
      'Version changed · ' + id,
    )
    check(
      String(inspectPNG(raw, file)) === String([1760, 88 * Math.ceil(count / 22)]) && raw[25] === 6,
      'Invalid walk atlas',
    )
    check(
      info.lights?.length === count && info.lights.every((p) => pair(p, 80, 88)),
      'Invalid lantern · ' + id,
    )
    return { id, lights: info.lights, png: raw.toString('base64') }
  }
  const actor = readAtlas(selected, record.actors?.[selected])
  actor.supports = supports
  return [actor]
}

export function makePanorama(snap, a) {
  const { id, title, kind, size, panorama: p } = a
  check(
    kind === 'scenes' &&
      p &&
      !a.variants &&
      !a.layout &&
      !a.effect &&
      !a.rig &&
      !a.terrain &&
      !a.volume &&
      !a.assembly &&
      !a.generation,
    'Invalid panorama record',
  )
  const { layers, route, light, camera, moon } = p
  check(
    Array.isArray(layers) &&
      layers.length === 5 &&
      layers.every((l) => typeof l?.name === 'string' && l.name.trim() && l.name.length <= 40) &&
      new Set(layers.map((l) => l.name)).size === 5,
    'Five distinct layers required',
  )
  let dimensions
  function image(file, rgba = true) {
    check(typeof file === 'string' && /^sources\/planes\/.+\.png$/.test(file), 'Expected a PNG layer')
    const bytes = snap.read(file),
      dims = inspectPNG(bytes, file)
    dimensions ??= dims
    check(
      String(dims) === String(dimensions) && (!rgba || bytes[25] === 6),
      'Incompatible dimensions or format · ' + file,
    )
    return bytes.toString('base64')
  }
  const planes = layers.map((l) => ({ name: l.name, png: image(l.file) }))
  const [w, h] = dimensions
  const [cw, ch] = size
  // The nearest foliage travels 1.18 times the camera offset.
  check(
    w <= 4096 &&
      h <= 4096 &&
      cw >= 128 &&
      ch >= 128 &&
      between(camera, 0, 200) &&
      cw + 2 * Math.ceil(camera * 1.18) <= w &&
      ch + 2 * Math.ceil(camera * 1.18 * 0.059) <= h,
    'Insufficient camera margin',
  )
  check(pair(light, w, h) && between(moon, 0, w - 1), 'Light out of bounds')
  check(
    route &&
      pair(route.start, w, h) &&
      between(route.horizon, 0, route.start[1] - 1) &&
      between(route.scale, 0.25, 5) &&
      between(route.depth, 0.01, 5) &&
      Number.isInteger(route.cycles) &&
      between(route.cycles, 1, 30) &&
      // The first planted boot samples a quarter of a cycle before the start.
      route.depth < 4 * route.cycles &&
      between(route.bend, -w, w) &&
      between(route.shift, -w, w),
    'Invalid route',
  )
  const material = image(p.surface),
    fill = image(p.fill, false)
  const { frames } = walk(route)
  check(
    frames.every(
      ({ position: { x, y, scale } }) =>
        x - 40 * scale >= (w - cw) / 2 + camera &&
        x + 40 * scale <= (w + cw) / 2 - camera &&
        y - 81 * scale >= (h - ch) / 2 + camera * 0.059 &&
        y <= (h + ch) / 2 - camera * 0.059,
    ),
    'Route out of bounds',
  )
  check(/^[a-z]$/.test(p.selected), 'Missing character selection')
  const studies = actorStudies(snap, p.comparison, route, frames.length, p.selected)
  if (p.retouch) {
    check(['preview', 'apply'].includes(p.retouch), 'Invalid edit mode')
    const selected = studies.find((s) => s.id === p.selected)
    const patch = snap.parse('overrides/' + id + '-' + p.selected + '.json')
    const edited = merge(Buffer.from(selected.png, 'base64'), patch).toString('base64')
    if (p.retouch === 'apply') selected.png = edited
    else
      selected.preview = {
        id: selected.id,
        png: edited,
        lights: selected.lights,
        supports: selected.supports,
      }
  }
  const actor = studies[0]
  frames.forEach((f, i) => {
    const [left, right] = actor.supports[i]
    f.contacts = ['left', 'right'].filter((_, j) => actor.supports[i][j][2])
    f.points = { light: actor.lights[i], left: left.slice(0, 2), right: right.slice(0, 2) }
  })
  const variant = {
    id: 'surfaces',
    title: 'Surfaces',
    layers: planes,
    png: actor.png,
    clips: [{ id: 'travel', loop: true, frames }],
  }
  return {
    id,
    title,
    kind,
    size,
    variants: [variant],
    panorama: {
      dimensions,
      camera,
      light,
      moon,
      horizon: route.horizon,
      material,
      fill,
      selected: p.selected,
      studies,
    },
  }
}

function document(width, height, frames, key, ms) {
  const parts = frames[0].map((l) => l.name)
  const cels = frames.map((layers) => layers.map((l) => l.pixels))
  const stops = Array.from({ length: frames.length + 1 }, (_, i) => i * ms)
  const writer = animationDocument({ w: width, h: height, cels, parts, key, loop: true, stops })
  let step = writer.next()
  while (!step.done) step = writer.next(deflateSync(step.value))
  return step.value
}

export function panoramaFiles(asset) {
  const [v] = asset.variants
  const [w, h] = asset.panorama.dimensions
  const layers = v.layers.map((l) => ({
    name: l.name,
    pixels: decodeRGBA(Buffer.from(l.png, 'base64'), l.name).pixels,
  }))
  const files = []
  function add(name, bytes) {
    files.push({ file: 'reviews/scenes/' + asset.id + '/' + name, bytes })
  }
  add('decor.aseprite', document(w, h, [layers], 'decor', 100))
  for (const study of asset.panorama.studies ?? []) {
    const file = 'rowan'
    const png = Buffer.from(study.png, 'base64')
    add(file + '.png', png)
    const sheet = decodeRGBA(png, file)
    const cels = v.clips[0].frames.map(({ x, y }) => {
      const pixels = Buffer.alloc(80 * 88 * 4)
      for (let row = 0; row < 88; row++) {
        const pos = ((y + row) * sheet.width + x) * 4
        sheet.pixels.copy(pixels, row * 320, pos, pos + 320)
      }
      return [{ name: 'Rowan', pixels }]
    })
    add(file + '.aseprite', document(80, 88, cels, 'travel', 35))
    const travel = v.clips[0].frames
    add(file + '.json', Buffer.from(json({ size: [80, 88], dimensions: [w, h], travel })))
  }
  return files
}
