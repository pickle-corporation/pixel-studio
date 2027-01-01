import test from 'node:test'
import assert from 'node:assert/strict'
import { loadProject } from '../core/project.mjs'
import { scenes } from '../core/scenes.mjs'
import { planes } from '../core/planes.mjs'

const gallery = scenes(loadProject('examples/crossing').project.assets[0])

test('every landscape uses the original artwork, with the bike on a separate atlas', () => {
  for (const scene of gallery) {
    const layers = planes(scene)
    const keys = new Set(Object.keys(scene.artwork))
    if (scene.id === 'night') scene.field.trees.forEach((_, i) => keys.add('tree-' + i))
    if (scene.subject === 'bike') keys.delete('velocity-bike')
    assert.deepEqual(new Set(layers.map((p) => p.key)), keys, scene.id)
    for (const { x, y, w, h, depth, parallax } of layers) {
      assert.ok([x, y, w, h, depth, parallax].every(Number.isFinite), scene.id)
      assert.ok(w > 0 && h > 0)
    }
    const land = layers.find((p) => p.depth === -1)
    if (scene.subject === 'bike') {
      assert.ok(land.y + land.h >= 214)
      continue
    }
    assert.ok(land.y <= 0 && land.y + land.h >= scene.size[1])
    for (const [at] of scene.field.bounds) {
      const left = Math.round(land.x + (scene.field.spawn[0] - at) * land.parallax)
      assert.ok(left <= 0 && left + land.w >= scene.size[0], scene.id + ' at ' + at)
    }
  }
})

test('props meet their ground anchors and leave overhead foliage in front', () => {
  const layers = (id) => planes(gallery.find((s) => s.id === id))
  const truck = layers('relic').find((p) => p.key === 'relic-truck')
  assert.deepEqual([truck.w, truck.h, truck.depth], [218, 109, 270])
  assert.equal(layers('lantern').find((p) => p.key === 'lantern-lamp').depth, -2)
  assert.deepEqual(
    layers('forge')
      .filter((p) => p.key === 'forge-cargo')
      .map((p) => p.depth),
    [270, 365],
  )
  assert.equal(layers('titan').at(-1).flip, true)
  const [back, ferns] = layers('mirror')
  assert.ok(ferns.depth > 360 && ferns.parallax > back.parallax)
  for (const [i, tree] of gallery[0].field.trees.entries()) {
    const { x, y, w, h, depth } = layers('night')[i + 1]
    assert.equal(depth, tree.y)
    assert.ok(Math.abs(x + w * tree.pivot[0] - tree.x) <= 0.5)
    assert.ok(Math.abs(y + h * tree.pivot[1] - tree.y) <= 0.5)
  }
})

test('a new landscape positions the hearth at the requested fire anchor', () => {
  const [land, hearth, front] = planes({
    renderer: 'composition',
    field: { spawn: [320, 260] },
    artwork: { land: 'a', front: 'b', hearth: 'c' },
    components: [{ kind: 'fire', x: 315, y: 255 }],
  })
  assert.equal(land.key, 'land')
  assert.deepEqual([hearth.key, hearth.x, hearth.y, hearth.depth], ['hearth', 261, 226, 255])
  assert.equal(front.key, 'front')
})
