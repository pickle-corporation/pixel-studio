import { readFileSync } from 'node:fs'
import { check } from './io.mjs'
import { inspectPNG } from './png.mjs'
import { directions } from './motion.mjs'
import { canStand } from './ground.mjs'
import { traceRoute } from './route.mjs'
import { castDesign } from './cast.mjs'
import { atmosphere } from './atmosphere.mjs'
import { studies } from './studies.mjs'

const view = [640, 360]
const fieldView = [480, 270]

export function scenes(asset) {
  const { field } = asset
  const night = {
    id: 'night',
    title: asset.title,
    renderer: 'field',
    subject: 'rowan',
    size: asset.size,
    view: fieldView,
    field,
    artwork: { 'night-land': field.background },
    effects: {},
    components: [],
  }
  return [
    night,
    ...(asset.studies ?? []).map((study) => {
      const { id, title, subject = 'rowan', size = view, renderer = id, field, artwork } = study
      const effects = Object.fromEntries(
        Object.keys(study.effects).map((kind) => [kind, study.levels[kind] ?? 1]),
      )
      return {
        id,
        title,
        renderer,
        subject,
        ...(study.design && { design: study.design }),
        size,
        view: renderer === 'courtyard' ? fieldView : view,
        field,
        artwork,
        ...(study.atmosphere && { atmosphere: study.atmosphere }),
        effects,
        components:
          study.components ??
          Object.entries(effects).map(([kind, strength]) => ({ kind, strength })),
      }
    }),
  ]
}

const labels = {
  tracks: ['Footprints', 'Follow the tracks behind each foot.'],
  reflection: ['Reflections', 'Watch the reflections change as you move.'],
  haze: studies.summit.effects.haze,
  contrast: ['Warm & cold', 'Compare warm light against the cool surroundings.'],
  focus: ['Depth of field', 'Watch the background soften around the sharp silhouette.'],
  rays: studies.sanctum.effects.rays,
  bloom: ['Bloom', 'Inspect the glow around the brightest areas.'],
  vignette: ['Vignette', 'Compare the edges and center of the frame.'],
  leaves: studies.canopy.effects.leaves,
  sunset: ['Golden hour', 'Check the length of the shadows in low light.'],
  water: ['Water', 'Walk through the water and follow the ripples.'],
  fire: ['Fire', 'Watch the flame and the surrounding light.'],
  fireflies: ['Fireflies', 'Follow the flickering lights.'],
  snow: ['Snow', 'Watch snowflakes drift across the scene.'],
  plants: ['Plants', 'Brush past the plants and watch them bend.'],
  wear: ['Surface wear', 'Inspect scuffs and scratches on the surface.'],
  scale: ['Human scale', 'Compare the character with the surroundings.'],
}

const record = (obj) => obj && typeof obj === 'object' && !Array.isArray(obj)
const tuple = (p, n) => Array.isArray(p) && p.length === n && p.every(Number.isFinite)
const between = (n, low, high) => Number.isFinite(n) && low <= n && n <= high

function keys(obj, allowed, name) {
  check(record(obj) && Object.keys(obj).every((k) => allowed.includes(k)), 'Invalid ' + name)
}

function validateField(field) {
  keys(field, ['bounds', 'rocks', 'spawn', 'route', 'facing', 'perspective'], 'scene field')
  const { bounds, rocks, spawn, route, facing, perspective } = field
  const [w, h] = view
  check(
    Array.isArray(bounds) &&
      bounds.length >= 2 &&
      bounds.every(
        (p, i) =>
          tuple(p, 3) &&
          between(p[0], 0, w) &&
          (!i || p[0] > bounds[i - 1][0]) &&
          p[1] >= 0 &&
          p[1] < p[2] &&
          p[2] <= h,
      ),
    'Invalid scene bounds',
  )
  check(
    Array.isArray(rocks) &&
      rocks.every(
        (p) =>
          tuple(p, 4) &&
          between(p[0], 0, w) &&
          between(p[1], 0, h) &&
          p[2] > 0 &&
          p[2] <= w &&
          p[3] > 0 &&
          p[3] <= h,
      ),
    'Invalid scene obstacles',
  )
  const clear = (p) => tuple(p, 2) && canStand(field, ...p)
  check(clear(spawn), 'Invalid scene spawn')
  check(Array.isArray(route) && route.length >= 2 && route.every(clear), 'Invalid scene route')
  check(facing === undefined || directions.includes(facing), 'Invalid scene facing')
  if (perspective !== undefined) {
    keys(perspective, ['horizon', 'unit'], 'perspective')
    const { horizon, unit } = perspective
    check(
      between(horizon, 0, h) && between(unit, 1, h) && bounds.every((p) => p[1] > horizon),
      'Invalid scene perspective',
    )
  }
}

function artwork(snap, art) {
  keys(art, ['land', 'front'], 'scene art')
  check(Object.hasOwn(art, 'land'), 'Missing scene land')
  return Object.fromEntries(
    Object.entries(art).map(([slot, file]) => {
      check(
        typeof file === 'string' && /^sources\/images\/[\w-]+\.png$/.test(file),
        'Invalid scene image',
      )
      const png = snap.read(file)
      inspectPNG(png, file)
      if (slot === 'front') check(png[25] === 6, 'Expected RGBA foreground')
      return [slot, png.toString('base64')]
    }),
  )
}

export function loadCompositions(snap, entries) {
  check(record(entries) && Object.keys(entries).length, 'Expected scene compositions')
  return Object.entries(entries).map(([id, value]) => {
    check(
      /^[a-z][a-z0-9_-]{0,63}$/.test(id) &&
        !Object.hasOwn(studies, id) &&
        !['night', 'crossing', 'all', 'index', 'constructor'].includes(id),
      'Invalid scene id ' + id,
    )
    keys(value, ['title', 'subject', 'art', 'field', 'components', 'atmosphere'], 'scene recipe')
    const { title, subject, art, field, components = [], atmosphere: setting = false } = value
    check(typeof title === 'string' && title.trim().length > 0, 'Invalid scene title')
    const design = record(subject) ? castDesign(subject) : null
    check(design || ['rowan', 'knight'].includes(subject), 'Invalid scene subject')
    validateField(field)
    traceRoute(field, false)
    traceRoute(field, true)
    check(
      Array.isArray(components) && (components.length > 0 || Object.hasOwn(value, 'atmosphere')),
      'Expected scene components',
    )
    const effects = {}
    const levels = {}
    for (const component of components) {
      keys(component, ['kind', 'strength', 'x', 'y', 'w', 'h'], 'component')
      const { kind, strength, x, y, w, h } = component
      check(
        typeof kind === 'string' &&
          Object.hasOwn(labels, kind) &&
          !Object.hasOwn(effects, kind) &&
          between(strength, 0, 1) &&
          (x === undefined || between(x, 0, view[0])) &&
          (y === undefined || between(y, 0, view[1])) &&
          (w === undefined || between(w, 1, view[0])) &&
          (h === undefined || between(h, 1, view[1])),
        'Invalid scene component ' + kind,
      )
      effects[kind] = labels[kind]
      levels[kind] = strength
    }
    const images = artwork(snap, art)
    let lighting
    if (setting !== false) {
      lighting = atmosphere(setting, Buffer.from(images.land, 'base64'), components)
      effects.atmosphere = [
        'Atmosphere',
        'Compare moving mist, shafts and local light on the character.',
      ]
      levels.atmosphere = 1
    }
    if (effects.fire)
      images.hearth = readFileSync(
        new URL('../viewer/studies/snow-hearth.png', import.meta.url),
        'base64',
      )
    return {
      id,
      title,
      subject: design ? 'cast' : subject,
      ...(design && { design }),
      artwork: images,
      ...(lighting && { atmosphere: lighting }),
      field,
      effects,
      levels,
      components,
      renderer: 'composition',
      size: view,
      custom: true,
      hint: studies.pass.hint,
    }
  })
}
