import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { build, verify } from '../core/build.mjs'
import { createField } from '../core/field.mjs'
import { canStand, joinRoute, steerRoute, travelScale } from '../core/ground.mjs'
import { advance, createMotion, projection } from '../core/motion.mjs'
import { selectStudies, loadStudies } from '../core/studies.mjs'

test('a study project bundles only the selected scenes and tracks custom artwork', (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-studies-'))
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }))
  const root = path.join(temp, 'snow')
  const studies = selectStudies(['pass'])
  studies.pass = { tracks: 0.6, art: { land: 'sources/images/clearing.png' } }
  createField(root, undefined, false, studies)
  build(root)
  const folder = path.join(root, 'reviews/scenes')
  assert.deepEqual(fs.readdirSync(folder).sort(), ['night.html', 'pass.html'])
  const html = fs.readFileSync(path.join(folder, 'pass.html'), 'utf8')
  const data = JSON.parse(html.match(/id="data">(.+?)<\/script>/s)[1])
  assert.equal(data.levels.tracks, 0.6)
  assert.equal(
    data.artwork['pass-land'],
    fs.readFileSync(path.join(root, studies.pass.art.land), 'base64'),
  )
  verify(root)
  fs.appendFileSync(path.join(folder, 'pass.html'), 'changed')
  assert.throws(() => verify(root), /pass.html/)
})

test('unknown scenes, controls, invalid levels and misplaced art fail before rendering', () => {
  assert.throws(() => selectStudies(['unknown']), /Choose from/)
  for (const options of [
    { speed: 1 },
    { tracks: -1 },
    { tracks: 2 },
    { tracks: '1' },
    { art: { branch: 'a.png' } },
    { art: { land: '../b.png' } },
  ]) {
    assert.throws(() => loadStudies({}, { pass: options }), /Invalid/)
  }
})

test('lighting studies keep Rowan and give each effect its own playable map', (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'lighting-'))
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }))
  const root = path.join(temp, 'maps')
  const settings = { forge: { bloom: 0.75 }, lantern: { vignette: 0.25 } }
  createField(root, undefined, false, settings)
  build(root)
  const scene = (id) => {
    const html = fs.readFileSync(path.join(root, 'reviews/scenes', id + '.html'), 'utf8')
    return JSON.parse(html.match(/id="data">(.+?)<\/script>/s)[1])
  }
  const [night] = scene('night').assets
  const backgrounds = new Set([night.field.background])
  const routes = [night.field.route]
  for (const [id, strengths] of Object.entries(settings)) {
    const { artwork, actor, field, size, levels } = scene(id)
    assert.deepEqual(size, night.size)
    assert.ok(actor.png === night.variants[0].png)
    assert.deepEqual(levels, strengths)
    const land = artwork[id + '-land']
    assert.ok(land && !backgrounds.has(land), id + ' needs its own setting')
    backgrounds.add(land)
    assert.ok(field.trees.length > 0)
    for (const { slot } of field.trees) assert.ok(artwork[id + '-' + slot])
    for (const route of routes) assert.notDeepEqual(field.route, route)
    routes.push(field.route)
  }
})

test('each on-foot study allows eight-way travel and a complete Auto circuit at both speeds', () => {
  for (const { id, field } of loadStudies({}, selectStudies([]))) {
    if (id === 'velocity') continue
    const clear = (x, y) => canStand(field, x, y)
    const [x, y] = field.spawn
    assert.ok(clear(x, y), id)
    for (const dx of [-1, 0, 1]) {
      for (const dy of [-1, 0, 1]) {
        if (!dx && !dy) continue
        const avatar = createMotion(x, y)
        advance(avatar, dx, dy, false, 0.1, clear, travelScale(field, y))
        assert.equal(Math.sign(avatar.x - x), dx, id)
        assert.equal(Math.sign(avatar.y - y), dy, id)
      }
    }
    assert.ok(field.route.length >= 2 && field.route.every(([x, y]) => clear(x, y)))
    for (const running of [false, true]) {
      const player = createMotion(...field.spawn)
      let target = joinRoute(field, player)
      let reached = 0
      for (let frame = 0; frame < 60 * 60 && reached <= field.route.length; frame++) {
        const input = steerRoute(field, player, target, projection)
        if (input.target !== target) reached++
        target = input.target
        advance(player, input.dx, input.dy, running, 1 / 60, clear, travelScale(field, player.y))
        assert.ok(clear(player.x, player.y))
      }
      assert.ok(reached > field.route.length, id + ' stalled before waypoint ' + target)
    }
  }
})

test('the yard and snowfield keep a consistent scale from foreground to horizon', () => {
  const { pass, relic } = Object.fromEntries(
    loadStudies({}, selectStudies(['pass', 'relic'])).map(({ id, field }) => [id, field]),
  )
  const height = (field, y) => 72 * travelScale(field, y)
  for (const field of [relic, pass]) {
    const far = Math.min(...field.bounds.map(([, y]) => y))
    const near = Math.max(...field.bounds.map(([, , y]) => y))
    assert.ok(height(field, far) > 16)
    assert.ok(height(field, near) > 2 * height(field, far))
  }
  const [, top, , truckHeight] = relic.truck
  assert.ok(Math.abs(truckHeight - height(relic, top + truckHeight)) < truckHeight * 0.1)
  assert.ok(height(relic, 215) < 70, 'Rowan must fit through the garage door')
})
