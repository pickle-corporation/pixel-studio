import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { hash } from '../core/io.mjs'
import { build, verify } from '../core/build.mjs'
import { loadProject } from '../core/project.mjs'
import { decodeRGBA } from '../core/png.mjs'

const source = fileURLToPath(new URL('../examples/harbor/', import.meta.url))
const read = (f) => JSON.parse(fs.readFileSync(f))
const pixels = (f) => decodeRGBA(fs.readFileSync(f), f).pixels
const ids = ['island']
function copy(t) {
  const dir = fs.mkdtempSync(path.resolve('.test-v54-')) + '/'
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  for (const name of ['studio.json', 'assets', 'sources', 'scenes'])
    fs.cpSync(source + name, dir + name, { recursive: true })
  return dir
}

test('Original shrubs and shadows reproduce the reference atlas and volume renders', (t) => {
  const dir = copy(t)
  const file = dir + 'assets/tilesets/harbor-tiles.json'
  const kitSource = read(file)
  for (const id of ['sedge', 'bloom'])
    kitSource.terrain.props[id].file = 'sources/harbor/p3/' + id + '.png'
  for (const prop of Object.values(kitSource.terrain.props)) delete prop.shadow
  fs.writeFileSync(file, JSON.stringify(kitSource))
  const report = build(dir)
  assert.deepEqual(verify(dir), report)
  const kit = dir + 'reviews/tilesets/harbor-tiles/'
  assert.equal(
    hash(pixels(kit + 'terrain.png')),
    '597f4e594d53c83d3f81f37065b9369dda59718be66669b4463b782cc9049642',
  )
  const { catalog } = read(kit + 'catalog.json')
  assert.equal(Object.keys(catalog).length, 198)
  for (const id of ids) {
    const root = dir + 'reviews/scenes/' + id + '/'
    const m = read(root + 'map.json')
    assert.equal(m.stats.steps, 66)
    assert.equal(m.stats.free, 126)
    assert.equal(m.route[0], m.route.at(-1))
    const seen = new Set([m.route[0]])
    for (const key of seen) for (const next of m.cells[key].links) seen.add(next)
    assert.equal(seen.size, m.stats.free)
    for (const [k, c] of Object.entries(m.cells)) {
      assert.equal(catalog[c.tile].type, c.type)
      assert.equal(seen.has(k), !c.block)
      for (const n of c.links) {
        const b = m.cells[n]
        assert(b.links.includes(k))
        assert.equal(Math.abs(c.x - b.x) + Math.abs(c.y - b.y), 1)
        if (c.z !== b.z) assert(c.type.startsWith('stairs') || b.type.startsWith('stairs'))
      }
    }
    for (const [j, key] of m.route.entries())
      if (j) assert(m.cells[m.route[j - 1]].links.includes(key))
  }
  fs.appendFileSync(kit + 'catalog.json', ' ')
  assert.throws(() => verify(dir), /Sprite mismatch/i)
  assert.deepEqual(build(dir), report)
})

test('Harbor shadows touch both bases and stay on the quay', (t) => {
  const dir = copy(t)
  const report = build(dir)
  assert.deepEqual(verify(dir), report)
  const kit = dir + 'reviews/tilesets/harbor-tiles/'
  const { props } = read(kit + 'catalog.json')
  let counts = { building: 0, prop: 0 }
  for (const id of ids) {
    const folder = dir + 'reviews/scenes/' + id + '/'
    const m = read(folder + 'map.json')
    const [w] = m.size
    const contact = pixels(folder + m.passes.contact),
      cast = pixels(folder + m.passes.cast)
    const land = pixels(folder + m.passes.land)
    const alpha = (buf, x, y) => buf[4 * (y * w + x) + 3]
    let beyond = 0
    for (let i = 3; i < contact.length; i += 4) {
      if (!cast[i] && !contact[i]) continue
      assert.equal(land[i], 255)
      if (cast[i] && !contact[i]) beyond++
      const x = Math.floor(i / 4) % w,
        y = Math.floor(i / (4 * w))
      const a = (x + 0.5 - m.origin[0]) / 40,
        b = (y + 0.5 + 28 - m.origin[1]) / 20
      assert.equal(m.cells[[Math.floor(b + a), Math.floor(b - a)]]?.z, 28)
    }
    assert(beyond > 0)
    for (const o of m.objects) {
      if (!o.building && o.name !== 'mailbox') continue
      const p = props[o.name]
      counts[p.kind]++
      for (const src of new Set([p.file, p.layers || p.file])) {
        const file = kit + src
        const sprite = decodeRGBA(fs.readFileSync(file), file)
        let x = 0,
          y = -1
        for (let i = 3; i < sprite.pixels.length; i += 4)
          if (sprite.pixels[i]) {
            x = Math.floor(i / 4) % sprite.width
            y = Math.floor(i / (4 * sprite.width))
          }
        // Every front corner is either attached to its contact pass or at the very edge of the quay.
        const px = o.left + x,
          py = o.top + y + 1
        const u = (px + 0.5 - m.origin[0]) / 40,
          v = (py + 0.5 + o.z - m.origin[1]) / 20
        if (m.cells[[Math.floor(v + u), Math.floor(v - u)]]?.z === o.z)
          assert.equal(alpha(contact, px, py), 255)
      }
    }
  }
  assert.deepEqual(counts, { building: 3, prop: 3 })
})

test('Both shrub previews match the sprites in the district', (t) => {
  const dir = copy(t)
  const { assets } = loadProject(dir).project
  const { props } = assets.find((a) => a.id === 'harbor-tiles').terrain
  for (const id of ['sedge', 'bloom']) {
    const {
      variants: [before, after],
    } = assets.find((a) => a.id === id)
    assert.equal(before.source, 'sources/harbor/p3/' + id + '.png')
    assert.notEqual(before.png, after.png)
    assert.equal(after.png, props[id].png)
    for (const scene of assets.filter((a) => a.map))
      assert(scene.map.objects.some((o) => o.name === id))
  }
})

test('Tiles cover diamonds and stairs and anchor the volume', (t) => {
  const dir = copy(t)
  build(dir)
  const { props } = read(dir + 'reviews/tilesets/harbor-tiles/catalog.json')
  for (const id of ids) {
    const root = dir + 'reviews/scenes/' + id + '/'
    const m = read(root + 'map.json'),
      [w] = m.size
    const land = pixels(root + 'land.png')
    for (const c of Object.values(m.cells)) {
      const px = m.origin[0] + 20 * (c.x - c.y),
        py = m.origin[1] + 10 * (c.x + c.y)
      for (let y = 0; y < 20; y++)
        for (let x = 0; x < 40; x++) {
          const u = Math.floor(y + 0.5 + (x + 0.5 - 20) * 0.5),
            v = Math.floor(y + 0.5 - (x + 0.5 - 20) * 0.5)
          if (Math.min(u, v) < 0 || Math.max(u, v) >= 20) continue
          const z =
            c.type === 'stairs-x' ? m.heights[u] : c.type === 'stairs-y' ? m.heights[v] : c.z
          assert.equal(land[((py + y - z) * w + px - 20 + x) * 4 + 3], 255)
        }
    }
    assert.ok(pixels(root + 'volume.png').some(Boolean))
    assert.ok(!fs.existsSync(root + 'layers.png'))
  }
})

test('Invalid maps fail before writing files', (t) => {
  const dir = copy(t)
  const file = dir + 'scenes/island.json',
    a = read(file)
  const reject = (change, reason) => {
    const next = structuredClone(a)
    change(next.layout)
    fs.writeFileSync(file, JSON.stringify(next))
    assert.throws(() => build(dir), reason)
  }
  reject((m) => (m.tileset = 'absent'), /unknown/i)
  reject((m) => m.areas.push(m.areas[0]), /Overlapping areas/i)
  reject((m) => m.objects.compass.push(m.objects.compass[0]), /Overlapping props/i)
  reject((m) => (m.start = m.objects.compass[0]), /Unreachable/i)
  reject((m) => (m.objects.sail = [[6, 2]]), /Invalid placement/i)
  reject((m) => (m.origin = [0, 0]), /out of bounds/i)
  reject(
    (m) =>
      Object.assign(m, {
        areas: [
          ['quay', 4, 4, 4, 4],
          ['pier', 5, 4, 5, 4],
        ],
        objects: {},
        start: [4, 4],
        tour: [],
      }),
    /Isolated tiles/i,
  )
  assert(!fs.existsSync(dir + 'reviews'))
})

test('A minimal scene supports slopes and computed edges without actors', (t) => {
  const dir = copy(t)
  const update = (f, mutate) => {
    const a = read(dir + f)
    mutate(a)
    fs.writeFileSync(dir + f, JSON.stringify(a))
  }
  update(
    'studio.json',
    (s) => (s.resources = ['scenes/island.json', 'assets/tilesets/harbor-tiles.json']),
  )
  update('assets/tilesets/harbor-tiles.json', (a) => {
    delete a.terrain.actor
    delete a.terrain.props
  })
  update('scenes/island.json', (a) =>
    Object.assign(a.layout, {
      areas: [
        ['quay', 4, 4, 4, 4],
        ['stairs-x', 5, 4, 5, 4],
        ['pier', 6, 4, 6, 4],
      ],
      objects: {},
      start: [4, 4],
      tour: [[6, 4]],
    }),
  )
  const [scene] = loadProject(dir).project.assets
  assert.deepEqual(
    scene.variants.map((v) => v.id),
    ['volume'],
  )
  assert.deepEqual(scene.map.route, ['4,4', '5,4', '6,4'])
  assert.equal(scene.map.cells['4,4'].mask, 13)
  assert.equal(scene.map.cells['6,4'].mask, 7)
  update('scenes/island.json', (a) => (a.layout.areas[1][0] = 'stairs-y'))
  assert.throws(() => loadProject(dir), /Isolated tiles/i)
})

test('Surfaces track materials, visible lights and reflective surfaces', (t) => {
  const dir = copy(t)
  build(dir)
  const kit = read(dir + 'reviews/tilesets/harbor-tiles/catalog.json')
  for (const frames of Object.values(kit.actor.clips))
    for (const f of frames) assert.equal(f.hand.length, 2)
  for (const id of ids) {
    const root = dir + 'reviews/scenes/' + id + '/'
    const m = read(root + 'map.json')
    const { lamps, windows, modes } = m.surfaces
    assert.equal(lamps.length, 4)
    assert.equal(windows.length, 9)
    assert.deepEqual(Object.keys(modes), ['volume'])
    for (const files of Object.values(modes)) {
      const [w, h] = m.size
      const { surface, mirror, shape, paint } = Object.fromEntries(
        Object.entries(files).map(([k, f]) => [k, pixels(root + f)]),
      )
      for (const buf of [surface, mirror, shape, paint]) assert.equal(buf.length, w * h * 4)
      let glass = 0,
        sea = 0,
        wet = 0
      for (let i = 0; i < surface.length; i += 4) {
        const type = surface[i],
          owner = surface[i + 2]
        assert(owner <= m.objects.length)
        if (surface[i + 1]) {
          assert(type === 165 || type === 230)
          if (type === 165) glass++
        }
        if (mirror[i + 2]) {
          assert(type === 0 || type === 30 || type === 55)
          const y = mirror[i] * 256 + mirror[i + 1]
          assert(y < Math.floor(i / (4 * w)))
          assert(surface[4 * (y * w + ((i / 4) % w)) + 2] > 0)
          if (type === 0) sea++
          else wet++
        }
      }
      assert(glass > 0 && sea > 0 && wet > 0)
    }
  }
  const f = dir + 'reviews/scenes/island/surfaces/volume/shape.png'
  fs.appendFileSync(f, 'X')
  assert.throws(() => verify(dir), /Sprite mismatch/i)
})

test('Invalid surface settings fail without affecting standard maps', (t) => {
  const dir = copy(t)
  const file = dir + 'scenes/island.json',
    scene = read(file)
  const manifest = read(dir + 'studio.json')
  manifest.resources = ['scenes/island.json', 'assets/tilesets/harbor-tiles.json']
  fs.writeFileSync(dir + 'studio.json', JSON.stringify(manifest))
  for (const settings of [
    { hour: 24, rain: 50 },
    { hour: 12, rain: -1 },
    { hour: '22', rain: 0 },
    null,
  ]) {
    scene.layout.surfaces = settings
    fs.writeFileSync(file, JSON.stringify(scene))
    assert.throws(() => build(dir), /time or rain/i)
  }
  delete scene.layout.surfaces
  fs.writeFileSync(file, JSON.stringify(scene))
  build(dir)
  assert(!read(dir + 'reviews/scenes/island/map.json').surfaces)
  assert(!fs.readFileSync(dir + 'reviews/index.html', 'utf8').includes('createLightEngine'))
})
