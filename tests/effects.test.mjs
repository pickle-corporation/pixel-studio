import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import * as fs from 'node:fs'
import { loadProject, addVariant } from '../core/project.mjs'
import { build, verify, page } from '../core/build.mjs'
import { makeEffect } from '../core/effects.mjs'
import { effectRuntime } from '../core/effect-runtime.mjs'
import { decodeRGBA } from '../core/png.mjs'

// P5 fingerprints include native dimensions, pivot, frame stops and straight-alpha bytes.
const reference = {
  'smoke-studio': '60623adb3793ab25276f948bfdb62f551bfc58f9a1aaccc783f09dc15a85be06',
  'smoke-pixelfx': 'c020e50541e134a35d838eea3a28a948a28079e283dfa3efc80baf3d77d3450c',
  'rain-studio': '4e28d1e8914e4f3ef5c3724ce7f6573df2d60dc687f6a8fdc7c7e3e752a13bb5',
  'rain-pixelfx': '769aa78d74594a648296f5bca80733123ad944388fbb4fc64c6a94f088dd2768',
  'sparks-studio': '63c08730818e83ee091eaf5d72e147df43a36a552feb80ff4fdb816aa909772b',
  'sparks-pixelfx': '26a92ade5ca8114b34fd92311fee9c86c084b5d343b7a47a781538e0e2f7425c',
  'impact-studio': '2d7d7167e0e4091471ff2fcfc04357d2421cb45e646913b6199e93974e523926',
  'impact-pixelfx': 'be1f8285010471c7972199336e2186cc41c78d38f04a0b69e9587c1e1e96c7ca',
  'arcane-studio': 'f6b7a498e537e031b985770ff640dc3cf8fb6337f5f57b6a2ed4845b80436e22',
  'arcane-pixelfx': '3d44b92eea0c23c45779ee5b43755b49dc96fdd275dca20ceae7ea866b662ac0',
}
// Node 22.15 rounds a few blended RGB channels one level differently.
// Both reference sets preserve all alpha values, frame stops and pivots.
const node22 = {
  'impact-pixelfx': '93ad486a6c75e5657147f9e8454ce8c2ccefd7a40f0509875aaa8642d480d9e9',
  'smoke-pixelfx': '015a0429b77cc3b2366697e1fd023cd1592f29ac42c8814f592c62eb5d0c55dd',
}
test('Harbor effects preserve all 512 frames and their timing', () => {
  const { project } = loadProject('examples/effects')
  const seen = []
  let count = 0
  for (const a of project.assets) {
    const [w, h] = a.size
    for (const v of a.variants) {
      const key = a.id + '-' + v.id
      const { width, pixels } = decodeRGBA(Buffer.from(v.png, 'base64'), key)
      const { loop, frames } = v.clips[0]
      const stops = [0]
      for (const f of frames) stops.push(stops.at(-1) + f.ms)
      const hash = createHash('sha256').update(JSON.stringify([w, h, ...frames[0].pivot, stops]))
      for (const f of frames) {
        count++
        for (let i = 0; i < h; i++) {
          const p = ((f.y + i) * width + f.x) * 4
          const row = pixels.subarray(p, p + w * 4)
          if (!loop && f === frames.at(-1)) assert(!row.some(Boolean))
          hash.update(row)
        }
      }
      assert.equal(loop, a.id === 'rain')
      const actual = hash.digest('hex')
      if (!process.versions.node.startsWith('22.') || actual !== node22[key])
        assert.equal(actual, reference[key], key)
      seen.push(key)
    }
  }
  assert.equal(count, 512)
  assert.deepEqual(seen.sort(), Object.keys(reference).sort())
})
const spark = {
  id: 'jet',
  kind: 'effects',
  title: 'Jet',
  size: [224, 144],
  effect: { preset: 'sparks' },
}
test('Effects use the built-in renderer by default and support an optional catalog', () => {
  const a = makeEffect(spark)
  assert.deepEqual(
    a.variants.map((v) => v.id),
    ['studio'],
  )
  assert(!page('review', { assets: [a] }).includes('Copyright (c) 2026 Patch'))
  const b = makeEffect({
    ...spark,
    effect: { preset: 'sparks', engine: 'pixelfx', settings: { scale: 50, ms: 777 } },
  })
  assert.deepEqual(
    b.variants.map((v) => v.id),
    ['pixelfx'],
  )
  assert.deepEqual(b.size, [112, 72])
  assert.deepEqual(b.variants[0].clips[0].frames[0].pivot, [34, 52])
  assert.equal(
    b.variants[0].clips[0].frames.reduce((n, f) => n + f.ms, 0),
    777,
  )
  assert(page('review', { assets: [b] }).includes('Copyright (c) 2026 Patch'))
})
test('Invalid effect settings fail before rendering', () => {
  for (const bad of [
    { preset: 'bad' },
    { engine: 'bad' },
    { settings: { seed: 0 } },
    { settings: { color: 'red' } },
    { settings: { ms: 1.5 } },
    { settings: { power: 176 } },
    { settings: { scale: 0 } },
    { settings: { typo: 1 } },
  ])
    assert.throws(() => makeEffect({ ...spark, effect: { ...spark.effect, ...bad } }))
  assert.throws(() => makeEffect({ ...spark, size: [1, 1] }))
  assert.throws(() => makeEffect({ ...spark, variants: [] }))
})
test('Effects respect seed, palette, intensity, scale, duration and playback timing', () => {
  const r = effectRuntime(),
    opts = r.defaults(2)
  const render = (changes) => r.generate('studio', 2, { ...opts, ...changes })
  const base = render({})
  const retimed = render({ ms: 987 })
  assert.deepEqual(base.frames, retimed.frames)
  for (let i = 0; i < base.n; i++) assert.equal(r.indexAt(retimed, retimed.stops[i]), i)
  for (const change of [{ color: '#123456' }, { seed: 44 }, { scale: 125 }, { power: 30 }])
    assert.notDeepEqual(base.frames, render(change).frames)
})
test('Effects verify exports and reject static variants', (t) => {
  const root = fs.mkdtempSync('.test-fx-')
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  fs.mkdirSync(root + '/assets/effects', { recursive: true })
  fs.writeFileSync(
    root + '/studio.json',
    JSON.stringify({ version: 5, title: 'Jet', resources: ['assets/effects/jet.json'] }),
  )
  fs.writeFileSync(root + '/assets/effects/jet.json', JSON.stringify(spark))
  assert.throws(() => addVariant(root, 'jet', 'foo', 'foo.png'), /renderers/i)
  const report = build(root)
  assert.equal(verify(root).sha256, report.sha256)
  const path = root + '/reviews/effects/jet/studio.aseprite'
  assert.equal(fs.readFileSync(path).readUInt16LE(4), 0xa5e0)
  fs.appendFileSync(path, '!')
  assert.throws(() => verify(root), /Sprite mismatch/i)
})

test('PixelFX catalog entries retain their pivot, loop and settings', () => {
  const a = {
    id: 'crystal',
    kind: 'effects',
    title: 'Crystal',
    size: [96, 100],
    effect: { preset: 'ice/ice-crystal', engine: 'pixelfx' },
  }
  const base = makeEffect(a)
  const clip = base.variants[0].clips[0]
  assert.equal(clip.id, 'ice-ice-crystal')
  assert.equal(clip.loop, true)
  assert.deepEqual(clip.frames[0].pivot, [48, 92])
  const adjusted = makeEffect({
    ...a,
    effect: { ...a.effect, settings: { ms: 777, color: '#78fa90', scale: 50 } },
  })
  assert.deepEqual(adjusted.size, [48, 50])
  assert.deepEqual(adjusted.variants[0].clips[0].frames[0].pivot, [24, 46])
  assert.equal(
    adjusted.variants[0].clips[0].frames.reduce((t, f) => t + f.ms, 0),
    777,
  )
  assert.throws(() => makeEffect({ ...a, effect: { ...a.effect, engine: 'both' } }), /catalog renderer/i)
  assert.throws(
    () => makeEffect({ ...a, effect: { ...a.effect, preset: 'ice/unknown' } }),
    /unknown/i,
  )
  assert.throws(
    () =>
      makeEffect({
        ...a,
        size: [320, 180],
        effect: { engine: 'pixelfx', preset: 'weather/aurora', settings: { ms: 250 } },
      }),
    /Duration/,
  )
})
