import fs from 'node:fs'
import path from 'node:path'
import { check, json, local } from '../../core/io.mjs'
import { decodeImage } from '../../core/png.mjs'
import { characterStudies, resolveStudies } from '../../core/character-studies.mjs'
import { templates } from '../field/index.mjs'
import { stageDepth } from './depth.mjs'
import { exportEffects } from '../../core/scene-effects.mjs'
import { platformPlan, course } from './plan.mjs'
import { profileSheet, exportEnemies } from '../../core/generated-art.mjs'
import { castSheet, props } from './art.mjs'

const bundled = (name) => fs.readFileSync(new URL(name, import.meta.url))
const res = 'Unity/Assets/PixelStudio/Resources/Crossing'
function project(dest, make) {
  fs.mkdirSync(dest)
  try {
    make((dir, name, data) => {
      const folder = path.join(dest, dir)
      fs.mkdirSync(folder, { recursive: true })
      fs.writeFileSync(path.join(folder, name), data, { flag: 'wx' })
    })
    return dest
  } catch (e) {
    fs.rmSync(dest, { recursive: true, force: true })
    throw e
  }
}

export function sideCast(root, id, prompt, file, files) {
  check(/^[a-z][a-z0-9_-]{0,62}$/.test(id), 'Invalid character ID')
  const { design, studies } = file ? resolveStudies(JSON.parse(fs.readFileSync(file, 'utf8')), prompt) : {}
  const sheet = files ? profileSheet(files.poses) : castSheet(prompt, design)
  const clips = ['idle', 'run', 'rise', 'apex', 'fall', 'land']
  project(root, (save) => {
    const dir = 'reviews/characters/' + id
    save(
      'art-direction',
      id + '.references.json',
      json({ ...characterStudies(prompt, design), studied: studies ?? [] }),
    )
    save(dir, 'sheet.png', sheet)
    save(dir, 'sheet.json', json({ prompt, clips, frames: 16, pivot: [50, 46], cell: [80, 56] }))
    save(
      'reviews',
      'index.html',
      `<!doctype html><meta charset=utf-8><title>${id}</title>
 <style>body{background:#374761;color:white;font:18px system-ui;display:flex;flex-wrap:wrap}figure{margin:12px}div{width:240px;height:168px;background:url(characters/${id}/sheet.png) 0 var(--y)/3840px 1008px;image-rendering:pixelated;animation:play .8s steps(16) infinite}@keyframes play{to{background-position-x:-3840px}}</style>
 ${clips.map((name, i) => `<figure><div style="--y:${-168 * i}px"></div>${name}</figure>`).join('')}`,
    )
  })
}

function platformEnemies(combat, platforms) {
  if (!combat) return {}
  const enemies = Array.from({ length: combat.count }, (_, i) => {
    const deck = platforms[1 + Math.floor((i * (platforms.length - 2)) / combat.count)]
    return { x: deck.x + deck.w / 2, y: deck.y - 7 }
  })
  return { combat, enemies }
}
function scene(plan, backWidth) {
  const level = course(plan)
  const { hot, snow, mobile } = plan
  const count = plan.gameplay.collect ?? 0
  const slots = level.platforms.length - 2
  check(count <= slots, 'More collectibles than available platforms')
  const tokens = Array.from({ length: count }, (_, i) => 1 + Math.floor(((i + 0.5) * slots) / count))
  const gears = [],
    chains = []
  for (let i = 0; i < level.platforms.length; i++) {
    const p = level.platforms[i]
    if (plan.gears && i % 3 !== 1)
      gears.push({
        x: Math.round(p.x * 0.84) + 1,
        y: i === 0 ? 164 : i % 2 ? 282 : 30,
        w: 145 + (i % 3) * 9,
        hz: i % 2 ? -0.31 : 0.25,
      })
    if (plan.chains && i % 2 === 0)
      chains.push({ x: Math.round(p.x * 0.77) + 62, y: Math.min(p.y - 42, 150), w: 10 + (i % 3) })
  }
  const falls = plan.falls
    ? level.platforms
        .filter((_, i) => i % 3 === 1)
        .map((p) => ({
          x: Math.round(((p.x + p.w / 2) * (backWidth - 32)) / (level.span + 512)),
          y: Math.round(p.y * 0.82),
          w: 12,
        }))
    : []
  return {
    ...level,
    tokens,
    ...platformEnemies(plan.gameplay.combat, level.platforms),
    backWidth,
    back: [],
    front: [],
    parallax: plan.parallax,
    hot,
    snow,
    mobile,
    gears,
    chains,
    falls,
  }
}

export function exportPlatform(dest, prompt, file, input, files) {
  check(
    Object.keys(input).every((k) =>
      ['landscape', 'sheet', 'design', 'poses', 'props', 'depth', 'gameplay', 'effects', 'enemy'].includes(k),
    ),
    'Unsupported platform option',
  )
  const plan = platformPlan(prompt, files ? files.gameplay : input.gameplay, (files ?? input).effects)
  const read = (name) => fs.readFileSync(local(path.dirname(file), name))
  check(files || input.landscape, 'Generate artwork with play or supply landscape')
  const panorama = files ? files.landscape : read(input.landscape)
  const source = decodeImage(panorama, 'landscape', 16000000)
  const { width, height } = source
  check(width >= height, 'Expected a wide platform panorama')
  check([input.design, input.sheet, input.poses].filter(Boolean).length <= 1, 'Incompatible platform design')
  const actor = files
    ? profileSheet(files.poses)
    : input.sheet
      ? read(input.sheet)
      : input.poses
        ? profileSheet(read(input.poses))
        : castSheet(prompt, input.design)
  const image = decodeImage(actor, 'sheet', 1280 * 336)
  check(image.width === 1280 && image.height === 336, 'Expected a 1280x336 side-view sheet')
  const world = scene(plan, Math.max(640, Math.round((width * 360) / height)))
  const propArt = files?.props ?? (input.props ? read(input.props) : null)
  return project(dest, (save) => {
    function tex(name, bytes) {
      save('Godot', name + '.png', bytes)
      save(res, name + '.bytes', bytes)
    }
    save('', 'plan.json', json(plan))
    save('', 'gameplay.json', json(plan.gameplay))
    tex('panorama', panorama)
    tex('hero', actor)
    world.attackFX = plan.attackFX
    const enemies = exportEnemies(plan.attackFX, world.combat, files, input.enemy, read, tex)
    world.effects = exportEffects(plan.effects, source, image, true, tex, 'fx', enemies)
    world.snowParticles = world.snow && !plan.effects.some((c) => /weather\/(snow|blizzard)/.test(c.preset))
    const depth = files?.depth ?? (input.depth ? read(input.depth) : null)
    stageDepth(world, plan, source, depth, !!propArt, tex)
    props(tex, world, plan.seed, propArt)
    const data = json(world)
    save('Godot', 'world.txt', data)
    save(res, 'world.json', data)
    templates(
      (dir, name, bytes) => {
        if (name === 'Tree.shader') return
        if (name === 'project.godot')
          bytes =
            String(bytes)
              .replace('Pixel Studio Crossing', 'Pixel Studio Platformer')
              .replace('640', '512')
              .replace('360', '288')
              .replace('1440', '1024')
              .replace('810', '576') + '\n[debug]\nfile_logging/enable_file_logging=false\n'
        save(dir, name, bytes)
      },
      plan.gameplay,
      bundled,
    )
  })
}
