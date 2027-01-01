import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { passagePlan, recipeFor } from '../core/passage/plan.mjs'
import { prepare, passage, verifyPassage } from '../core/passage/index.mjs'
import { atlasCells } from '../core/passage/costume.mjs'
import { hash } from '../core/io.mjs'
const scout = 'Une éclaireuse traverse la halte engloutie'
const winter = 'La gardienne du givre traverse un aqueduc en manteau indigo sous la neige.'
const dir = (t) => {
  const root = fs.mkdtempSync(join(tmpdir(), 'passage-test-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  return root
}
test('A single prompt sets distinct actors, light, weather and near layers', () => {
  assert.partialDeepStrictEqual(recipeFor(scout), {
    actor: 'scout',
    land: 'halt',
    wet: true,
    foreground: 'marsh',
    parallax: true,
  })
  assert.partialDeepStrictEqual(recipeFor(winter), {
    actor: 'warden',
    land: 'observatory',
    snow: true,
    cold: true,
    wet: false,
    foreground: 'pine',
  })
  assert.partialDeepStrictEqual(
    recipeFor('Red fox at a railway station at night, no foreground, no mist, no rays'),
    { actor: 'cast', cold: true, parallax: false, beams: 0, mist: 0 },
  )
  const fresh = passagePlan('Une alchimiste traverse un canyon au crépuscule')
  assert.equal(fresh.actor, null)
  assert.equal(fresh.land, null)
  assert.match(fresh.art.atlas, /4 COLUMN/)
  assert.ok(fresh.studies.library.length)
  assert.throws(() => recipeFor(scout, { path: [50, 1] }), /path/)
  assert.throws(() => recipeFor(scout, { zones: [{}] }), /depth/)
  assert.throws(() => atlasCells(Buffer.alloc(256 * 128 * 4, 255), 256, 128), /opaque/)
})
test('Approved V02 renders the same pixels at rest, in motion and in light', async (t) => {
  const root = join(dir(t), 'review')
  await passage(root, scout, undefined, true)
  const expected = {
    0: 'd267f69720fd0bda28e3fdb3ab3af07f631501a67e8a5bdba3d261f4b591dc11',
    354: 'e43bb222c811ebdc0f50f0b5466d764997a4ce81b5ecd6cd56af72de86191144',
    619: '0d7719ca718a460284d323b7f061577acbf415ea120d5d373a5a44a0e3f1d77c',
  }
  for (const [i, digest] of Object.entries(expected))
    assert.equal(hash(fs.readFileSync(join(root, 'frame-' + i + '.png'))), digest)
  assert.equal(verifyPassage(root).frames, 6)
  await assert.rejects(passage(root, scout, undefined, true), /new passage/)
  fs.appendFileSync(join(root, 'direction.json'), ' ')
  assert.throws(() => verifyPassage(root), /Changed/)
})
test('Fresh art gets a fitted route, a new skeleton binding and lighting without scene coordinates', (t) => {
  const root = dir(t),
    file = join(root, 'new.json')
  for (const name of ['observatory', 'warden'])
    fs.copyFileSync('core/passage/art/' + name + '.png', join(root, name + '.png'))
  const config = { landscape: 'observatory.png', costume: 'warden.png' }
  fs.writeFileSync(file, JSON.stringify(config))
  const prompt = 'Une voyageuse en manteau avec une écharpe au clair de lune sous la neige.'
  const shot = prepare(prompt, file)
  assert.equal(shot.recipe.actor, 'atlas')
  assert.equal(shot.recipe.land, 'custom')
  assert.equal(shot.recipe.wet, false)
  assert.ok(Math.abs(shot.recipe.path[1] - 0.204) < 0.03)
  assert.ok(shot.plan.lamps.some(([x, y]) => Math.hypot(x - 96, y - 183) < 10))
  const a = shot.shot(310)
  assert.notDeepEqual(a, shot.shot(330))
  const without = { ...config, parallax: false }
  fs.writeFileSync(file, JSON.stringify(without))
  const b = prepare(prompt, file).shot(310)
  assert.notDeepEqual(a, b)
  fs.writeFileSync(file, JSON.stringify({ ...config, landscape: '../outside.png' }))
  assert.throws(() => prepare(prompt, file), /Forbidden path/)
})
