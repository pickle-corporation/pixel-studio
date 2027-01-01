import { effectPlan, exportEffects } from '../../core/scene-effects.mjs'
import { gameplay } from '../../core/gameplay.mjs'
import { sideView } from '../platform/plan.mjs'
import { exportPlatform } from '../platform/index.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { verifyPassage } from '../../core/passage/index.mjs'
import { templates } from '../field/index.mjs'
import { attackPlan } from '../../core/attack-art.mjs'
import { exportEnemies } from '../../core/generated-art.mjs'
import { resolvePlay, fieldEnemies } from './plan.mjs'
import { actions, wardrobe, sheet } from './actor.mjs'
import { brushes } from '../../core/brushes.mjs'
import { mistTexture } from '../../core/atmosphere.mjs'
import { lighting } from '../../core/passage/light.mjs'
import { undergrowth } from '../../core/passage/foreground.mjs'
import { check, hash, json, local } from '../../core/io.mjs'
import { decodeImage, encodeRGBA } from '../../core/png.mjs'

const resources = 'Unity/Assets/PixelStudio/Resources/Crossing'
const builtIn = (name) => fs.readFileSync(new URL('../../core/passage/art/' + name + '.png', import.meta.url))
const point = ([x, y]) => ({ x, y })

// Overlap the four camera samples and discard tile edges where the blur kernel clips.
function world(light, t) {
  const width = 960,
    height = 540,
    pixels = Buffer.alloc(width * height * 4),
    lux = Array(60 * 34)
  for (const cx of [0, 320])
    for (const cy of [0, 180]) {
      const frame = light.landscape({ cx, cy, t }, 1, false)
      for (let y = cy ? 270 : 0; y < (cy ? 540 : 270); y++) {
        const x = cx ? 480 : 0
        pixels.set(
          frame.subarray(4 * ((y - cy) * 640 + x - cx), 4 * ((y - cy) * 640 + x - cx + 480)),
          4 * (y * width + x),
        )
        if (y % 16 === 0)
          for (let i = x; i < x + 480; i += 16) {
            const [pool, ray] = light.sample(i - cx, y - cy)
            lux[(y / 16) * 60 + i / 16] = Math.round(100 * (pool * 0.45 + ray))
          }
      }
    }
  return { pixels, lux, png: encodeRGBA({ width, height, pixels }) }
}

function canopy(recipe, band) {
  const width = 1600,
    height = 900,
    pixels = Buffer.alloc(width * height * 4)
  const rate = band === 1 ? 1.65 : 2.25
  for (const x of [0, 480, 960])
    for (const y of [0, 270, 540]) {
      const data = new Uint8ClampedArray(640 * 360 * 4)
      undergrowth(data, { camX: x / rate, camY: y / rate, t: 0.4 }, null, { ...recipe, band, rate })
      for (let j = 0; j < 360; j++)
        pixels.set(data.subarray(j * 2560, (j + 1) * 2560), 4 * ((y + j) * width + x))
    }
  return encodeRGBA({ width, height, pixels })
}

function makeScene(spec, read, texture, cache, all, generated, cues, enemies) {
  const { id, title, recipe, bounds, rocks, walls, spawn, facing, props, doors, near } = spec
  const land = spec.landscape ? read(spec.landscape) : builtIn(recipe.land)
  const light = lighting(land, recipe)
  const layers = []
  function add(key, bytes, depth, x = 0, y = 0, w = 960, h = 540, parallax = 0) {
    const file = id + '-' + key
    texture(file, bytes)
    layers.push({ key, file, depth, x, y, w, h, parallax, flip: false })
  }
  const dawn = world(light, 0),
    dusk = world(light, 2.1)
  add('world', dawn.png, -1)
  add('wind', dusk.png, -1)
  for (const [i, p] of props.entries()) {
    if (p.image) add('prop' + i, read(p.image), p.depth, ...p.rect)
    else {
      const pixels = Buffer.from(dawn.pixels)
      for (let j = 0; j < pixels.length; j += 4)
        if (!light.inside((j / 4) % 960, Math.floor(j / 3840), p.points)) pixels[j + 3] = 0
      add('mask' + i, encodeRGBA({ width: 960, height: 540, pixels }), p.depth)
    }
  }
  layers.sort((a, b) => a.depth - b.depth)
  if (recipe.parallax) {
    if (near) {
      check(Array.isArray(near), 'Expected parallax layers')
      near.forEach(({ image, rect, rate }, i) => {
        check(
          Array.isArray(rect) &&
            rect.length === 4 &&
            rect.every(Number.isFinite) &&
            rect[2] > 0 &&
            rect[3] > 0 &&
            rate > 0 &&
            rate <= 4,
          'Invalid parallax layer',
        )
        add('near' + i, read(image), 9999, ...rect, rate)
      })
    } else
      for (const band of [1, 2])
        add('near' + band, canopy(recipe, band), 9999, 0, 0, 1600, 900, band === 1 ? 1.65 : 2.25)
  }
  const cast = !!generated || recipe.actor === 'cast'
  const art = cast ? null : spec.costume ? read(spec.costume) : builtIn(recipe.actor)
  const views = cast ? null : spec.views ? read(spec.views) : builtIn(recipe.actor + '-views')
  const sprite =
    'rig-' +
    hash(
      json([
        recipe.actor,
        recipe.cold,
        recipe.tail,
        cast ? [recipe.prompt, recipe.design] : [hash(art), hash(views)],
      ]),
    ).slice(0, 16)
  if (!cache.has(sprite)) {
    const actors = generated ? null : wardrobe(recipe, art, views)
    actions.forEach((action, g) => {
      const data = generated ? generated.sheets[g] : sheet(actors, recipe, g)
      texture(sprite + g, data)
      if (!g) cache.set(sprite, data)
    })
  }
  return {
    id,
    title,
    effects: cues.length
      ? exportEffects(
          cues,
          dawn,
          decodeImage(cache.get(sprite), 'actor', 16000000),
          false,
          texture,
          id + '-fx',
          enemies,
        )
      : [],
    subject: 'rig',
    sprite,
    form: recipe.design?.form ?? 'human',
    width: 960,
    height: 540,
    vw: 640,
    vh: 360,
    base: 1,
    pace: 0.91,
    origin: 0,
    slope: 0,
    ax: 1,
    bx: 0,
    ay: 1,
    by: 0,
    edge: 0,
    scroll: 0,
    courtyard: false,
    perspective: false,
    custom: false,
    spawn: point(spawn),
    facing,
    bounds: bounds.map(([x, top, bottom]) => ({ x, top, bottom })),
    rocks: rocks.map(([x, y, rx, ry]) => ({ x, y, rx, ry })),
    walls: walls.map((poly) => ({ points: poly.map(point) })),
    layers,
    fx: [
      { kind: 'vignette', strength: 0.43 },
      {
        kind: 'snow',
        strength: recipe.snow && !cues.some((c) => /weather\/(snow|blizzard)/.test(c.preset)) ? 0.72 : 0,
      },
      { kind: 'rays', strength: recipe.beams * 0.55 },
    ],
    lux: dawn.lux,
    windLux: dusk.lux,
    mist: recipe.mist,
    cold: recipe.cold,
    lamps: light.plan.lamps.map(([x, y, power]) => ({ x, y, power })),
    doors: doors.map((d) => ({
      ...point(d.at),
      radius: d.radius,
      target: all.findIndex((scene) => scene.id === d.to),
    })),
  }
}

export function playPassage(root, dest) {
  verifyPassage(root)
  const { prompt } = JSON.parse(fs.readFileSync(local(root, 'passage.json'), 'utf8'))
  const direction = JSON.parse(fs.readFileSync(local(root, 'direction.json'), 'utf8'))
  // A custom costume needs the matching turnaround next to the saved atlas.
  if (direction.costume) direction.views = 'views.png'
  return play(dest, prompt, path.join(root, 'direction.json'), {
    ...direction,
    layout: 'passage',
    field: undefined,
  })
}
export function play(dest, prompt, file, saved, generated) {
  check(!fs.existsSync(dest), 'Use a fresh destination')
  const input = saved ?? (file ? JSON.parse(fs.readFileSync(file, 'utf8')) : {})
  if (!saved && sideView(prompt)) return exportPlatform(dest, prompt, file, input, generated)
  const { gameplay: custom, enemy, ...world } = input
  const motion = gameplay(prompt, false, custom)
  const attackFX = attackPlan(prompt, motion.combat)
  const entries = world.scenes ?? [world]
  check(Array.isArray(entries) && entries.length, 'No scenes')
  const plans = entries.map((s) =>
    effectPlan(s.prompt ?? prompt, motion, attackFX, s.effects ?? world.effects),
  )
  const specs = entries.map(({ prompt: story = prompt, effects, ...options }) =>
    resolvePlay(story, options, !!generated),
  )
  const ids = new Set(specs.map((s) => s.id))
  check(
    ids.size === specs.length && specs.every((s) => s.doors.every((d) => ids.has(d.to))),
    'Duplicate scene or unknown door target',
  )
  function read(name) {
    if (generated && name === 'landscape') return generated.landscape
    if (generated && /^near[0-3]$/.test(name)) return generated.props[Number(name.at(-1))]
    const bytes = fs.readFileSync(local(path.dirname(file), name))
    decodeImage(bytes, name)
    return bytes
  }
  function save(folder, name, bytes) {
    const dir = path.join(dest, folder)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, name), bytes, { flag: 'wx' })
  }
  function texture(name, bytes) {
    save('Godot', name + '.png', bytes)
    save(resources, name + '.bytes', bytes)
  }
  fs.mkdirSync(dest)
  try {
    templates(save, motion)
    save('', 'gameplay.json', json(motion))
    if (generated)
      save('', 'plan.json', json({ ...generated.plan, gameplay: motion, attackFX, effects: plans[0] }))
    for (const [name, bytes] of Object.entries(brushes())) texture(name, bytes)
    texture('mist', mistTexture())
    const cache = new Map()
    const enemies = exportEnemies(attackFX, motion.combat, generated?.enemies, enemy, read, texture)
    const scenes = specs.map((s, i) => ({
      ...makeScene(s, read, texture, cache, specs, generated, plans[i], enemies),
      ...fieldEnemies(motion.combat, s),
      attackFX,
    }))
    const manifest = json({ version: 2, scenes })
    save('Godot', 'scenes.json', manifest)
    save(resources, 'scenes.json', manifest)
    return dest
  } catch (e) {
    fs.rmSync(dest, { recursive: true, force: true })
    throw e
  }
}
