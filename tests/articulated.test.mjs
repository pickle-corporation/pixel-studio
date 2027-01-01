import test from 'node:test'
import assert from 'node:assert/strict'
import { designCharacter } from '../core/models/brief.mjs'
import { paintPose, layers } from '../core/models/actor.mjs'
import { animalPose } from '../core/models/animal-rig.mjs'
import { castAsset, sceneActor } from '../core/cast.mjs'
import { directions } from '../core/motion.mjs'
import { decodeRGBA } from '../core/png.mjs'

const prompt = 'Une renarde rousse aviatrice, écharpe turquoise, yeux verts et veste bleu nuit'
const pilot = designCharacter(prompt)

test('Separate colours, explicit exclusions and recognisable silhouettes in both languages', () => {
  assert.partialDeepStrictEqual(pilot, {
    head: 'fox',
    ears: 'point',
    tail: 'brush',
    coat: '#354175',
    fur: '#ea7431',
    eyes: '#509e56',
    accent: '#149d9c',
    goggles: true,
    scarf: true,
  })
  const clean = designCharacter('A white rabbit in a red coat with blue eyes, no scarf, no goggles')
  assert.partialDeepStrictEqual(clean, {
    head: 'rabbit',
    fur: '#eee5cd',
    eyes: '#3977cb',
    coat: '#e3393e',
    outfit: 'coat',
    ears: 'long',
    tail: 'bob',
    goggles: false,
    scarf: false,
  })
  const simple = designCharacter('Une renarde aviatrice sans lunettes, sans écharpe, sans queue')
  assert.partialDeepStrictEqual(simple, { goggles: false, scarf: false, tail: 'none' })
  const pose = paintPose(simple, 's', 'idle', 0, 0)
  assert.ok(!pose.points.tail0)
  assert.notDeepEqual(pose.pixels, paintPose(pilot, 's', 'idle', 0, 0).pixels)
  assert.partialDeepStrictEqual(designCharacter('A red panda space pilot'), {
    head: 'panda',
    tail: 'striped',
    ears: 'round',
    outfit: 'armor',
  })
  assert.partialDeepStrictEqual(designCharacter('Un raton laveur gris en tunique verte'), {
    head: 'raccoon',
    outfit: 'tunic',
    coat: '#509e56',
    fur: '#85869a',
  })
})

test('All poses use the same leg lengths and the toes bend only off the ground', () => {
  let airborne = 0
  const length = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]))
  for (const [a, stride] of [
    ['walk', 52],
    ['run', 78],
    ['jump', 0],
  ])
    for (let i = 0; i < 16; i++) {
      const { p, feet } = animalPose(pilot, a, i / 16, 0, stride)
      for (const k of ['L', 'R']) {
        for (const [u, v, l] of [
          ['hip', 'knee', 16.5],
          ['knee', 'heel', 16],
          ['heel', 'toe', 10],
          ['toe', 'tip', 5.5],
          ['ear', 'earTip', 15],
        ])
          assert.ok(Math.abs(length(p[u + k], p[v + k]) - l) < 1e-6)
        if (feet.includes('toe' + k)) assert.equal(p['tip' + k][1], 1.9)
        else if (p['tip' + k][1] < p['toe' + k][1] - 1) airborne++
      }
    }
  assert.ok(airborne > 20)
})
test('Directional art fits the cell across tall ears, different outfits and gestures', () => {
  for (const brief of [
    'Grand et fier lapin sorcier',
    'A tall rabbit pilot',
    'Un loup en armure',
    'A black cat in a purple coat',
    'A stocky raccoon scout',
    'A silver-haired witch',
    'A red panda space pilot',
  ]) {
    const spec = designCharacter(brief)
    for (const d of directions)
      for (const a of ['jump', 'idle', 'wave', 'bow']) {
        const { points, pixels, owners } = paintPose(spec, d, a, 0.5, 0)
        assert.ok(points.kneeL && points.wristR && points.nose)
        assert.ok(owners.every((n) => n < layers.length))
        for (let x = 0; x < 128; x++)
          for (const p of [x, 127 * 128 + x, x * 128, x * 128 + 127])
            assert.equal(pixels[p * 4 + 3], 0, brief + ' ' + d + ' ' + a)
      }
  }
})
test('A hand-authored detail and nod keep the full joint rig across all directions', () => {
  const decorated = designCharacter(prompt, {
    parts: [{ at: 'crown', shape: [0, 0, 3, 3], fill: '#12ab34' }],
    motions: [
      {
        id: 'nod',
        ms: 80,
        loop: true,
        tracks: {
          head: [
            [0, 0, 0, 0],
            [0.5, 0, 6, 0.12],
            [1, 0, 0, 0],
          ],
        },
      },
    ],
  })
  for (const d of directions) {
    const f = paintPose(decorated, d, 'nod', 0.5, 0)
    assert.ok(f.points.earTipL)
    assert.notDeepEqual(f.points.head, paintPose(pilot, d, 'idle', 0.5, 0).points.head)
    assert.ok(f.pixels.includes(Buffer.from([0x12, 0xab, 0x34, 255])))
    assert.deepEqual(f.contacts, ['footL', 'footR'])
  }
})
test('A scene uses the standalone actor pixel for pixel, including its contacts', () => {
  const a = castAsset({ id: 'mika', title: 'Mika', size: [128, 128], cast: { prompt } })
  const sheet = a.variants[0],
    scene = sceneActor(pilot)
  assert.equal(sheet.timeline.frames.length, 704)
  assert.equal(sheet.clips.length, 48)
  assert.equal(sheet.timeline.parts.length, 5)
  assert.ok(a.rig.chains.some((c) => c.includes('heelR')))
  assert.deepEqual(scene.clips, sheet.clips.slice(0, 24))
  assert.ok(sheet.clips.every((c) => c.maxContactDriftPx <= Math.SQRT2 + 0.001))
  const decode = (s) => decodeRGBA(Buffer.from(s.png, 'base64')).pixels
  const pixels = decode(scene)
  assert.ok(decode(sheet).subarray(0, pixels.length).equals(pixels))
})
