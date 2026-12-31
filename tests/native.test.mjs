import test from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadProject } from '../core/project.mjs'
import { hash } from '../core/io.mjs'
import { decodeRGBA, encodeRGBA } from '../core/png.mjs'
import { changes, merge } from '../core/retouch.mjs'
import { proof, residual } from '../exporters/panorama/proof.mjs'
import { nativeData, nativeExport } from '../exporters/panorama/index.mjs'

const root = 'examples/forest'
test('Aseprite edits merge, detect conflicts and support retries', () => {
  const image = (a, b) =>
    encodeRGBA({ width: 2, height: 1, pixels: Buffer.from([a, 0, 0, 255, b, 0, 0, 255]) })
  const patch = changes(image(1, 2), image(3, 2))
  assert.deepEqual(merge(image(1, 4), patch), image(3, 4))
  assert.deepEqual(merge(image(3, 4), patch), image(3, 4))
  assert.throws(() => merge(image(5, 2), patch), /conflict/i)
  assert.throws(() => merge(image(1, 2), { ...patch, width: 3 }), /incompatible/i)
})
test('Rowan uses only the approved walk', () => {
  const [scene] = loadProject(root).project.assets
  const { travel, maps } = nativeData(scene)
  assert.equal(travel.actor, 'b')
  assert.equal(travel.frames.length, 352)
  assert.deepEqual(maps[6], readFileSync(root + '/sources/walker/b-walk.png'))
  assert.equal(scene.panorama.studies.length, 1)
  assert.equal(scene.panorama.studies[0].preview, undefined)
  assert.equal(scene.variants[0].png, maps[6].toString('base64'))
})
test('Engine exports share textures and anchors and protect existing folders', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-native-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const dest = join(dir, 'local')
  nativeExport(root, 'forest', dest)
  const read = (name) => readFileSync(join(dest, name))
  const res = 'Unity/Assets/PixelStudio/Resources/PixelForest/'
  const travel = read('Godot/travel.json')
  assert.deepEqual(travel, read(res + 'travel.json'))
  for (const name of JSON.parse(travel).textures)
    assert.deepEqual(read('Godot/images/' + name + '.bin'), read(res + name + '.bytes'))
  assert.throws(() => nativeExport(root, 'forest', dest), { code: 'EEXIST' })
})
test('All ten engine captures rebuild within one RGB level', () => {
  const [scene] = loadProject(root).project.assets
  const data = proof(root, scene)
  assert.equal(data.shots.length, 5)
  for (const shot of data.shots) {
    const base = decodeRGBA(Buffer.from(shot.png, 'base64'), 'studio').pixels
    for (const k of ['godot', 'unity']) {
      const delta = gunzipSync(Buffer.from(shot[k].bytes, 'base64'))
      assert.equal(delta.length, base.length)
      for (let i = 0; i < base.length; i++) delta[i] += base[i]
      const metrics = residual(base, delta)
      assert.equal(metrics.pixels, shot[k].pixels)
      assert.equal(metrics.mean, shot[k].mean)
      assert.ok(metrics.max <= 1)
    }
  }
  scene.panorama.studies[0].lights[0][0]++
  assert.equal(proof(root, scene), undefined)
})
