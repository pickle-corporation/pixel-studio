import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { character, loadProject } from '../core/project.mjs'
import { build, verify } from '../core/build.mjs'
import { decodeRGBA } from '../core/png.mjs'

const project = fileURLToPath(new URL('../examples/marlow/', import.meta.url))
import { hash } from '../core/io.mjs'
const read = (file) => JSON.parse(fs.readFileSync(file))
const pixels = (file) => decodeRGBA(fs.readFileSync(file), file).pixels
const recipe = 'assets/characters/marlow.json'
const pack = 'sources/characters/marlow.json'
function copy(t) {
  const root = fs.mkdtempSync(path.resolve('.test-v52-')) + '/'
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  for (const file of ['assets', 'sources', 'studio.json'])
    fs.cpSync(project + file, root + file, { recursive: true })
  return root
}

test('Marlow preserves timing, anchors and foot placement across 240 poses', () => {
  const [a] = loadProject(project).project.assets
  const [v] = a.variants
  assert.equal(v.clips.length, 32)
  assert.equal(v.clips.flatMap((c) => c.frames).length, 240)
  assert.equal(
    hash(Buffer.from(v.png, 'base64')),
    '15eb384e21f5027fdf5244bf841a5c9e1a13ab39ea25408bf762ef5689a1ab59',
  )
  assert.equal(
    hash(JSON.stringify(v.clips)),
    'eac703409aaac2429aa546300696cc9d1991e092c50bc523cf73d53384b17f4a',
  )
  for (const clip of v.clips) {
    assert.ok(clip.maxContactDriftPx < 0.031)
    let planted = {}
    for (const f of clip.frames) {
      const contacts = {}
      for (const k of f.contacts) {
        const pos = f.points[k].map((x, j) => x + f.root[j])
        contacts[k] = planted[k] ?? pos
        assert.ok(Math.hypot(...pos.map((x, j) => x - contacts[k][j])) < 0.031)
      }
      planted = contacts
    }
    if (clip.action === 'interact') assert.deepEqual(clip.frames[4].events, ['inspect'])
  }
  assert.deepEqual(
    v.warnings.map((s) => s.split(':')[0]),
    ['interact/w', 'interact/sw'],
  )
})

test('Layers reconstruct all four outfits without gaps or overlaps', (t) => {
  const root = copy(t)
  const report = build(root)
  assert.deepEqual(verify(root), report)
  assert.equal(report.resources[0].frames, 960)
  const folder = root + 'reviews/characters/marlow/'
  const sheets = {}
  for (const [name, n] of Object.entries({ full: 7, free: 6, case: 6, plain: 5 })) {
    const dir = folder + name + '/'
    const metadata = read(dir + 'sheet.json')
    assert.equal(metadata.layers.length, n)
    const sheet = pixels(dir + metadata.image)
    sheets[name] = sheet
    const merged = Buffer.alloc(sheet.length)
    for (const l of metadata.layers) {
      const layer = pixels(dir + l.file)
      let count = 0
      for (let i = 0; i < layer.length; i += 4)
        if (layer[i + 3]) {
          if (merged[i + 3]) assert.fail('Recouvrement · ' + l.id)
          merged.writeUInt32BE(layer.readUInt32BE(i), i)
          count++
        }
      assert.ok(count > 0)
    }
    assert.ok(merged.equals(sheet))
    const inspect = metadata.clips.find((c) => c.id === 'interact_se').frames[4]
    for (const key of ['points', 'depth']) {
      assert.equal('caseCenter' in inspect[key], ['full', 'case'].includes(name))
      assert.equal('glassCenter' in inspect[key], ['full', 'free'].includes(name))
      assert.ok('leftHand' in inspect[key] && 'rightHand' in inspect[key])
    }
  }
  const mask = pixels(folder + 'full/layers/case.png')
  let restored = 0
  for (let i = 0; i < mask.length; i += 4)
    if (
      mask[i + 3] &&
      sheets.free[i + 3] &&
      sheets.free.readUInt32BE(i) !== sheets.full.readUInt32BE(i)
    )
      restored++
  assert.ok(restored > 0)
  assert.ok(!sheets.full.equals(sheets.case))
  const layer = folder + 'plain/layers/hat.png'
  fs.appendFileSync(layer, '!')
  assert.throws(() => verify(root), /Sprite mismatch/i)
  assert.deepEqual(build(root), report)
})

test('Rebuilding rejects stale sources, redirected paths and modified renders', (t) => {
  const root = copy(t)
  const model = root + 'sources/rigs/Marlow.yaml'
  fs.appendFileSync(model, '\n')
  assert.throws(() => loadProject(root), /rerun character/i)
  fs.unlinkSync(model)
  fs.symlinkSync(project + 'sources/rigs/Marlow.yaml', model)
  assert.throws(() => character(root, 'marlow'), /Symbolic link forbidden/i)
  fs.unlinkSync(model)
  fs.copyFileSync(project + 'sources/rigs/Marlow.yaml', model)
  const altered = read(root + pack)
  altered.data.motion.clips[0].frames[0].ms = 1
  fs.writeFileSync(root + pack, JSON.stringify(altered))
  assert.throws(() => loadProject(root), /changed/i)
  assert.throws(() => character(root, 'marlow'), /changed/i)
  const a = read(root + recipe)
  a.rig.outfits[0].id = '../out'
  fs.writeFileSync(root + recipe, JSON.stringify(a))
  assert.throws(() => character(root, 'marlow'), /IDs/i)
  assert.deepEqual(read(root + pack), altered)
})

test('Custom actions work in eight directions', { skip: !process.env.PIXEL_PYTHON }, (t) => {
  const root = copy(t)
  const a = read(root + recipe)
  a.rig.actions = [{ id: 'nod', title: 'Nod', loop: false }]
  a.rig.outfits = a.rig.outfits.slice(0, 1)
  fs.writeFileSync(root + recipe, JSON.stringify(a))
  const file = root + a.rig.model
  fs.writeFileSync(
    file,
    fs
      .readFileSync(file, 'utf8')
      .replace(
        'animations:\n',
        'animations:\n  nod:\n    frames: 4\n    ms: 120\n    channels:\n      head_pitch: 0.18*sin(p)\n',
      ),
  )
  character(root, 'marlow')
  const clips = loadProject(root).project.assets[0].variants[0].clips
  assert.equal(clips.length, 8)
  assert.ok(
    clips.every(
      (c) =>
        c.action === 'nod' &&
        !c.loop &&
        c.frames.length === 4 &&
        c.frames.every((f) => f.ms === 120),
    ),
  )
  assert.notDeepEqual(clips[0].frames[0].points.nose, clips[0].frames[1].points.nose)
})
