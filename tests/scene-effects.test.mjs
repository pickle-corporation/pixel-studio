import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { playPlan } from '../exporters/play/plan.mjs'
import { effectPlan } from '../core/scene-effects.mjs'

test('All catalogue IDs resolve inside a playable plan without adding mechanics', () => {
  const entries = JSON.parse(execFileSync(process.execPath, ['studio.mjs', 'effect-catalog']))
  assert.equal(entries.length, 244)
  for (const entry of entries) {
    const plan = playPlan(entry.preset)
    assert.deepEqual(
      plan.effects.map((c) => c.preset),
      [entry.preset],
    )
    assert.deepEqual(plan.gameplay, { controller: 'eight-way', rules: [] })
  }
})

test('Environment, movement and combat choose independent event bindings', () => {
  const story = 'Side view platformer. A wizard shoots fireballs. Fight a boss with 3 phases.'
  const base = playPlan(story)
  assert.deepEqual(base.effects, [])
  assert.equal(base.attackFX.actions[0].preset, 'fire/fireball')
  const plan = playPlan(
    story +
      ' Des lucioles sans pluie. Une gerbe de plumes à chaque saut, une nova de givre à la mort d’un ennemi. À chaque attaque du boss en phase 2, un arc électrique. Phase 3: lightning strike.',
  )
  assert.deepEqual(plan.effects, [
    { preset: 'weather/fireflies', event: 'weather' },
    { preset: 'holy/feather-burst', event: 'jump' },
    { preset: 'ice/frost-nova', event: 'kill' },
    { preset: 'lightning/spark-arc', event: 'enemy', phase: 2 },
    { preset: 'lightning/lightning-strike', event: 'phase', phase: 3 },
  ])
  assert.equal(plan.gameplay.combat.count, 1)
  assert.equal(plan.gameplay.combat.groups[0].phases.length, 3)
})

test('Repeated presets retain distinct events, phases and actor roles', () => {
  const sparks = playPlan(
    'Side-view platformer. Des étincelles à chaque saut et des étincelles à chaque atterrissage.',
  )
  assert.deepEqual(
    sparks.effects.map((c) => c.event),
    ['jump', 'land'],
  )
  const boss = playPlan(
    'Un mage affronte un boss à trois phases avec des étincelles à chaque impact. Phase 2: fireball. Phase 3: fireball.',
  )
  assert.deepEqual(
    boss.effects.map((c) => [c.event, c.phase]),
    [
      ['hit', undefined],
      ['phase', 2],
      ['phase', 3],
    ],
  )
  assert.deepEqual(playPlan('An archer shoots arrows against a boss with three phases.').effects, [])
  assert.equal(playPlan('A player can jump/dash.').gameplay.rules.length, 1)
})

test('Automatic suggestions prioritize direct requests within the scene budget', () => {
  const { effects } = playPlan(
    'Rain, storm, fireflies, fog, snow, falling leaves, clouds, lightning strike, aurora, weather/cherry-blossoms.',
  )
  assert.equal(effects.length, 8)
  assert.equal(effects[0].preset, 'weather/cherry-blossoms')
})

test('Host may refine or omit effects but cannot inject files, events or unreachable phases', () => {
  const plan = playPlan('Fight a boss with two phases. Fireflies.')
  const bind = (items) => effectPlan(plan.prompt, plan.gameplay, plan.attackFX, items)
  const phase = { preset: 'ice/frost-nova', event: 'phase', phase: 2 }
  assert.deepEqual(bind([phase, phase]), [phase])
  assert.deepEqual(bind([]), [])
  for (const item of [
    { preset: '../unknown' },
    { ...phase, file: 'local' },
    { ...phase, event: 'script' },
    { ...phase, phase: 3 },
    { ...phase, phase: 1 },
    { ...phase, event: 'jump' },
    { ...phase, event: 'aura' },
    { preset: 'weather/rain', event: 'hit' },
  ])
    assert.throws(() => bind([item]), /effect|phase/i)
  assert.throws(() => bind(Array(9).fill(phase)), /eight/)
})
