import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { init, loadProject } from '../core/project.mjs'
import { anchor, brief, collect, setStyle, validateStyle } from '../core/direction.mjs'
import { build, verify } from '../core/build.mjs'
import { decodeRGBA, encodeRGBA } from '../core/png.mjs'
import { sample, mapPalette, inspectSprite } from '../core/sprites.mjs'
import { json, hash } from '../core/io.mjs'

const series = fileURLToPath(new URL('../examples/outpost/', import.meta.url))
const style = JSON.parse(fs.readFileSync(series + 'art-direction/style.json', 'utf8'))
function setup(t) {
  const base = fs.mkdtempSync(path.join(process.cwd(), '.test-v51-'))
  t.after(() => fs.rmSync(base, { recursive: true, force: true }))
  const root = path.join(base, 'kit'),
    file = (p) => path.join(root, p)
  init(root, 'Kit')
  setStyle(root, series + 'art-direction/style.json')
  const raw = Buffer.alloc(10 * 10 * 4)
  for (let y = 2; y < 9; y++)
    for (let x = 3; x < 7; x++) raw.set([226, 98, 36, 255], (y * 10 + x) * 4)
  const input = path.join(base, 'sprite.png')
  fs.writeFileSync(input, encodeRGBA({ width: 10, height: 10, pixels: raw }))
  return { root, file, input, raw }
}
test('Style checks reject missing fields, duplicates, invalid margins and bad references', () => {
  for (const patch of [
    { language: '' },
    { padding: 47 },
    { format: [1, 1] },
    { palette: ['#123456', '#123456'] },
    { reference: 'library/assets/pedro/Walk.gif' },
  ])
    assert.throws(() => validateStyle({ ...style, ...patch }))
})
test('Grid and palette adjustments preserve the original alpha channel', (t) => {
  const { input, raw } = setup(t)
  const data = decodeRGBA(fs.readFileSync(input), input)
  assert.deepEqual(data.pixels, raw)
  const a = sample(data, style)
  const b = mapPalette(a, style.palette)
  assert.deepEqual(data.pixels, raw)
  assert.equal(inspectSprite(a, style).pass, false)
  assert.equal(inspectSprite(b, style).pass, true)
  assert.equal(inspectSprite(b, style).box[3], 89)
  assert.deepEqual(decodeRGBA(encodeRGBA(b), 'roundtrip'), b)
})
test('Setting an anchor only affects new briefs', (t) => {
  const { root, input, file } = setup(t)
  const request = brief(root, 'key', 'Key', 'Key')
  assert.equal(request.reference, null)
  assert.throws(() => brief(root, 'key', 'Key', 'Map'), /already used/i)
  assert.throws(() => brief(root, '../key', 'Key', 'Key'), /ID/i)
  collect(root, 'key', input)
  assert.throws(() => collect(root, 'key', input), /already exists/i)
  assert.throws(() => anchor(root, 'absent'), /original generated PNG/)
  const pin = anchor(root, 'key')
  assert.deepEqual(brief(root, 'key', 'Key', 'Key'), request)
  const second = brief(root, 'bag', 'Bag', 'Bag')
  assert.equal(second.reference.file, 'sources/imagegen/key.png')
  assert.equal(second.reference.sha256, pin.sha256)
  assert.equal(second.transparent_background, true)
  assert(second.prompt.includes(style.camera) && second.prompt.includes(style.lighting))
  collect(root, 'bag', input)
  const previous = build(root)
  assert.equal(verify(root).resources.length, 2)
  fs.appendFileSync(file('reviews/sprites/key.png'), '!')
  assert.throws(() => verify(root), /Sprite mismatch/i)
  assert.deepEqual(build(root), previous)
  fs.writeFileSync(
    file('sources/imagegen/key.png'),
    encodeRGBA({ width: 1, height: 1, pixels: Buffer.alloc(4) }),
  )
  assert.throws(() => build(root), /Anchor changed/i)
})
test('Changing the style or prompt invalidates pending artwork', (t) => {
  const { root, input, file } = setup(t)
  const req = brief(root, 'bag', 'Bag', 'Bag')
  fs.writeFileSync(file('art-direction/style.json'), json({ ...style, lighting: 'Moonlight' }))
  assert.throws(() => collect(root, 'bag', input), /outdated/i)
  fs.writeFileSync(file('art-direction/style.json'), json(style))
  fs.writeFileSync(
    file('art-direction/briefs/bag.json'),
    json({ ...req, prompt: 'different prompt' }),
  )
  assert.throws(() => collect(root, 'bag', input), /outdated/i)
  assert.equal(loadProject(root).project.assets.length, 0)
})
test('Collection rejects opaque backgrounds and empty images', (t) => {
  const { root, input } = setup(t)
  brief(root, 'bag', 'Bag', 'Bag')
  for (const v of [255, 0]) {
    fs.writeFileSync(input, encodeRGBA({ width: 10, height: 10, pixels: Buffer.alloc(400, v) }))
    assert.throws(() => collect(root, 'bag', input), /opaque/)
  }
  assert.equal(loadProject(root).project.assets.length, 0)
})
test('Palette edits appear in the preview and trigger a warning', (t) => {
  const { root, input, file } = setup(t)
  brief(root, 'key', 'Key', 'Key')
  collect(root, 'key', input)
  const key = file('assets/objects/key.json'),
    doc = JSON.parse(fs.readFileSync(key, 'utf8'))
  const report = build(root)
  doc.variants[1].override = {
    base: report.resources[0].art.checks[1].base,
    file: 'overrides/key.png',
  }
  fs.writeFileSync(key, json(doc))
  const img = decodeRGBA(fs.readFileSync(file('reviews/sprites/key.png')), 'key')
  img.pixels.set([121, 3, 200, 255], (48 * 96 + 48) * 4)
  const manual = encodeRGBA(img)
  fs.writeFileSync(file('overrides/key.png'), manual)
  const next = build(root)
  assert.equal(next.resources[0].art.checks[1].outside, 1)
  assert.equal(next.resources[0].art.checks[1].pass, false)
  assert.equal(next.sprites['reviews/sprites/key.png'], hash(manual))
})
test('The series builds reproducibly offline with references and no library', (t) => {
  const { root } = setup(t)
  for (const dir of ['art-direction', 'sources', 'assets', 'studio.json'])
    fs.cpSync(series + dir, path.join(root, dir), { recursive: true })
  const r = build(root)
  assert.equal(r.resources.length, 3)
  for (const entry of r.resources) {
    const [before, after] = entry.art.checks
    assert.equal(after.pass, true)
    assert(after.colors <= 24)
    assert.equal(before.occupied, after.occupied)
    assert.equal(after.outside, 0)
    if (entry.id !== 'lantern')
      assert.equal(entry.art.reference.sha256, r.inputs['sources/imagegen/lantern.png'])
  }
  assert(!Object.keys(r.inputs).some((file) => file.startsWith('library/')))
  fs.rmSync(path.join(root, 'reviews'), { recursive: true })
  assert.deepEqual(r, build(root))
  assert.deepEqual(r, verify(root))
})
