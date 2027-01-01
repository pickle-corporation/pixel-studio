import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { loadProject } from '../core/project.mjs'
import { snapshot } from '../core/io.mjs'
import { loadCompositions, scenes } from '../core/scenes.mjs'

const root = 'examples/crossing'
const snap = snapshot(root)
const [asset] = loadProject(root).project.assets
const recipe = {
  title: 'The Thaw',
  subject: 'knight',
  art: { land: 'sources/images/clearing.png' },
  field: {
    bounds: [
      [20, 200, 320],
      [620, 250, 310],
    ],
    rocks: [[510, 265, 14, 8]],
    spawn: [305, 290],
    route: [
      [300, 290],
      [510, 295],
    ],
    facing: 'w',
    perspective: { horizon: 180, unit: 119 },
  },
  components: [
    { kind: 'water', strength: 0.75, x: 290, y: 280, w: 60, h: 12 },
    { kind: 'haze', strength: 0 },
    { kind: 'snow', strength: 1 },
  ],
}

test('a clear start and destination cannot hide an impassable obstacle on Auto', () => {
  const field = { ...recipe.field, rocks: [[405, 292, 20, 45]] }
  assert.throws(() => loadCompositions(snap, { thaw: { ...recipe, field } }), /Auto walk/)
})

test('the skill example builds a playable web page and the same single scene in both engines', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-example-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const doc = fs.readFileSync('docs/scenes.md', 'utf8')
  const spec = JSON.parse(doc.split('```json')[1].split('```')[0])
  const { frostwatch } = spec
  const file = (name) => path.join(root, name)
  fs.mkdirSync(file('sources/images'), { recursive: true })
  fs.copyFileSync('viewer/studies/pass-land.png', file(frostwatch.art.land))
  fs.writeFileSync(file('recipe.json'), JSON.stringify(spec))
  const run = (...args) => execFileSync(process.execPath, ['studio.mjs', ...args])
  run('compose', file('Project'), file('recipe.json'))
  run('native', file('Project'), 'frostwatch', file('Games'))
  const html = fs.readFileSync(file('Project/reviews/scenes/frostwatch.html'), 'utf8')
  const web = JSON.parse(html.match(/id="data">(.+?)<\/script>/s)[1])
  assert.partialDeepStrictEqual(web.components, frostwatch.components)
  assert.equal(web.subject, frostwatch.subject)
  assert.equal(web.atmosphere.profile, 'frost')
  assert.equal(web.levels.atmosphere, 1)
  assert.ok(web.artwork.mist)
  for (const dir of ['Godot', 'Unity/Assets/PixelStudio/Resources/Crossing']) {
    const { scenes } = JSON.parse(fs.readFileSync(file('Games/' + dir + '/scenes.json')))
    assert.deepEqual(
      scenes.map((s) => s.id),
      ['frostwatch'],
    )
    const [scene] = scenes
    assert.equal(scene.subject, web.subject)
    assert.deepEqual([scene.spawn.x, scene.spawn.y], web.field.spawn)
    assert.deepEqual(scene.fx, web.components)
    assert.deepEqual(scene.air, web.atmosphere.layers)
    assert.equal(scene.climate, web.atmosphere.profile)
    const fileName = dir === 'Godot' ? 'mist.png' : 'mist.bytes'
    assert.equal(fs.readFileSync(file('Games/' + dir + '/' + fileName), 'base64'), web.artwork.mist)
  }
})

test('scene list preserves world size, playable subject and viewport across the gallery', () => {
  const list = scenes(asset)
  assert.equal(list.length, 14)
  assert.equal(list[0].id, 'night')
  assert.equal(list[0].artwork['night-land'], snap.read(recipe.art.land).toString('base64'))
  for (const scene of list) {
    const scrolling = ['night', 'lantern', 'forge'].includes(scene.id)
    assert.deepEqual(scene.view, scrolling ? [480, 270] : [640, 360])
    assert.deepEqual(scene.size, scrolling ? [768, 384] : [640, 360])
    const subject = { mirror: 'knight', velocity: 'bike' }[scene.id] ?? 'rowan'
    assert.equal(scene.subject, subject)
    if (subject !== 'bike') assert.ok(scene.field.spawn)
  }
  assert.deepEqual(list.find((s) => s.id === 'mirror').effects, { reflection: 1 })
  assert.equal(list.find((s) => s.id === 'pass').renderer, 'snow')
  assert.deepEqual(scenes({ ...asset, studies: undefined }), [list[0]])
})

test('custom composition shares its art, placement and disabled effects across renderers', () => {
  for (const subject of ['knight', 'rowan']) {
    const studies = loadCompositions(snap, { thaw: { ...recipe, subject } })
    const [, scene] = scenes({ ...asset, studies })
    assert.equal(scene.id, 'thaw')
    assert.equal(scene.subject, subject)
    assert.equal(scene.renderer, 'composition')
    assert.deepEqual(scene.components, recipe.components)
    assert.deepEqual(scene.effects, { water: 0.75, haze: 0, snow: 1 })
    assert.deepEqual(scene.effects, studies[0].levels)
    assert.equal(scene.artwork.land, snap.read(recipe.art.land).toString('base64'))
  }
})

test('rejects invalid scene ids, references, paths and effects before building a scene', () => {
  for (const id of ['night', 'crossing', 'mirror', '../a', '__proto__'])
    assert.throws(() => loadCompositions(snap, { [id]: recipe }), /scene id/)
  for (const change of [
    { art: { land: 'sources/images/../out.png' } },
    { title: '' },
    { subject: 'bike' },
    { components: [] },
    { components: [{ kind: 'sun', strength: 1 }] },
    { components: [recipe.components[0], recipe.components[0]] },
    { components: [{ kind: 'fire', strength: 2 }] },
    { components: [{ kind: 'water', strength: 1, w: -1 }] },
    { components: [{ kind: 'water', strength: 1, y: NaN }] },
  ])
    assert.throws(() => loadCompositions(snap, { thaw: { ...recipe, ...change } }), /scene/)
  for (const change of [
    {
      bounds: [
        [20, 20, 300],
        [20, 20, 300],
      ],
    },
    { rocks: [[40, 50, 0, 3]] },
    { spawn: [510, 265] },
    { facing: 'north' },
    {
      route: [
        [20, 290],
        [630, 290],
      ],
    },
    { perspective: { horizon: 220, unit: 100 } },
  ]) {
    const field = { ...recipe.field, ...change }
    assert.throws(() => loadCompositions(snap, { thaw: { ...recipe, field } }), /scene/)
  }
})

test('existing and opted-out scenes keep the authored effects', () => {
  for (const setting of [{}, { atmosphere: false }]) {
    const [scene] = loadCompositions(snap, { legacy: { ...recipe, ...setting } })
    assert.equal(scene.atmosphere, undefined)
    assert.equal(scene.levels.atmosphere, undefined)
  }
  const [plain] = loadCompositions(snap, {
    plain: { ...recipe, atmosphere: false, components: [] },
  })
  assert.deepEqual(plain.effects, {})
  const [scene] = loadCompositions(snap, {
    fresh: { ...recipe, atmosphere: 'auto', components: [] },
  })
  assert.equal(scene.levels.atmosphere, 1)
})
