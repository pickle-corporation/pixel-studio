// Maintainer tool. Run only on a trusted checkout of the pinned upstream revision.
// Rebuild thumbnails and reference fingerprints from the official sheet renderer.
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { encodeRGBA } from '../../core/png.mjs'

const root = resolve(process.argv[2])
const here = (name) => new URL(name, import.meta.url)
const revision = readFileSync(here('REVISION'), 'utf8').trim()
assert.equal(
  execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  revision,
)
const upstream = (file) => import(pathToFileURL(resolve(root, file)))
const { allIds, renderFrames } = await upstream('tools/lib/fxlib.mjs')
const { effects } = await upstream('src/fx/index.js')
assert.deepEqual(allIds().sort(), Object.keys(effects).sort())
const tile = [128, 86],
  columns = 16
const width = columns * tile[0],
  height = Math.ceil(allIds().length / columns) * tile[1]
const pixels = Buffer.alloc(width * height * 4)
const reference = {}
function thumbnail(id, slot) {
  const mod = effects[id]
  const { w, h, n, frames } = renderFrames({ mod, meta: mod.meta }, { bg: 'none' })
  const hash = createHash('sha256')
  let best = 0,
    score = -1,
    box
  for (const [j, { clear }] of frames.entries()) {
    hash.update(clear)
    let weight = 0,
      l = w,
      r = 0,
      t = h,
      b = 0
    for (let p = 0; p < clear.length; p += 4) {
      if (clear[p + 3] < 8) continue
      const x = (p >> 2) % w,
        y = Math.floor((p >> 2) / w)
      l = Math.min(l, x)
      r = Math.max(r, x)
      t = Math.min(t, y)
      b = Math.max(b, y)
      weight += clear[p + 3] * (32 + Math.max(clear[p], clear[p + 1], clear[p + 2]))
    }
    if (id.startsWith('transitions/')) weight = weight > 0 ? 1 / (1 + Math.abs(n * 0.49 - j)) : 0
    if (weight > score) {
      best = j
      score = weight
      box = [l, t, r, b]
    }
  }
  assert(score > 0, id + ' blank')
  const [l, t, r, b] = box
  const zoom = Math.min((tile[0] - 6) / (r - l + 1), (tile[1] - 6) / (b - t + 1), 4)
  const x0 = (slot % columns) * tile[0],
    y0 = Math.floor(slot / columns) * tile[1]
  const frame = frames[best].clear
  for (let y = 0; y < tile[1]; y++)
    for (let x = 0; x < tile[0]; x++) {
      const u = Math.round((l + r) * 0.5 + (x + 0.5 - tile[0] * 0.5) / zoom)
      const v = Math.round((t + b) * 0.5 + (y + 0.5 - tile[1] * 0.5) / zoom)
      if (u < 0 || u >= w || v < 0 || v >= h) continue
      const p = (u + v * w) * 4
      pixels.set(frame.subarray(p, p + 4), ((y0 + y) * width + x0 + x) * 4)
    }
  reference[id] = { slot, best, frames: n, sha256: hash.digest('hex') }
}
for (const [i, id] of Object.keys(effects).entries()) {
  thumbnail(id, i)
  if (i % 10 === 0) console.log(i, id)
}
writeFileSync(here('thumbnails.png'), encodeRGBA({ width, height, pixels }))
writeFileSync(here('reference.json'), JSON.stringify(reference, null, 2) + '\n')
