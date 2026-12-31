import test from 'node:test'
import assert from 'node:assert/strict'
import * as fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { init, add, addVariant, loadProject } from '../core/project.mjs'
import { build, verify } from '../core/build.mjs'
import { hash, json } from '../core/io.mjs'
import { catalog } from '../core/library.mjs'

const demo = fileURLToPath(new URL('../examples/harbor/', import.meta.url))
const input = (name) => path.join(demo, 'sources/harbor/' + name + '.png')
const one = input('bloom'),
  two = input('p3/bloom')
const asset = 'assets/objects/shop.json'
function setup(t) {
  const temp = fs.mkdtempSync(path.join(process.cwd(), '.test-v5-'))
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }))
  const root = path.join(temp, 'My workshop')
  init(root)
  const file = (key) => path.join(root, key)
  const read = (key) => JSON.parse(fs.readFileSync(file(key), 'utf8'))
  const write = (key, data) => fs.writeFileSync(file(key), json(data))
  return { temp, root, file, read, write }
}

test('Project creation rejects existing folders and legacy formats', (t) => {
  const { root, read, write } = setup(t)
  assert.equal(build(root).resources.length, 0)
  assert.throws(() => init(root), /EEXIST/)
  write('studio.json', { ...read('studio.json'), version: 4 })
  assert.throws(() => loadProject(root), /V5 .*required/i)
})

test('An empty project recovers from its manifest alone', (t) => {
  const { root, file } = setup(t)
  for (const dir of ['assets', 'sources', 'reviews']) fs.rmSync(file(dir), { recursive: true })
  add(root, 'shop', one)
  assert.equal(build(root).resources.length, 1)
  assert.doesNotThrow(() => verify(root))
})

test('Builds are deterministic, portable and offline', (t) => {
  const { temp, root, file } = setup(t)
  add(root, 'shop', one, 'The Compass')
  addVariant(root, 'shop', 'other', two)
  const a = build(root)
  assert.equal(a.resources[0].variants, 2)
  const html = fs.readFileSync(file('reviews/index.html'), 'utf8')
  assert(!html.includes(root))
  assert(!html.includes('assets/pedro/'))
  assert(!html.includes('fetch('))
  const copy = path.join(temp, 'copy')
  fs.cpSync(root, copy, { recursive: true })
  fs.rmSync(file('reviews'), { recursive: true })
  assert.deepEqual(build(root), a)
  assert.deepEqual(verify(copy), a)
  assert.deepEqual(build(copy), a)
  fs.appendFileSync(file('reviews/index.html'), '!')
  assert.throws(() => verify(root), /viewer/i)
})

test('Duplicates and incompatible variants fail before writing files', (t) => {
  const { root, file, read } = setup(t)
  add(root, 'shop', one)
  const doc = read(asset)
  assert.throws(() => add(root, 'shop', two), /already exists/i)
  assert.throws(() => addVariant(root, 'shop', 'original', one), /already exists/i)
  assert.throws(() => addVariant(root, 'shop', 'wrong', input('inn')), /dimensions/i)
  assert.deepEqual(read(asset), doc)
  assert.deepEqual(fs.readdirSync(file('sources/images')), ['shop.png'])
  assert.deepEqual(fs.readFileSync(file('sources/images/shop.png')), fs.readFileSync(one))
})

test('Edits preserve sources and detect conflicts', (t) => {
  const { root, file, read, write } = setup(t)
  add(root, 'shop', one)
  const doc = read(asset),
    v = doc.variants[0]
  const base = hash(fs.readFileSync(one))
  fs.copyFileSync(two, file('overrides/new.png'))
  v.override = { file: 'overrides/new.png', base }
  write(asset, doc)
  const report = build(root)
  assert.equal(report.inputs[v.source], base)
  assert.equal(report.inputs[v.override.file], hash(fs.readFileSync(two)))
  assert.equal(loadProject(root).project.assets[0].variants[0].png, fs.readFileSync(two, 'base64'))
  fs.copyFileSync(two, file(v.source))
  assert.throws(() => build(root), /conflict/i)
  assert.equal(hash(fs.readFileSync(file('reviews/index.html'))), report.sha256)
  assert.deepEqual(fs.readFileSync(file(v.override.file)), fs.readFileSync(two))
})

test('Builds reject path traversal and symlink escapes', (t) => {
  const { root, temp, file, read, write } = setup(t)
  add(root, 'shop', one)
  const doc = read(asset)
  doc.variants[0].source = 'sources/../../external.png'
  write(asset, doc)
  assert.throws(() => build(root), /Forbidden path/i)
  doc.variants[0].source = 'sources/images/external.png'
  fs.symlinkSync(one, file(doc.variants[0].source))
  write(asset, doc)
  assert.throws(() => build(root), /Symbolic link forbidden/i)
  doc.variants[0].source = 'sources/images/shop.png'
  write(asset, doc)
  fs.rmdirSync(file('reviews'))
  fs.symlinkSync(temp, file('reviews'))
  assert.throws(() => build(root), /Symbolic link forbidden/i)
  assert(!fs.existsSync(path.join(temp, 'index.html')))
})

test('Truncated or corrupt PNGs leave the last preview intact', (t) => {
  const { root, file } = setup(t)
  add(root, 'shop', one)
  const a = build(root)
  const data = fs.readFileSync(one)
  data[108] ^= 64
  fs.writeFileSync(file('sources/images/shop.png'), data)
  assert.throws(() => build(root), /corrupt/i)
  fs.writeFileSync(file('sources/images/shop.png'), data.subarray(0, 40))
  assert.throws(() => build(root), /incomplete/i)
  assert.equal(hash(fs.readFileSync(file('reviews/index.html'))), a.sha256)
})

test('The viewer treats titles as plain text', (t) => {
  const { root, file } = setup(t)
  const value = '</script><img src=x onerror=alert(1)>'
  add(root, 'shop', one, value)
  build(root)
  const html = fs.readFileSync(file('reviews/index.html'), 'utf8')
  assert(!html.includes(value))
  assert.equal(JSON.parse(html.split('id="data">')[1].split('</script>')[0]).assets[0].title, value)
})

test('Atlas exports preserve markers, contacts and timing', (t) => {
  const { root, read, write } = setup(t)
  add(root, 'shop', one)
  addVariant(root, 'shop', 'two', one)
  const doc = read(asset)
  doc.size = [46, 32]
  const frame = {
    x: 0,
    y: 0,
    ms: 70,
    pivot: [12, 11],
    points: { foot: [42, 23] },
    contacts: ['foot'],
  }
  for (const v of doc.variants)
    v.clips = [{ id: 'walk', loop: true, frames: [structuredClone(frame)] }]
  write(asset, doc)
  assert.deepEqual(loadProject(root).project.assets[0].variants[0].clips[0].frames[0], frame)
  for (const [patch, re] of [
    [{ x: 800 }, /frame/i],
    [{ ms: 0 }, /duration/i],
    [{ ms: 90 }, /timelines/i],
    [{ pivot: [229, 1] }, /Pivot/],
    [{ contacts: ['hand'] }, /Contact/],
  ]) {
    doc.variants[1].clips[0].frames[0] = { ...frame, ...patch }
    write(asset, doc)
    assert.throws(() => build(root), re)
  }
})

test('The harbor contains one district, tiles and two shrubs', () => {
  const { assets } = loadProject(demo).project
  assert.deepEqual(
    assets.map((a) => a.id),
    ['island', 'harbor-tiles', 'sedge', 'bloom'],
  )
  assert.deepEqual(
    assets[0].variants.map((v) => v.id),
    ['volume'],
  )
})

test('Lessons and credits remain intact outside a project', () => {
  const { files, courses, illustrations } = catalog()
  assert.equal(files, 734)
  assert.equal(courses.length, 174)
  assert.equal(illustrations, 718)
  assert.equal(courses.filter((c) => !c.images.length).length, 2)
  assert(courses.every((c) => c.author && c.page))
})
