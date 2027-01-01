import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { decodeImage } from '../core/png.mjs'

const [bundle, destination] = process.argv.slice(2)
const root = resolve(bundle)
const output = resolve(destination)
const load = (name) => JSON.parse(readFileSync(name))
const platform = existsSync(join(root, 'Godot/world.txt')) ? load(join(root, 'Godot/world.txt')) : null
const { scenes } = platform ? { scenes: [] } : load(join(root, 'Godot/scenes.json'))
const tools = {
  godot: [
    process.env.GODOT ?? '/Applications/Godot.app/Contents/MacOS/Godot',
    '--path',
    join(root, 'Godot'),
    '--audio-driver',
    'Dummy',
    ...(platform ? ['--resolution', '512x288', '--quit-after', '900'] : []),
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
const report = {},
  probes = {}
for (const [engine, [program, ...args]] of Object.entries(tools)) {
  const dir = join(output, engine)
  mkdirSync(dir)
  const run = spawnSync(program, args, {
    env: { ...process.env, PIXEL_CAPTURE: dir },
    encoding: 'utf8',
    timeout: 240000,
  })
  const log = (run.stdout ?? '') + (run.stderr ?? '')
  if (engine === 'godot') writeFileSync(join(output, 'godot.log'), log)
  if (run.error) throw run.error
  assert.equal(run.status, 0, log.slice(-750))
  if (engine === 'godot') assert.doesNotMatch(log, /SCRIPT ERROR:|^ERROR:/m)
  for (const entry of platform ? [platform] : scenes) {
    if (!entry.combat) continue
    const name = platform ? 'combat.csv' : entry.id + '-combat.csv'
    const read = (target) =>
      readFileSync(join(output, target, name), 'utf8')
        .trim()
        .split(/\r?\n/)
    const trace = read(engine)
    const n = entry.combat.count
    assert.ok(trace.length >= (platform ? 720 : 240))
    assert.ok(trace.every((row) => row.split(',').length === 3 + (entry.combat.groups ? 4 : 2) * n))
    if (entry.combat.groups) {
      const roster = entry.combat.groups.flatMap((g, kind) => Array(g.count).fill(kind))
      assert.equal(roster.length, n)
      for (const row of trace) {
        const data = row.split(',')
        for (const [i, kind] of roster.entries()) {
          const offset = 3 + 2 * (n + i)
          assert.equal(Number(data[offset]), kind)
          const phase = Number(data[offset + 1]),
            last = entry.combat.groups[kind].phases.length - 1
          assert.ok(phase >= 0 && phase <= last)
          if (data[3 + 2 * i] === 'dead') assert.equal(phase, last)
        }
      }
    }
    if (platform && entry.combat.required) assert.equal(Number(trace.at(-1).split(',')[1]), n)
    if (engine === 'unity') {
      const other = read('godot')
      assert.equal(trace.length, other.length)
      trace.forEach((row, i) => assert.equal(row, other[i], name + ' state at tick ' + (i + 1)))
      console.log(trace.length, 'matching combat ticks', name)
    }
  }
  if (platform) {
    const rows = readFileSync(join(dir, 'positions.csv'), 'utf8')
      .trim()
      .split('\n')
      .map((line) => line.split(',').map(Number))
    assert.ok(rows.length >= 720)
    assert.ok(rows.every((r, i) => r.length === 5 && r[0] === i + 1 && r[4] === 0))
    assert.deepEqual(
      [...new Set(rows.map((r) => r[3]).filter((n) => n >= 0))],
      platform.platforms.map((_, i) => i),
    )
    assert.ok(rows.at(-1)[1] >= platform.goal - 32)
    if (process.env.PIXEL_LOG !== '1') {
      const frames = ['0000', '0090'].map((n) => decodeImage(readFileSync(join(dir, n + '.png')), n))
      assert.ok(frames.every((f) => f.width === 512 && f.height === 288))
      assert.ok(!frames[0].pixels.equals(frames[1].pixels))
    }
    if (process.env.PIXEL_ABILITIES === '1') {
      const ticks = readFileSync(join(dir, 'ability.csv'), 'utf8')
        .trim()
        .split('\n')
        .map((line) => line.split(',').map(Number))
      assert.equal(ticks.length, 100)
      assert.ok(ticks.every((row) => row.length === 8 && row.every(Number.isFinite)))
      probes[engine] = ticks
    }
    report[engine] = rows
    continue
  }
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
if (platform) {
  if (probes.godot) {
    const peak = Math.max(
      ...probes.godot.flatMap((row, i) => row.map((v, j) => Math.abs(probes.unity[i][j] - v))),
    )
    assert.ok(peak < 0.01, 'Ability probe divergence ' + peak)
    console.log('100 ability samples, peak difference', peak)
  }
  assert.equal(report.godot.length, report.unity.length)
  const delta = report.godot.map((a, i) => {
    const b = report.unity[i]
    assert.equal(a[3], b[3], 'Platform contact at tick ' + a[0])
    return Math.hypot(a[1] - b[1], a[2] - b[2])
  })
  const error = Math.max(...delta)
  assert.ok(error < 1, 'Platform divergence in pixels ' + error)
  console.log(delta.length, 'ticks, peak divergence', error)
}
for (const { id } of scenes) {
  const a = report.godot[id],
    b = report.unity[id]
  const error = Math.hypot(a.x - b.x, a.y - b.y)
  assert.ok(error < 3, id + ' divergence between engines: ' + error)
}
writeFileSync(join(output, 'positions.json'), JSON.stringify(report, null, 2))
