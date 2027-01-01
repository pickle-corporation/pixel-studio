import fs from 'node:fs'
import { check } from './io.mjs'
import { inspectPNG } from './png.mjs'

import { highlandPaths } from './highland-paths.mjs'
import { naturePaths } from './nature-paths.mjs'
import { industrialPaths } from './industrial-paths.mjs'

const walkHint = 'Drag or use arrows, WASD or ZQSD. Hold Shift to run.'

export const studies = {
  pass: {
    title: 'First Light',
    field: naturePaths.pass,
    hint: walkHint,
    images: ['land', 'pine'],
    effects: {
      tracks: ['Snow tracks', 'Follow each boot print as Rowan crosses the clearing.'],
    },
    renderer: 'snow',
  },
  titan: {
    title: 'Last Shift',
    field: industrialPaths.titan,
    hint: walkHint,
    images: ['land', 'mech', 'bollard'],
    effects: {
      scale: ['Human scale', 'Use the person at ground level to judge the size of the machine.'],
      reflection: ['Metal reflections', 'Follow the harbor colors across the metal.'],
      wear: ['Surface wear', 'Inspect the armor for chipped paint, scratches and rust.'],
    },
  },
  mirror: {
    title: 'Silvermere',
    field: industrialPaths.mirror,
    hint: walkHint,
    subject: 'knight',
    images: ['forest', 'ferns'],
    effects: {
      reflection: ['Metal reflections', 'Watch the trees and sky slide across polished armor.'],
    },
  },
  relic: {
    title: 'Rustwater',
    field: industrialPaths.relic,
    hint: walkHint,
    images: ['yard', 'truck', 'fence'],
    effects: {
      wear: ['Surface wear', 'Look for rust, scratches and dried mud along the bodywork.'],
    },
  },
  summit: {
    title: 'Cloudbreak',
    field: highlandPaths.summit,
    hint: walkHint,
    images: ['land', 'crag'],
    effects: {
      haze: ['Aerial perspective', 'Follow the ridges as they fade into blue mist.'],
    },
  },
  snow: {
    title: 'Ember Pass',
    field: naturePaths.snow,
    hint: walkHint,
    images: ['land', 'hearth', 'pines', 'tent'],
    effects: {
      contrast: ['Warm & cold', 'Compare amber firelight with blue moonlight on the snow.'],
      tracks: ['Snow tracks', 'Follow the footprints back through the snow.'],
      bloom: ['Fire bloom', 'Look for light spilling past the edge of the flame.'],
      vignette: ['Vignette', 'Watch the corners darken around the fire.'],
    },
  },
  spire: {
    title: 'Highwatch',
    field: highlandPaths.spire,
    hint: walkHint,
    images: ['range', 'ledge'],
    effects: {
      focus: ['Depth of field', 'Keep Rowan sharp while the castle and peaks soften.'],
      haze: ['Aerial perspective', 'Compare successive ridges as they fade into blue haze.'],
    },
  },
  sanctum: {
    title: 'Sunken Shrine',
    field: highlandPaths.sanctum,
    hint: walkHint,
    images: ['ruins', 'ferns'],
    effects: {
      rays: ['Light shafts', 'Watch the dust light up inside each shaft.'],
    },
  },
  forge: {
    title: 'The Ironworks',
    hint: 'Drag or use arrows to cross the foundry. Hold Shift to run.',
    renderer: 'courtyard',
    images: ['land', 'crane', 'cargo', 'hearth', 'chains'],
    size: [768, 384],
    field: {
      spawn: [405, 224],
      light: [543, 176, 122],
      hearth: [468, 254],
      bounds: [
        [24, 199, 313],
        [166, 194, 343],
        [401, 190, 344],
        [540, 197, 322],
        [742, 191, 332],
      ],
      route: [
        [401, 220],
        [546, 216],
        [687, 224],
        [712, 278],
        [580, 308],
        [394, 297],
        [187, 311],
        [58, 269],
        [94, 210],
        [328, 212],
      ],
      trees: [
        {
          slot: 'crane',
          x: 204,
          y: 265,
          width: 106,
          height: 212,
          pivot: [0.33, 0.965],
          radius: [25, 10],
        },
        {
          slot: 'cargo',
          x: 638,
          y: 270,
          width: 113,
          height: 57,
          pivot: [0.5, 0.87],
          radius: [44, 13],
        },
        {
          slot: 'cargo',
          x: 302,
          y: 365,
          width: 186,
          height: 93,
          pivot: [0.5, 0.87],
          radius: [72, 22],
          parallax: 0.19,
        },
      ],
    },
    effects: {
      bloom: ['Heat bloom', 'Watch the glow spill from the furnace and across the wet stone.'],
    },
  },
  lantern: {
    title: 'The Drowned Abbey',
    hint: 'Drag or use arrows to explore the cloister. Hold Shift to run.',
    renderer: 'courtyard',
    images: ['land', 'column', 'ruins', 'lamp', 'vines'],
    sources: { lamp: '../examples/outpost/sources/imagegen/lantern.png' },
    size: [768, 384],
    field: {
      spawn: [419, 209],
      light: [486, 205, 124],
      bounds: [
        [24, 185, 308],
        [141, 185, 331],
        [327, 189, 329],
        [533, 181, 352],
        [745, 193, 330],
      ],
      route: [
        [423, 209],
        [630, 215],
        [708, 251],
        [690, 307],
        [504, 317],
        [336, 310],
        [100, 297],
        [51, 238],
        [177, 209],
        [322, 222],
      ],
      trees: [
        {
          slot: 'ruins',
          x: 146,
          y: 252,
          width: 115,
          height: 58,
          pivot: [0.5, 0.88],
          radius: [42, 12],
        },
        {
          slot: 'column',
          x: 292,
          y: 269,
          width: 103,
          height: 206,
          pivot: [0.5, 0.978],
          radius: [22, 10],
        },
        {
          slot: 'column',
          x: 618,
          y: 279,
          width: 128,
          height: 256,
          pivot: [0.5, 0.978],
          radius: [26, 11],
        },
        {
          slot: 'ruins',
          x: 336,
          y: 361,
          width: 211,
          height: 106,
          pivot: [0.5, 0.88],
          radius: [76, 19],
          parallax: 0.18,
        },
      ],
    },
    effects: {
      vignette: [
        'Vignette',
        'Darken the edges of the cloister around the warm light of Rowan’s lantern.',
      ],
    },
  },
  velocity: {
    title: 'Afterburn Bay',
    subject: 'bike',
    hint: 'Steer up or down. Right accelerates, left brakes. Hold Shift to boost.',
    images: ['bay', 'bike'],
    effects: {
      speed: [
        'Motion blur',
        'Compare the wheels and scenery with the sharp silhouette of the rider.',
      ],
    },
  },
  canopy: {
    title: 'Glassleaf',
    field: naturePaths.canopy,
    hint: walkHint,
    images: ['falls', 'branch'],
    effects: {
      leaves: ['Leaf translucency', 'Look for sunlight passing through the leaves.'],
    },
  },
  grove: {
    title: 'Honeywood',
    field: naturePaths.grove,
    hint: walkHint,
    images: ['woods'],
    effects: {
      sunset: ['Golden hour', 'Lower the sun for long shadows and a warm rim on Rowan.'],
      rays: ['Light shafts', 'Follow the dust through gaps in the canopy.'],
      leaves: [
        'Leaf translucency',
        'Look for light passing through thin leaves along the branches.',
      ],
    },
  },
}

export function selectStudies(ids) {
  const keys = ids.length ? ids : Object.keys(studies)
  check(
    keys.every((id) => Object.hasOwn(studies, id)),
    'Choose from ' + Object.keys(studies).join(', '),
  )
  return Object.fromEntries(keys.map((id) => [id, {}]))
}

const record = (value) => value && typeof value === 'object' && !Array.isArray(value)

export function loadStudies(snap, entries) {
  check(record(entries) && Object.keys(entries).length, 'Expected scene studies')
  return Object.entries(entries).map(([id, options]) => {
    check(Object.hasOwn(studies, id) && record(options), 'Invalid study ' + id)
    const { images, sources = {}, ...spec } = studies[id]
    const { art = {}, ...levels } = options
    check(
      record(art) && Object.keys(art).every((name) => images.includes(name)),
      id === 'mirror' && art?.knight !== undefined
        ? 'Remove mirror.art.knight. The playable knight uses procedural armor.'
        : 'Invalid study art',
    )
    for (const [key, strength] of Object.entries(levels))
      check(
        Object.hasOwn(spec.effects, key) &&
          Number.isFinite(strength) &&
          strength >= 0 &&
          strength <= 1,
        'Invalid ' + id + ' setting: ' + key,
      )
    const artwork = {}
    for (const name of images) {
      const file = art[name]
      if (file !== undefined)
        check(
          typeof file === 'string' && /^sources\/images\/[\w-]+\.png$/.test(file),
          'Invalid study image',
        )
      const key = id + '-' + name
      const bytes = file
        ? snap.read(file)
        : fs.readFileSync(
            new URL(sources[name] ?? '../viewer/studies/' + key + '.png', import.meta.url),
          )
      inspectPNG(bytes, key)
      artwork[key] = bytes.toString('base64')
    }
    if (spec.field?.trees) {
      const { trees, hearth } = spec.field
      const rocks = trees.map(({ x, y, radius }) => [x, y, ...radius])
      if (hearth) rocks.push([...hearth, 32, 14])
      spec.field = { ...spec.field, rocks, plants: [], footsteps: true }
    }
    return { id, ...spec, levels, artwork, custom: Object.keys(options).length > 0 }
  })
}
