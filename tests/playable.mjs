import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { decodeImage } from '../core/png.mjs'

const [bundle, destination] = process.argv.slice(2)
const root = resolve(bundle)
const output = resolve(destination)
const load = (name) => JSON.parse(readFileSync(name))
const { scenes } = load(join(root, 'Godot/scenes.json'))
const tools = {
  godot: [
    process.env.GODOT ?? '/Applications/Godot.app/Contents/MacOS/Godot',
    '--path',
    join(root, 'Godot'),
    '--audio-driver',
    'Dummy',
  ],
  unity: [
    process.env.UNITY ?? '/Applications/Unity/Hub/Editor/6000.7.1f1/Unity.app/Contents/MacOS/Unity',
    '-batchmode',
    '-projectPath',
    join(root, 'Unity'),
    '-executeMethod',
    'PixelStudio.Crossing.Capture',
    '-quit',
    '-logFile',
    join(output, 'unity.log'),
  ],
}
mkdirSync(output)
const report = {}
for (const [engine, [program, ...args]] of Object.entries(tools)) {
  const dir = join(output, engine)
  mkdirSync(dir)
  const log = execFileSync(program, args, {
    env: { ...process.env, PIXEL_CAPTURE: dir },
    encoding: 'utf8',
    timeout: 240000,
  })
  if (engine === 'godot') writeFileSync(join(output, 'godot.log'), log)
  const results = {}
  for (const scene of scenes) {
    const { id, spawn, subject } = scene
    const { x, y, startX, startY } = load(join(dir, id + '.json'))
    assert.ok(Math.hypot(startX - spawn.x, startY - spawn.y) < 1, engine + ' ' + id + ' spawn')
    assert.ok(subject === 'bike' ? y > startY : x > startX, engine + ' ' + id + ' control')
    const images = ['idle', 'move'].map((label) => {
      const path = join(dir, id + '-' + label + '.png')
      const img = decodeImage(readFileSync(path), path)
      assert.ok(Math.abs(img.width / img.height - 16 / 9) < 0.02, path + ' framing')
      const colors = new Set()
      for (let i = 0; i < img.pixels.length; i += 64) colors.add(img.pixels.readUIntBE(i, 3))
      assert.ok(colors.size > 100, path + ' is blank')
      return img
    })
    const [a, b] = images
    assert.ok(!a.pixels.equals(b.pixels), engine + ' ' + id + ' frozen')
    results[id] = { x, y, startX, startY }
  }
  report[engine] = results
  console.log(engine, Object.keys(results).length, 'playable scenes')
}
for (const { id } of scenes) {
  const a = report.godot[id],
    b = report.unity[id]
  const error = Math.hypot(a.x - b.x, a.y - b.y)
  assert.ok(error < 3, id + ' divergence between engines: ' + error)
}
writeFileSync(join(output, 'positions.json'), JSON.stringify(report, null, 2))
