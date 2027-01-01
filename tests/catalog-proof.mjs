// Compare every unmodified effect with upstream's renderFrames(...).clear.
import { effectPlan, exportEffects } from '../core/scene-effects.mjs'
import { decodeImage } from '../core/png.mjs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import library from '../adapters/pixelfx/catalog.cjs'
import { effectRuntime } from '../core/effect-runtime.mjs'
import { catalogRuntime } from '../core/catalog-runtime.mjs'
const reference = JSON.parse(readFileSync(new URL('../adapters/pixelfx/reference.json', import.meta.url)))
const runtime = effectRuntime(null, catalogRuntime(library, reference))
const entries = runtime.definitions.filter((d) => d.catalog)
assert.equal(entries.length, 244)
assert.equal(new Set(entries.map((e) => e.category)).size, 21)
let count = 0
const failed = []
for (const d of entries) {
  const seq = runtime.generate('pixelfx', d.index)
  const { meta } = library.effects[d.key]
  assert.deepEqual([seq.w, seq.h], meta.size)
  assert.deepEqual([seq.x, seq.y], meta.origin)
  assert.equal(seq.loop, meta.loop)
  assert.equal(seq.n, reference[d.key].frames)
  const firstView = seq.frames[d.best]
  assert(
    firstView.some((v, i) => i % 4 === 3 && v > 0),
    d.key,
  )
  assert(seq.stops.every((stop, i, all) => i === 0 || stop > all[i - 1]))
  const hash = createHash('sha256')
  for (const bytes of seq.frames) {
    hash.update(bytes)
    count++
  }
  if (hash.digest('hex') !== reference[d.key].sha256) failed.push(d.key)
  if (d.slot % 25 === 0) console.log(d.slot, d.key)
}
console.log(count, 'frames')
assert.equal(count, 22045)
assert.deepEqual(failed, [])

const canvas = { width: 80, height: 56, pixels: Buffer.alloc(80 * 56 * 4, 0xff) }
let exported = 0
for (const entry of entries) {
  const cues = effectPlan(entry.key, { controller: 'platformer', rules: [] })
  let image
  const [clip] = exportEffects(cues, canvas, canvas, true, (_, bytes) => {
    image = decodeImage(bytes, entry.key, 16000000)
  })
  assert.equal(clip.preset, entry.key)
  assert.equal(image.width, clip.w * clip.cols)
  assert.equal(image.height, clip.h * Math.ceil(clip.frames / clip.cols))
  assert.ok(
    image.pixels.some((v, i) => i % 4 === 3 && v > 0),
    entry.key,
  )
  exported += clip.frames
}
console.log(entries.length, 'playable atlases,', exported, 'frames')
