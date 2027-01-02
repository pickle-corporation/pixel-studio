import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { playPlan, resolvePlay } from '../exporters/play/plan.mjs'
import { play } from '../exporters/play/index.mjs'
import { decodeImage } from '../core/png.mjs'
import { hash } from '../core/io.mjs'
import { artRequests } from '../core/art-requests.mjs'
const prompt = 'L’éclaireuse dans la serre aux papillons'
test('Only sprite requests describe the game-scale silhouette and pixel budget', () => {
  const story = 'A lantern in a cape leads a moth through a flooded city'
  const combat = { groups: [{ name: 'fog' }, { name: 'cloud', boss: true }] }
  const heights = { rest: 83, contact: 83, passing: 83, opposite: 83, poses: 40, enemy: 42, enemy2: 84 }
  for (const mode of ['free', 'platformer']) {
    for (const { id, request, reference } of artRequests(story, mode, combat)) {
      if (!heights[id]) {
        assert.doesNotMatch(request.prompt, /pixels tall/)
        continue
      }
      assert.ok(request.prompt.includes(`${heights[id]} pixels tall`), id)
      assert.match(request.prompt, /shared palette/i)
      if (!id.startsWith('enemy')) assert.match(request.prompt, /object.*silhouette/i)
      if (['contact', 'passing', 'opposite'].includes(id)) assert.equal(reference, 'rest')
    }
  }
})
test('The setting determines the layout, with no compulsory route or preset art', () => {
  for (const [text, layout] of [
    ['Une taverne', 'room'],
    ['A desert arena', 'plaza'],
    ['An orbital laboratory', 'free'],
    ['Un pont', 'passage'],
  ]) {
    const plan = playPlan(text)
    assert.equal(plan.layout, layout)
    assert.equal(plan.land, null)
    assert.doesNotMatch(plan.art.land, /35% height/)
    assert.match(plan.art.views, /eight full-body views/)
    assert.equal(plan.actor, null)
  }
  const field = {
    bounds: [
      [50, 120, 490],
      [900, 150, 470],
    ],
    spawn: [250, 277],
    walls: [
      [
        [222, 173],
        [360, 177],
        [250, 350],
      ],
    ],
  }
  assert.throws(() => resolvePlay(prompt, { field }), /spawn/)
  field.spawn = [450, 412]
  assert.equal(resolvePlay(prompt, { field }).walls.length, 1)
  assert.throws(() => resolvePlay(prompt, { field, doors: [{ at: [250, 277], radius: 19 }] }), /door/)
  assert.throws(() => resolvePlay(prompt, { landscape: 'interior.png' }), /Fit/)
  assert.throws(() => resolvePlay(prompt, { costume: 'hero.png' }), /views/)
})
test('Navigation errors and bad assets leave no partial project', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'play-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const config = join(dir, 'a.json'),
    out = join(dir, 'game')
  for (const [entry, error] of [
    [{ doors: [{ at: [300, 320], radius: 23, to: 'missing' }] }, /unknown door/],
    [{ views: '../bad.png' }, /Forbidden/],
  ]) {
    writeFileSync(config, JSON.stringify(entry))
    assert.throws(() => play(out, prompt, config), error)
    assert.ok(!existsSync(out))
  }
})
test('Godot and Unity receive 24 distinct clips, two moving planes and shared light maps', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'play-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const root = play(join(dir, 'world'), prompt)
  const read = (key, suffix = '.png') => {
    const gd = readFileSync(join(root, 'Godot', key + suffix))
    assert.ok(
      gd.equals(
        readFileSync(
          join(
            root,
            'Unity/Assets/PixelStudio/Resources/Crossing',
            key + (suffix === '.png' ? '.bytes' : suffix),
          ),
        ),
      ),
    )
    return gd
  }
  const {
    scenes: [s],
  } = JSON.parse(read('scenes', '.json'))
  assert.equal(s.lux.length, 60 * 34)
  assert.ok(s.lux.every(Number.isFinite))
  assert.notDeepEqual(s.windLux, s.lux)
  assert.equal(new Set(s.layers.filter((l) => l.depth === 9999).map((l) => l.parallax)).size, 2)
  for (const l of s.layers) read(l.file)
  const clips = new Set()
  for (let gait = 0; gait < 3; gait++) {
    const { pixels, width, height } = decodeImage(read(s.sprite + gait), 'sheet')
    assert.equal(width, 160 * 24)
    assert.equal(height, 160 * 8)
    for (let row = 0; row < 8; row++) {
      const strip = pixels.subarray(row * 160 * width * 4, (row + 1) * 160 * width * 4)
      clips.add(hash(strip))
      const frames = new Set()
      for (let frame = 0; frame < 24; frame++) {
        const parts = Array.from({ length: 160 }, (_, y) =>
          strip.subarray((y * width + 160 * frame) * 4, (y * width + 160 * (frame + 1)) * 4),
        )
        const pic = Buffer.concat(parts)
        assert.ok(pic.some((v, i) => i % 4 === 3 && v > 240))
        frames.add(hash(pic))
      }
      assert.ok(frames.size > 12)
    }
  }
  assert.equal(clips.size, 24)
})
