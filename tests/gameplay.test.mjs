import test from 'node:test'
import assert from 'node:assert/strict'
import { gameplay } from '../core/gameplay.mjs'
import { playPlan } from '../exporters/play/plan.mjs'

test('Actions come from the requested behavior independently of the cast and setting', () => {
  const french = playPlan(
    'Une loutre au cirque. Jeu de plateformes avec triple saut, vol plané et ruée aérienne. Ramasse trois notes.',
  ).gameplay
  const english = playPlan('Lunar platformer. Triple jump, gliding, air dash. Collect 3 sparks.').gameplay
  assert.deepEqual(french, english)
  assert.equal(english.collect, 3)
  assert.equal(playPlan('Short platformer. Collect 8 orbs.').count, 11)
  assert.equal(playPlan('Platformer. Collect 10 coins.').count, 15)
  assert.equal(english.rules[0].charges, 2)
  assert.equal(english.rules[1].trigger, 'held')
  assert.equal(english.rules[2].when, 'air')
  assert.deepEqual(playPlan('Platformer without dash or double jump.').gameplay.rules, [])
  assert.deepEqual(
    playPlan('A city plaza without trees but with a dash').gameplay.rules.map((r) => r.trigger),
    ['press'],
  )
  assert.deepEqual(playPlan('Une plaine, sans ruée ni esquive.').gameplay, {
    controller: 'eight-way',
    rules: [],
  })
})

test('Untrusted plans cannot supply source, invalid timings or incompatible axes', () => {
  const rule = { trigger: 'press', when: 'any', duration: 0.1, effects: { boost: 430 } }
  const build = (change) => gameplay('', false, { controller: 'eight-way', rules: [{ ...rule, ...change }] })
  assert.equal(build({}).rules[0].effects.boost, 430)
  for (const change of [
    { trigger: 'constructor' },
    { code: 'pass' },
    { charges: -1 },
    { duration: Infinity },
    { duration: 0 },
    { when: 'air' },
    { effects: { lift: 123 } },
    { effects: { boost: '430; exit()' } },
    { effects: { toString: 1 } },
  ])
    assert.throws(() => build(change))
  assert.throws(() => gameplay('', false, { controller: 'platformer', rules: [] }))
  assert.throws(() => gameplay('', true, { controller: 'platformer', rules: [], collect: 2.5 }))
  assert.throws(() => gameplay('', true, { controller: 'platformer', rules: Array(9).fill(rule) }))
})
