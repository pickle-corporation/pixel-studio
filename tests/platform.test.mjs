import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync, existsSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { playPlan } from '../exporters/play/plan.mjs'
import { play } from '../exporters/play/index.mjs'
import { course } from '../exporters/platform/plan.mjs'
import { designCharacter } from '../core/models/brief.mjs'
import { decodeImage } from '../core/png.mjs'

const prompt =
  'Une petite salamandre de feu explore une immense forge suspendue au-dessus d’un volcan. Plateformer en vue de côté, engrenages géants, chaînes oscillantes, plateformes mobiles et cascades de lave.'
const snow =
  'Un petit robot traverse un col enneigé, jeu de plateformes en vue de côté avec des plateformes mobiles, sans engrenages ni chaînes.'
function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), 'platform-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}
const read = (dir, key) => readFileSync(join(dir, key))
const world = (dir) => JSON.parse(read(dir, 'Godot/world.txt'))
const cli = (...args) =>
  execFileSync(process.execPath, [fileURLToPath(new URL('../studio.mjs', import.meta.url)), ...args])
test('An action verb does not select a human or change a quadruped into one', () => {
  assert.throws(() => designCharacter('Une limace explore le désert'), /Original anatomy/)
  assert.equal(designCharacter('Une exploratrice').head, 'human')
  const plan = JSON.parse(cli('play-plan', prompt))
  assert.equal(plan.layout, 'platformer')
  assert.equal(plan.actor, 'salamander')
  assert.equal(plan.land, 'caldera')
  assert.equal(plan.art.atlas, null)
  assert.deepEqual(
    JSON.parse(cli('study-cast', prompt)).library.map((x) => x.code),
    ['M53', 'M02', 'M34', 'M19'],
  )
  assert.equal(playPlan('Un robot sur une plateforme au milieu du marché').land, null)
  assert.equal(playPlan('A newt in a volcanic forge, side-scrolling platformer').actor, 'salamander')
})
test('One prompt produces the same six side-view clips in cast, Godot and Unity', (t) => {
  const dir = scratch(t),
    out = join(dir, 'level'),
    actor = join(dir, 'actor')
  cli('play', out, prompt)
  cli('cast', actor, 'flint', prompt)
  const res = 'Unity/Assets/PixelStudio/Resources/Crossing/'
  const data = world(out)
  assert.deepEqual(JSON.parse(read(out, res + 'world.json')), data)
  assert.equal(data.platforms.filter((p) => p.hz).length, 4)
  assert.ok(data.chains.length && data.gears.length && data.falls.length)
  for (const name of readdirSync(join(out, 'Godot')).filter((x) => x.endsWith('.png'))) {
    assert.ok(read(out, 'Godot/' + name).equals(read(out, res + name.replace('.png', '.bytes'))))
  }
  const sheet = read(out, 'Godot/hero.png')
  assert.ok(sheet.equals(read(actor, 'reviews/characters/flint/sheet.png')))
  const { width, height, pixels } = decodeImage(sheet, 'hero')
  assert.deepEqual([width, height], [1280, 336])
  for (let row = 0; row < 6; row++)
    for (let f = 0; f < 16; f++) {
      let coverage = 0
      for (let y = 0; y < 56; y++)
        for (let x = 0; x < 80; x++) if (pixels[4 * ((row * 56 + y) * width + 80 * f + x) + 3]) coverage++
      assert.ok(coverage > 180)
    }
  assert.throws(() => play(out, prompt), /fresh/)
})
test('Switch actor, course, weather and exclusions without modifying either exported project', (t) => {
  const dir = scratch(t)
  const cold = play(join(dir, 'snow'), snow),
    hot = play(join(dir, 'forge'), prompt)
  cli('cast', join(dir, 'robot'), 'frost', snow)
  assert.ok(read(dir, 'robot/reviews/characters/frost/sheet.png').equals(read(cold, 'Godot/hero.png')))
  const data = world(cold)
  assert.equal(playPlan(snow).actor, 'robot')
  assert.ok(data.snow && !data.hot && data.mobile)
  assert.ok(!data.chains.length && !data.gears.length && !data.falls.length)
  assert.notDeepEqual(data.platforms, world(hot).platforms)
  for (const name of ['hero', 'panorama'])
    assert.ok(!read(cold, 'Godot/' + name + '.png').equals(read(hot, 'Godot/' + name + '.png')))
  const other = 'Short platformer with a jellyfish on the moon'
  const out = join(dir, 'other'),
    file = join(dir, 'options.json')
  assert.throws(() => play(out, other), /panorama/)
  writeFileSync(file, JSON.stringify({ landscape: '../art.png' }))
  assert.throws(() => play(out, other, file), /Forbidden/)
  assert.ok(!existsSync(out))
  writeFileSync(file, JSON.stringify({ landscape: 'snow/Godot/panorama.png', sheet: 'forge/Godot/hero.png' }))
  play(out, other, file)
  assert.equal(world(out).platforms.length, 7)
  assert.ok(world(out).platforms.every((p) => !p.hz))
})
test('Procedural jumps fit the flight envelope even at opposite extremes of travel', () => {
  for (const count of [7, 11, 15])
    for (let seed = 1; seed < 512; seed++) {
      const { platforms, checkpoint } = course({ count, seed, mobile: true })
      for (const i of [0, checkpoint, count - 1]) assert.equal(platforms[i].hz, 0)
      for (let i = 1; i < count; i++) {
        const a = platforms[i - 1],
          b = platforms[i]
        const climb = a.y - b.y + a.dy + b.dy
        const gap = b.x - a.x - a.w + a.dx + b.dx
        const range = 192 * (0.35 + Math.sqrt((2 * (72 - climb)) / 2115.9184))
        assert.ok(gap + 13 <= range, 'unreachable platform ' + i)
      }
    }
})
for (const [id, story] of [
  ['forge', prompt],
  ['snow', snow],
])
  test('Godot plays every jump at 60 Hz: ' + id, { skip: !process.env.PIXEL_GODOT }, (t) => {
    const dir = scratch(t),
      project = play(join(dir, 'game'), story)
    const output = execFileSync(
      process.env.PIXEL_GODOT,
      [
        '--headless',
        '--path',
        join(project, 'Godot'),
        '--quit-after',
        '10',
        '--log-file',
        join(dir, 'engine.log'),
      ],
      { env: { ...process.env, PIXEL_CAPTURE: dir, PIXEL_LOG: '1' }, encoding: 'utf8', timeout: 30000 },
    )
    assert.match(output, /END .* 0 true/)
    const rows = read(dir, 'positions.csv')
      .toString()
      .trim()
      .split('\n')
      .map((r) => Number(r.split(',')[3]))
    assert.deepEqual(
      [...new Set(rows.filter((i) => i >= 0))],
      world(project).platforms.map((_, i) => i),
    )
  })
