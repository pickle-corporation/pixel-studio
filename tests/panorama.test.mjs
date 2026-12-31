import { locomotion, project } from '../examples/forest/locomotion.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadProject } from '../core/project.mjs'
import { makePanorama } from '../core/panorama.mjs'
import { walk } from '../core/models/walker.mjs'
import { decodeRGBA, encodeRGBA } from '../core/png.mjs'
import { hash, snapshot } from '../core/io.mjs'

const root = 'examples/forest'
const a = snapshot(root).parse('scenes/forest.json')
test('The forest preserves five layers and 352 projected poses', () => {
  const { project, inputs } = loadProject(root)
  assert.equal(Object.keys(inputs).length, 12)
  const [scene] = project.assets
  const [v] = scene.variants
  assert.deepEqual(
    v.layers.map((l) => l.name),
    ['Horizon', 'Road', 'Street lamp', 'Oaks', 'Undergrowth'],
  )
  assert.equal(
    hash(Buffer.from(v.png, 'base64')),
    '6b81354c3b0e744867bb8e07952cd9310bccda3fdc07d697f0b0921b9a7eee41',
  )
  const frames = v.clips[0].frames
  assert.equal(frames.length, 352)
  assert.equal(
    frames.reduce((t, f) => t + f.ms, 0),
    12320,
  )
  for (const [i, f] of frames.entries()) {
    assert.deepEqual(f.points.light, scene.panorama.studies[0].lights[i])
    assert.deepEqual(f.pivot, [40, 81])
    assert.ok([1, 2].includes(f.contacts.length))
    if (i) assert.ok(f.position.scale < frames[i - 1].position.scale)
    assert.equal(f.x, (i % 22) * 80)
    assert.equal(f.y, Math.floor(i / 22) * 88)
  }
})
test('Rowan keeps a light source on the lantern through all 352 poses', () => {
  const scene = loadProject(root).project.assets[0]
  const studies = scene.panorama.studies
  assert.deepEqual(
    studies.map((s) => s.id),
    ['b'],
  )
  const unique = new Set()
  for (const study of studies) {
    const { pixels, width, height } = decodeRGBA(Buffer.from(study.png, 'base64'), study.id)
    assert.deepEqual([width, height], [1760, 1408])
    unique.add(hash(pixels))
    assert.equal(study.previous, undefined)
    for (const [index, f] of scene.variants[0].clips[0].frames.entries()) {
      const [u, v] = study.lights[index]
      const k = ((f.y + v) * width + f.x + u) * 4
      assert.ok(pixels[k + 3] === 255 && pixels[k] > 190 && u > 40, study.id + ' · ' + index)
    }
  }
  assert.equal(unique.size, 1)
})
test('Rowan shifts weight and carries the lantern over 26 steps', () => {
  const poses = locomotion(a.panorama.route)
  const { frames } = walk(a.panorama.route)
  const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]))
  const steps = [0, 0],
    swings = [[], []],
    planted = []
  assert.equal(poses.length, 352)
  for (const [i, { limbs, lamp, pitch }] of poses.entries()) {
    assert.ok(limbs.some((l) => l.contact))
    assert.ok(limbs[0].ankle[0] < limbs[1].ankle[0])
    assert.ok(Math.abs(distance(lamp, limbs[1].hand) - 10) < 1e-6)
    for (const [j, l] of limbs.entries()) {
      if (l.phase < (poses[i - 1]?.limbs[j].phase ?? 0.5)) steps[j]++
      assert.ok(Math.abs(distance(l.hip, l.knee) - 18.3) < 1e-6)
      assert.ok(Math.abs(distance(l.knee, l.ankle) - 18.3) < 1e-6)
      swings[j].push(l.hand[2] - l.shoulder[2])
      if (!l.contact) {
        planted[j] = null
        continue
      }
      const pivot = l.roll > 0 ? 'toe' : 'heel'
      assert.ok(Math.abs(l[pivot][1]) < 1e-6)
      const [x, y] = project(l[pivot], pitch)
      const p = frames[i].position
      const point = [p.x + (x - 40) * p.scale, p.y + (y - 81) * p.scale]
      if (planted[j]?.pivot === pivot) assert.ok(distance(point, planted[j].point) < 1.6)
      else planted[j] = { pivot, point }
    }
  }
  assert.deepEqual(steps, [13, 13])
  assert.equal(poses.filter((m) => m.limbs.every((l) => l.contact)).length, 68)
  const span = (s) => Math.max(...s) - Math.min(...s)
  assert.ok(span(swings[0]) > 1.5 * span(swings[1]))
})
test('Changing the path updates foot placement and preserves cadence', () => {
  const { frames } = walk({ ...a.panorama.route, shift: 270, cycles: 12 })
  assert.equal(frames.length, 384)
  assert.deepEqual(frames[0].position, { x: 799, y: 811, scale: 2.72 })
  assert.ok(frames.at(-1).position.x < 1100)
  assert.ok(frames.every((f) => f.ms === 35))
})
test('Panorama checks cover layers, motion and camera margins', () => {
  const png = (width, height) =>
    encodeRGBA({ width, height, pixels: Buffer.alloc(width * height * 4) })
  const image = png(480, 240),
    small = png(480, 224)
  const run = (changes = {}, read = () => image) =>
    makePanorama(
      { read },
      {
        ...a,
        size: [400, 210],
        panorama: {
          ...a.panorama,
          comparison: undefined,
          route: validRoute,
          camera: 24,
          light: [100, 100],
          moon: 280,
          ...changes,
        },
      },
    )
  const validRoute = {
    ...a.panorama.route,
    start: [240, 190],
    horizon: 80,
    scale: 1,
    shift: 30,
    bend: 10,
  }
  assert.throws(() => run({ route: validRoute }), /Invalid walk/i)
  assert.throws(() => run({ layers: a.panorama.layers.slice(1) }), /Five distinct layers/i)
  assert.throws(
    () => run({}, (file) => (file === a.panorama.surface ? small : image)),
    /dimensions/i,
  )
  assert.throws(() => run({ camera: 100 }), /margin/i)
  assert.throws(() => run({ light: [-1, 45] }), /Light/i)
  assert.throws(() => run({ route: { ...validRoute, cycles: 0 } }), /route/i)
  assert.throws(
    () =>
      run({ route: { ...a.panorama.route, start: [240, 160], horizon: 80, scale: 1, shift: 410 } }),
    /out of bounds/i,
  )
})
