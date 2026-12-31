import test from 'node:test'
import assert from 'node:assert/strict'
import { loadProject } from '../core/project.mjs'
import { volumeRuntime } from '../core/volume-runtime.mjs'
import { makeVolume, volumeScript } from '../core/volumes.mjs'
import { hash, snapshot } from '../core/io.mjs'
import { decodeRGBA } from '../core/png.mjs'
import ply from '../adapters/ply2d/ply2d.cjs'

const root = 'examples/chest'
const docs = snapshot(root)
const asset = docs.parse('assets/objects/chest.json')
const model = docs.parse(asset.volume.model)
const materials = docs.parse(asset.volume.finish.file)
const pack = docs.parse('sources/volumes/chest.spritekiln.json')
const input = (model, pack) => ({ parse: (key) => (key === asset.volume.model ? model : pack) })

// SHA-256 of decoded P6 atlas pixels, C, D and B respectively.
const expected = {
  ply2d: 'aff6a128ab41ae6b87b229180af014a6691a120438bfcd993af6f859efb8d049',
  painted: '78275f348e956152abba9d32b597475f3a05780e61838ae1201943eb4cdb50cd',
  spritekiln: '19602ae48293af8d51e70a60ff36c5d0553bee7c040924b6813334de1652cc73',
}
test('Chest preserves all three atlases and their pivots', () => {
  const [a] = loadProject(root).project.assets
  assert.deepEqual(
    a.variants.map((v) => v.id),
    Object.keys(expected),
  )
  for (const v of a.variants) {
    const { width, height, pixels } = decodeRGBA(Buffer.from(v.png, 'base64'), v.id)
    assert.deepEqual([width, height], [768, 1536])
    assert.equal(hash(pixels), expected[v.id])
    assert.equal(v.clips.length, 18)
    const frames = v.clips.flatMap((c) => c.frames)
    assert.equal(frames.length, 128)
    assert.equal(new Set(frames.map((f) => f.yaw + '-' + f.angle)).size, 56)
    for (const [i, f] of frames.entries()) {
      assert.deepEqual(f.pivot, [48, 76])
      assert.equal(f.ms, i < 16 ? 240 : 80)
      assert.equal(f.y * 8 + f.x, i * 96)
    }
    for (let i = 0; i < 8; i++) {
      const open = v.clips[2 + i * 2],
        close = v.clips[3 + i * 2]
      assert.deepEqual(
        open.frames.map((f) => f.angle),
        model.steps,
      )
      assert.deepEqual(
        close.frames.map((f) => f.angle),
        model.steps.toReversed(),
      )
      assert.ok([...open.frames, ...close.frames].every((f) => f.yaw === i * 45))
    }
  }
})
test('Finishing preserves the silhouette and masks between keyframes', () => {
  const r = volumeRuntime(ply, model, materials)
  for (let yaw = 0; yaw < 360; yaw++) {
    const angle = yaw % 85
    const [a, ai] = r.draw(yaw, angle),
      [b, bi] = r.draw(yaw, angle, true)
    assert.ok(Buffer.from(ai).equals(Buffer.from(bi)))
    for (let i = 3; i < a.length; i += 4) if (a[i] !== b[i]) assert.fail('alpha ' + yaw)
  }
})
test('Static objects default to ply2d without a pack or textures', () => {
  const m = {
    size: 32,
    origin: [16, 20],
    hinge: [0, 0, 0],
    steps: [0],
    parts: ['Box'],
    colors: { wood: 'd5a976' },
    blocks: [{ part: 'Box', lo: [-6, -6, 0], hi: [6, 6, 9], color: 'wood' }],
  }
  const a = { ...asset, size: [32, 32], volume: { model: asset.volume.model } }
  const result = makeVolume(input(m), a)
  assert.deepEqual(
    result.variants.map((v) => v.id),
    ['ply2d'],
  )
  assert.equal(result.variants[0].clips.length, 1)
  assert.equal(result.variants[0].clips[0].frames.length, 8)
  assert.throws(() => makeVolume(input({ ...m, steps: [0, 40] }), a), /joint/i)
  assert.throws(() => makeVolume(input({ ...m, origin: [16, 4] }), a), /clipped/i)
})
test('SpriteKiln produces a self-contained, verified pack', () => {
  const a = { ...asset, volume: { engine: 'spritekiln', model: asset.volume.model } }
  const result = makeVolume(input(model, pack), a)
  assert.deepEqual(
    result.variants.map((v) => v.id),
    ['spritekiln'],
  )
  assert.equal(volumeScript([result]), '')
  assert.throws(() => makeVolume(input({ ...model, origin: [48, 77] }, pack), a), /Model changed/i)
  assert.throws(() => makeVolume(input(model, { ...pack, sha256: 'bad' }), a), /corrupt/i)
  assert.throws(() => makeVolume(input(model, pack), { ...a, size: [32, 32] }), /format/i)
})
