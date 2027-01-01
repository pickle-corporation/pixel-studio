import fs from 'node:fs'
import path from 'node:path'
import { check, json, local } from '../../core/io.mjs'
import { decodeImage } from '../../core/png.mjs'
import { characterStudies, salamander, resolveStudies } from '../../core/character-studies.mjs'
import { templates } from '../field/index.mjs'
import { platformPlan, course } from './plan.mjs'
import { newt, castSheet, props } from './art.mjs'

const bundled = (name) => fs.readFileSync(new URL(name, import.meta.url))
const res = 'Unity/Assets/PixelStudio/Resources/Crossing'
const builtins = {
  caldera: 'Caldeira.png',
  snow: '../../viewer/studies/snow-land.png',
  pass: '../../viewer/studies/pass-land.png',
}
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

function sideSheet(prompt, design) {
  if (!salamander(prompt)) return castSheet(prompt, design)
  check(!design, 'Supply a custom platform sheet via play for a custom salamander design')
  return newt(prompt)
}
export function sideCast(root, id, prompt, file) {
  check(/^[a-z][a-z0-9_-]{0,62}$/.test(id), 'Invalid character ID')
  const { design, studies } = file ? resolveStudies(JSON.parse(fs.readFileSync(file, 'utf8')), prompt) : {}
  const sheet = sideSheet(prompt, design)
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

function scene(plan) {
  const level = course(plan)
  const { hot, snow, mobile } = plan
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
    ? (plan.land === 'caldera'
        ? [
            [136, 176, 18],
            [205, 174, 16],
            [602, 174, 8],
            [730, 186, 8],
            [834, 142, 5],
          ]
        : [
            [120, 115, 13],
            [598, 130, 16],
          ]
      ).map(([x, y, w]) => ({ x, y, w }))
    : []
  return { ...level, hot, snow, mobile, gears, chains, falls }
}

export function exportPlatform(dest, prompt, file, input) {
  check(
    Object.keys(input).every((k) => ['landscape', 'sheet', 'design'].includes(k)),
    'Unsupported platform option',
  )
  const plan = platformPlan(prompt)
  const read = (name) => fs.readFileSync(local(path.dirname(file), name))
  check(input.landscape || plan.land, 'Create a panorama using play-plan and supply landscape in WORLD.json')
  const panorama = input.landscape ? read(input.landscape) : bundled(builtins[plan.land])
  const { width, height } = decodeImage(panorama, 'landscape', 16000000)
  check(width >= height, 'Expected a wide platform panorama')
  if (input.landscape) plan.land = null
  check(input.sheet || plan.actor || input.design, 'Supply an original side-view sheet in WORLD.json')
  check(!input.design || (!input.sheet && plan.actor !== 'salamander'), 'Incompatible platform design')
  const actor = input.sheet ? read(input.sheet) : sideSheet(prompt, input.design)
  const image = decodeImage(actor, 'sheet', 1280 * 336)
  check(image.width === 1280 && image.height === 336, 'Expected a 1280x336 side-view sheet')
  if (input.sheet) plan.actor = 'custom'
  const world = scene(plan)
  world.backWidth = Math.max(640, Math.round((width * 360) / height))
  const data = json(world)
  return project(dest, (save) => {
    function tex(name, bytes) {
      save('Godot', name + '.png', bytes)
      save(res, name + '.bytes', bytes)
    }
    save('', 'plan.json', json(plan))
    tex('panorama', panorama)
    tex('hero', actor)
    props(tex, world, plan.seed)
    save('Godot', 'world.txt', data)
    save(res, 'world.json', data)
    templates((dir, name, bytes) => {
      if (name === 'Tree.shader') return
      if (name === 'Crossing.cs' || name === 'Field.gd') bytes = bundled(name)
      if (name === 'project.godot')
        bytes =
          String(bytes)
            .replace('Pixel Studio Crossing', 'Pixel Studio Platformer')
            .replace('640', '512')
            .replace('360', '288')
            .replace('1440', '1024')
            .replace('810', '576') + '\n[debug]\nfile_logging/enable_file_logging=false\n'
      save(dir, name, bytes)
    })
  })
}
