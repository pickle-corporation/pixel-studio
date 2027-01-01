import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../core/effects.mjs'
import { effectPlan } from '../core/scene-effects.mjs'
import { findEffects } from '../core/effect-search.mjs'

const keys = (prompt) => findEffects(prompt).map((e) => e.preset)
test('Every PixelFX path and every catalogue title resolve to just that effect', () => {
  const { entries } = catalog()
  assert.equal(entries.length, 244)
  for (const { key, title } of entries) {
    assert.deepEqual(findEffects(key), [{ preset: key, explicit: true, clause: key }])
    assert.deepEqual(findEffects(title), [{ preset: key, explicit: false, clause: title }])
  }
})

test('Natural requests resolve accented French, catalogue tags, plurals and exclusions', () => {
  assert.deepEqual(keys('des lucioles et des aurores boréales sans brouillard'), [
    'weather/fireflies',
    'weather/aurora',
  ])
  assert.deepEqual(keys('A glowing forest with falling leaves and fireflies.'), [
    'weather/falling-leaves',
    'weather/fireflies',
  ])
  assert.deepEqual(keys('No rain but fog, with northern lights.'), ['weather/fog', 'weather/aurora'])
  assert.deepEqual(keys('Sans pluie ni neige, avec des pétales de cerisier dans le vent.'), [
    'weather/cherry-blossoms',
  ])
  assert.deepEqual(keys('Dégage des spores à chaque saut.'), ['nature/spore-burst'])
  assert.deepEqual(
    effectPlan('Brume, brouillard et fog. No weather/rain. Diffuse mist. weather/fog.', { rules: [] }),
    [{ preset: 'weather/fog', event: 'weather' }],
  )
  assert.deepEqual(keys('weather/not-in-the-registry'), [])
})

test('Action and effect stay together even across adjacent triggers', () => {
  assert.deepEqual(
    findEffects('Une gerbe de plumes à chaque saut et une nova de givre à chaque élimination.'),
    [
      { preset: 'holy/feather-burst', clause: 'Une gerbe de plumes à chaque saut', explicit: false },
      { preset: 'ice/frost-nova', clause: 'une nova de givre à chaque élimination', explicit: false },
    ],
  )
  assert.match(findEffects('Au saut, une explosion de mana.')[0].clause, /saut/)
  assert.match(findEffects('Dash with sparks.')[0].clause, /Dash/)
})

test('Specific phrases win over substrings and generic combat or cast labels', () => {
  assert.deepEqual(keys('Fire tornado and a fire ring. A storm cloud. Lightning strike.'), [
    'fire/fire-tornado',
    'fire/fire-ring',
    'lightning/storm-cloud',
    'lightning/lightning-strike',
  ])
  assert.deepEqual(keys('Pluie de météores et tempête de neige.'), ['fire/meteor', 'weather/blizzard'])
  assert.deepEqual(
    keys('The player fights three ghosts in a frozen temple. Magic, fire, combat and ranged attacks.'),
    [],
  )
  assert.deepEqual(keys('Un papillon de nuit patrouille. Le personnage tire des perles de vapeur.'), [])
  assert.deepEqual(keys('A summer meadow with butterflies.'), ['critters/butterfly'])
})
