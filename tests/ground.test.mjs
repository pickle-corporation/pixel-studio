import { exportField } from '../exporters/field/index.mjs'
import { fieldFiles } from '../exporters/field/atlas.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadProject } from '../core/project.mjs'
import { canStand, framing, depthScale, joinRoute, steerRoute } from '../core/ground.mjs'
import { advance, createMotion, projection } from '../core/motion.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createField } from '../core/field.mjs'
import { build, verify } from '../core/build.mjs'

const { field: f, size } = loadProject('examples/crossing').project.assets[0]
test('Rowan can walk through flowers but stops at tree roots', () => {
  const clear = (x, y) => canStand(f, x, y)
  assert.ok(clear(190, 262))
  assert.ok(!clear(112, 240))
  for (const run of [false, true]) {
    const player = createMotion(154, 262)
    for (let tick = 0; tick < 100; tick++) advance(player, 1, 0, run, 1 / 60, clear)
    assert.ok(player.x > 220)
    assert.equal(player.y, 262)
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      s = createMotion(...f.spawn)
    advance(s, Math.cos(a), Math.sin(a), true, 0.32, clear)
    assert.ok(clear(s.x, s.y) && Math.hypot(s.x - f.spawn[0], s.y - f.spawn[1]) > 9)
    for (let tick = 0; tick < 150; tick++) {
      advance(s, Math.cos(a), Math.sin(a), true, 0.05, clear)
      assert.ok(clear(s.x, s.y))
      const camera = framing(size, [480, 270], s, 0.05)
      assert.ok(camera.every((v, i) => v >= 0 && v + [480, 270][i] <= size[i]))
    }
  }
  assert.ok(depthScale(size, 200) < depthScale(size, 300))
})

test('the Auto report distinguishes flowers on the path from blocked and off-path clumps', (t) => {
  assert.deepEqual(f.flowers, [{ x: 190, y: 263, brushed: true, blocked: false }])
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flowers-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const root = path.join(dir, 'trail')
  createField(root)
  const file = path.join(root, 'scenes/crossing.json')
  const scene = JSON.parse(fs.readFileSync(file))
  const read = () => {
    fs.writeFileSync(file, JSON.stringify(scene))
    return loadProject(root).project.assets[0].field
  }
  scene.field.trees = []
  scene.field.route = [
    [210, 241],
    [300, 240],
  ]
  scene.field.rocks = [[189, 262, 23, 6]]
  scene.field.stream = [98, 122]
  assert.deepEqual(read().flowers, [{ x: 190, y: 263, brushed: false, blocked: true }])
  scene.field.rocks = []
  assert.deepEqual(read().flowers, [{ x: 190, y: 263, brushed: false, blocked: false }])
  scene.field.stream = [122, 98]
  assert.throws(read, /Invalid stream/)
})

test('a portable field takes a new painting and keeps edits separate', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'field-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const root = path.join(dir, 'trail')
  createField(root, 'examples/crossing/sources/images/clearing.png')
  assert.throws(() => createField(root), /EEXIST/)
  const file = path.join(root, 'scenes/crossing.json')
  const scene = JSON.parse(fs.readFileSync(file))
  assert.deepEqual(scene.field.plants, [])
  assert.deepEqual(scene.field.trees, [])
  const read = () => loadProject(root).project.assets[0].variants[0]
  const original = read()
  scene.field.backpack = false
  scene.field.footsteps = false
  fs.writeFileSync(file, JSON.stringify(scene))
  const edited = read()
  assert.notEqual(edited.png, original.png)
  assert.deepEqual(edited.clips, original.clips)
  assert.equal(build(root).sha256, verify(root).sha256)
  scene.field.spawn = [0, 0]
  fs.writeFileSync(file, JSON.stringify(scene))
  assert.throws(() => read(), /Spawn/)
})

test('portable trees report Auto passes and catch a blocked return to the first waypoint', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'field-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const root = path.join(dir, 'trail')
  createField(root, 'examples/crossing/sources/images/clearing.png', true)
  const { field } = loadProject(root).project.assets[0]
  assert.deepEqual(field.plants, [])
  assert.deepEqual(field.spawn, f.spawn)
  assert.deepEqual(field.trees, f.trees)
  assert.deepEqual(field.passes, [
    { source: 'sources/objects/pine.png', x: 112, y: 240, behind: true, front: true },
    { source: 'sources/objects/oak.png', x: 390, y: 278, behind: true, front: true },
    { source: 'sources/objects/ivy.png', x: 573, y: 382, behind: true, front: false },
  ])
  const file = path.join(root, 'scenes/crossing.json')
  const scene = JSON.parse(fs.readFileSync(file))
  scene.field.spawn = [100, 240]
  scene.field.route = [
    [100, 240],
    [100, 180],
    [500, 180],
    [500, 240],
  ]
  scene.field.trees = [{ ...scene.field.trees[0], x: 300, y: 240 }]
  fs.writeFileSync(file, JSON.stringify(scene))
  assert.throws(() => build(root), /Auto walk.*route\[0\].*100,240/)
})

test('the exported sheet and Aseprite timeline agree with the viewer', () => {
  const root = 'examples/crossing'
  const asset = loadProject(root).project.assets[0]
  const files = fieldFiles(asset)
  const sheet = JSON.parse(files.find((f) => f.file.endsWith('.json')).bytes)
  assert.deepEqual(sheet.clips, asset.variants[0].clips)
  const ase = files.find((f) => f.file.endsWith('.aseprite')).bytes
  assert.equal(ase.readUInt16LE(4), 0xa5e0)
  const frames = sheet.clips.flatMap((c) => c.frames)
  assert.equal(ase.readUInt16LE(6), frames.length)
  let offset = 128
  for (const frame of frames) {
    assert.equal(ase.readUInt16LE(offset + 8), frame.ms)
    offset += ase.readUInt32LE(offset)
  }
  assert.equal(offset, ase.length)
})

test('both game projects use the reviewed atlas and all 24 clips', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'native-field-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const root = path.join(dir, 'games')
  const asset = loadProject('examples/crossing').project.assets[0]
  exportField(asset, root)
  assert.throws(() => exportField(asset, root), /EEXIST/)
  const read = (file) => fs.readFileSync(path.join(root, file))
  const unity = 'Unity/Assets/PixelStudio/Resources/Crossing/'
  const png = read('Rowan/sheet.png')
  assert.deepEqual(read(unity + 'rowan.bytes'), png)
  assert.deepEqual(read('Godot/rowan.png'), png)
  for (const [index, tree] of asset.field.trees.entries()) {
    const png = fs.readFileSync(path.join(root, 'Godot', 'tree-' + index + '.png'))
    assert.deepEqual(read(unity + 'tree-' + index + '.bytes'), png)
    assert.deepEqual(fs.readFileSync(path.join('examples/crossing', tree.source)), png)
  }
  const manifest = read('Godot/scenes.json')
  assert.deepEqual(manifest, read(unity + 'scenes.json'))
  const { clips, scenes } = JSON.parse(manifest)
  assert.deepEqual(
    scenes.map((s) => s.id),
    ['night', ...asset.studies.map((s) => s.id)],
  )
  for (const scene of scenes) {
    for (const name of [scene.subject, ...scene.layers.map((layer) => layer.file)]) {
      assert.deepEqual(read('Godot/' + name + '.png'), read(unity + name + '.bytes'))
    }
  }
  for (const { id, frames, stride } of asset.variants[0].clips) {
    const clip = clips.find((c) => c.id === id)
    assert.equal(clip.stride, stride)
    assert.equal(clip.frames.length, frames.length)
    assert.equal(clip.period, (frames.length * frames[0].ms) / 1000)
    assert.deepEqual(
      clip.frames.map((f) => f.feet.length),
      frames.map((f) => f.contacts.length),
    )
  }
})

test('the automatic circuit passes on both sides of the trees without touching their roots', () => {
  const clear = (x, y) => canStand(f, x, y)
  for (const tree of f.trees) assert.ok(!clear(tree.x, tree.y))
  for (const running of [false, true])
    for (const dt of [1 / 60, 0.05]) {
      const player = createMotion(...f.spawn)
      let i = joinRoute(f, player),
        reached = 0
      const passes = f.trees.map(() => new Set())
      let brushedFlowers = false
      for (let elapsed = 0; elapsed < 60 && reached <= f.route.length; elapsed += dt) {
        const { dx, dy, target } = steerRoute(f, player, i, projection)
        if (target !== i) reached++
        i = target
        advance(player, dx, dy, running, dt, clear)
        assert.ok(clear(player.x, player.y))
        if (Math.abs(player.x - 190) < 4 && Math.abs(player.y - 263) < 6) brushedFlowers = true
        f.trees.forEach((tree, k) => {
          if (Math.abs(player.x - tree.x) < 4) passes[k].add(player.y < tree.y ? 'behind' : 'front')
        })
      }
      assert.ok(reached > f.route.length)
      assert.ok(brushedFlowers)
      for (const [index, tree] of f.trees.entries()) {
        assert.ok(passes[index].has('behind'), tree.source)
        if (tree.y < 300) assert.ok(passes[index].has('front'), tree.source)
      }
    }
})

test('the field builder copies standalone tree art and rejects blocked spawns', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forest-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const root = path.join(dir, 'trail')
  createField(root)
  const { project, inputs } = loadProject(root)
  assert.equal(project.assets[0].field.trees.length, f.trees.length)
  for (const tree of f.trees) assert.ok(inputs[tree.source])
  const file = path.join(root, 'scenes/crossing.json')
  const scene = JSON.parse(fs.readFileSync(file))
  const tree = scene.field.trees[0]
  scene.field.spawn = [tree.x, tree.y]
  fs.writeFileSync(file, JSON.stringify(scene))
  assert.throws(() => loadProject(root), /Spawn/)
  tree.pivot = [0.5, 0]
  fs.writeFileSync(file, JSON.stringify(scene))
  assert.throws(() => loadProject(root), /Invalid tree/)
})

test('individual native exports select the playable subject and reject unknown scene ids', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-filter-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const asset = loadProject('examples/crossing').project.assets[0]
  for (const [id, subject] of [
    ['mirror', 'knight'],
    ['velocity', 'bike'],
    ['night', 'rowan'],
  ]) {
    const root = path.join(dir, id)
    exportField(asset, root, id)
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'Godot/scenes.json')))
    assert.deepEqual(
      manifest.scenes.map((s) => [s.id, s.subject]),
      [[id, subject]],
    )
    for (const key of ['knight', 'bike', 'rowan']) {
      assert.equal(fs.existsSync(path.join(root, 'Godot', key + '.png')), key === subject)
    }
  }
  assert.throws(() => exportField(asset, path.join(dir, 'bad'), 'absent'), /Unknown playable/)
  assert.ok(!fs.existsSync(path.join(dir, 'bad')))
})
