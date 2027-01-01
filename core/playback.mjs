import { directions } from './motion.mjs'
import { planes } from './planes.mjs'

const point = ([x, y]) => ({ x, y })
const zone = (kind, strength, x, y, w, h) => ({ kind, strength, x, y, w, h })
const defaults = {
  water: [320, 304, 230, 38],
  fire: [420, 266, 80, 86],
  plants: [220, 285, 60, 55],
  rays: [145, 95, 220, 280],
  sunset: [145, 95, 165, 165],
  bloom: [420, 236, 175, 130],
  wear: [320, 220, 120, 55],
}

function components(scene) {
  const { field, effects, id } = scene
  const extra = {
    night: () => [
      ...(field.plants ?? []).map(([x, y, w, h]) => zone('plants', 1, x + w / 2, y + h / 2, w, h)),
      ...(field.fireflies ? [zone('fireflies', 1)] : []),
      ...(field.light
        ? [zone('bloom', 0.53, field.light[0], field.light[1], field.light[2] * 2, field.light[2])]
        : []),
      zone('haze', 0.34),
      zone('vignette', 0.38),
    ],
    pass: () => [zone('snow', 0.72), zone('bloom', 0.45, 234, 128)],
    mirror: () => [
      zone('water', 1, 320, 300, 555, 160),
      zone('fireflies', 0.82),
      zone('haze', 0.22),
    ],
    snow: () => [zone('fire', 1, 354, 260), zone('snow', 1)],
    grove: () => [zone('water', 1, 202, 305, 146, 25), zone('fireflies', 0.74)],
    canopy: () => [zone('water', 0.7, 320, 314, 640, 116), zone('rays', 0.52)],
    forge: () => [zone('fire', 0.86, field.hearth[0], field.hearth[1] - 22, 40, 44)],
    lantern: () => [zone('lamp', 1), zone('fireflies', 0.8)],
    sanctum: () => [zone('haze', 0.31)],
    relic: () => [zone('bloom', 0.32, 54, 80), zone('haze', 0.25)],
  }
  const list = [...scene.components, ...(Object.hasOwn(extra, id) ? extra[id]() : [])]
  const fire = list.find((c) => c.kind === 'fire')
  return list.map((c) => {
    if (id === 'sanctum' && c.kind === 'rays') return zone('rays', c.strength, 320, 115, 320, 300)
    if (id === 'grove' && c.kind === 'sunset') return zone('sunset', c.strength, 145, 149, 160, 160)
    if (id === 'snow' && c.kind === 'contrast')
      return zone('contrast', c.strength, 354, 260, 231, 103)
    const [x, y, w, h] = defaults[c.kind] ?? [320, 145, 640, 360]
    const lit = fire && ['contrast', 'bloom'].includes(c.kind)
    const strength = id === 'snow' && c.kind === 'fire' ? effects.contrast : c.strength
    return zone(
      c.kind,
      strength,
      c.x ?? (lit ? (fire.x ?? 420) : x),
      c.y ?? (lit ? (fire.y ?? 266) - 30 : y),
      c.w ?? w,
      c.h ?? h,
    )
  })
}

function camera(id) {
  const [ax, bx, ay, by, edge = 0, scroll = 0] = {
    titan: [1 - (7 * 0.83) / 190, (320 * 7 * 0.83) / 190, 1, 0],
    pass: [1 - 9 / 270, (320 * 9) / 270, 1, 0],
    mirror: [1 - 24 / 211, (320 * 24) / 211, 1 - 9 / 49, (297 * 9) / 49],
    spire: [0.27, 81, 0.59, 279 * 0.41],
    summit: [1, 0, 0.69, 278 * 0.31, 143, 0.79],
    sanctum: [768 / 1020, 0, 432 / 574 - 0.19, (120 * 432) / 574 + 35, 127, 0.22],
    relic: [1 - 14 / 260, -15 + (335 * 14) / 260, 1 - 7 / 72, -9 + (269 * 7) / 72],
  }[id] ?? [1, 0, 1, 0]
  return { ax, bx, ay, by, edge, scroll }
}

function scaleAt(scene) {
  const { field, id, subject, size } = scene
  if (field?.perspective)
    return { base: 0, origin: field.perspective.horizon, slope: 1 / field.perspective.unit }
  const [height, origin, rise] =
    {
      titan: [34, 314, 0.13],
      summit: [74, 275, 0.21],
      snow: [74, 260, 0.15],
      spire: [134, 276, 0.42],
      sanctum: [70, 306, 0.18],
      canopy: [81, 308, 0.31],
      grove: [101, 312, 0.29],
    }[id] ??
    (size[0] > scene.view[0]
      ? [72 * 0.78, 0, (72 * 0.32) / size[1]]
      : [72, field?.spawn[1] ?? 284, subject === 'bike' ? 0.2 : 0])
  return { base: height / 72, origin, slope: rise / 72 }
}

export function playback(scene) {
  const { id, title, size, view, subject, field } = scene
  return {
    id,
    title,
    subject,
    courtyard: scene.renderer === 'courtyard',
    width: size[0],
    height: size[1],
    vw: view[0],
    vh: view[1],
    spawn: point(field?.spawn ?? [277, 284]),
    facing: directions.indexOf(field?.facing ?? 'se'),
    pace: field?.pace ?? 1,
    perspective: !!field?.perspective,
    bounds: (field?.bounds ?? []).map(([x, top, bottom]) => ({ x, top, bottom })),
    rocks: (field?.rocks ?? []).map(([x, y, rx, ry]) => ({ x, y, rx, ry })),
    route: (field?.route ?? []).map(point),
    ...camera(id),
    ...scaleAt(scene),
    layers: planes(scene),
    fx: components(scene),
    ...(scene.atmosphere && { air: scene.atmosphere.layers, climate: scene.atmosphere.profile }),
  }
}
