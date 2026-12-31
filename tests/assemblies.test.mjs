import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadProject, setMode } from '../core/project.mjs'
import { build, verify } from '../core/build.mjs'
import { hash } from '../core/io.mjs'
import { decodeRGBA, encodeRGBA } from '../core/png.mjs'
import { isometric } from '../core/isometric.mjs'

const source = fileURLToPath(new URL('../examples/compass/', import.meta.url))
const read = (f) => JSON.parse(fs.readFileSync(f))
const save = (f, o) => fs.writeFileSync(f, JSON.stringify(o))
const post = 'assets/objects/mailbox.json'
function copy(t) {
  const dir = fs.mkdtempSync(path.resolve('.test-v53-')) + '/'
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  for (const item of ['assets', 'sources', 'studio.json'])
    fs.cpSync(source + item, dir + item, { recursive: true })
  return dir
}
test('The Compass · volume, door and cutaway', (t) => {
  const dir = copy(t)
  const report = build(dir)
  assert.deepEqual(report, verify(dir))
  const id = 'volume'
  const target = dir + 'reviews/buildings/compass/' + id + '/'
  const metadata = read(target + 'sheet.json')
  const sheet = decodeRGBA(fs.readFileSync(target + metadata.image), metadata.image)
  assert.deepEqual([sheet.width, sheet.height], [896, 1792])
  assert.equal(hash(sheet.pixels), 'bedb5ae742a2dbb3e1a60573e764ed5477d01a1629bb91ed4bec25a38fb8e70e')
  assert.equal(metadata.checks.length, 12)
  for (const c of metadata.checks) {
    assert.equal(c.changed.length, 1)
    assert.equal(c.pixels > 0, true)
    assert.equal(c.from ^ (1 << metadata.controls.findIndex((k) => k.id === c.control)), c.to)
  }
  for (const c of metadata.clips) for (const f of c.frames) assert.deepEqual(f.pivot, [112, 208])
  const byName = (name) => metadata.clips.find((c) => c.id === name).frames
  assert.equal(byName('inside').length, 1)
  assert.equal(metadata.transitions.length, 4)
  for (const t of metadata.transitions) {
    const frames = byName(t.clip)
    assert.deepEqual(
      frames.map((f) => f.angle),
      [0, 7, 23, 45, 67, 83, 90],
    )
    assert.ok(frames.every((f) => f.ms === 80))
    for (const [i, state] of [
      [0, t.from],
      [6, t.to],
    ]) {
      const pose = metadata.clips[state].frames[0]
      assert.deepEqual([frames[i].x, frames[i].y], [pose.x, pose.y])
    }
  }
  const flag = dir + 'reviews/objects/mailbox/volume/layers/flag.png'
  fs.appendFileSync(flag, '!')
  assert.throws(() => verify(dir), /Sprite mismatch/i)
  assert.deepEqual(build(dir), report)
})
// Exercise optional layer support with a small generated fixture.
function addLayers(dir) {
  const a = read(dir + post)
  fs.mkdirSync(dir + 'sources/layers')
  const files = [0, 1, 2].map((n) => {
    const pixels = Buffer.alloc(96 * 96 * 4)
    pixels.writeUInt32BE(0xffffffff, 4 * (96 + n))
    const file = 'sources/layers/' + n + '.png'
    fs.writeFileSync(dir + file, encodeRGBA({ width: 96, height: 96, pixels }))
    return file
  })
  a.assembly.layers = [
    { id: 'body', title: 'Body', files: [files[0]] },
    { id: 'flag', title: 'Flag', control: 'mail', files: files.slice(1) },
  ]
  a.assembly.mode = 'both'
  save(dir + post, a)
}
test('A project can still supply layers and volume', (t) => {
  const dir = copy(t)
  addLayers(dir)
  assert.deepEqual(
    loadProject(dir).project.assets[1].variants.map((v) => v.id),
    ['layers', 'volume'],
  )
  setMode(dir, 'mailbox', 'layers')
  const report = build(dir)
  assert.deepEqual(report, verify(dir))
  assert.ok(report.sprites['reviews/objects/mailbox/layers/layers/flag.png'])
})
test('The gallery ships only volume models', (t) => {
  const dir = copy(t)
  const mode = 'volume'
  const previous = fs.readFileSync(dir + post)
  assert.throws(() => setMode(dir, 'mailbox', 'both'), /list/i)
  assert.ok(fs.readFileSync(dir + post).equals(previous))
  const { assets } = loadProject(dir).project
  assert.deepEqual(
    assets.map((a) => a.variants.map((v) => v.id)),
    [[mode], [mode]],
  )
  const v = assets[1].variants[0]
  assert.deepEqual(v.checks[0].changed, ['flag'])
  assert.ok(v.checks[0].pixels > 0)
  const r = build(dir)
  assert.deepEqual(verify(dir), r)
  assert.ok(Object.keys(r.sprites).every((f) => f.includes('/' + mode + '/')))
})
test('Buildings reject external dependencies, invalid commands and hidden actions', (t) => {
  const dir = copy(t)
  const doc = read(dir + 'studio.json')
  doc.resources = [post]
  save(dir + 'studio.json', doc)
  addLayers(dir)
  const a = read(dir + post)
  for (const [edit, pattern] of [
    [(s) => (s.mode = 'auto'), /mode/i],
    [(s) => (s.layers[1].files[1] = s.layers[1].files[0]), /invisible/i],
    [(s) => (s.layers[1].control = 'broken'), /control/i],
    [(s) => (s.layers[0].files[0] = 'sources/layers/../../outside.png'), /Forbidden path/i],
    [(s) => (s.pivot = [100, 99]), /pivot/],
    [(s) => (s.initial = 2), /states/i],
  ]) {
    const b = structuredClone(a)
    edit(b.assembly)
    save(dir + post, b)
    assert.throws(() => loadProject(dir), pattern)
  }
  save(dir + post, a)
  const model = read(dir + a.assembly.volume)
  model.parts[0].boxes[0][0] = 200
  save(dir + a.assembly.volume, model)
  assert.throws(() => build(dir), /out of bounds/i)
  assert.ok(!fs.existsSync(dir + 'reviews/index.html'))
})
test('Back faces stay hidden regardless of draw order', () => {
  const ctx = isometric([32, 32], [16, 18])
  ctx.layer('front')
  ctx.face([3, 3, 7], [6, 0, 0], [0, 6, 0], '#ff0000')
  ctx.layer('back')
  ctx.face([0, 0, 4], [6, 0, 0], [0, 6, 0], '#00ff00')
  assert.ok(ctx.result.front.some(Boolean))
  assert.ok(!ctx.result.back.some(Boolean))
})
