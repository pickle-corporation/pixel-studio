import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { gameplay } from '../core/gameplay.mjs'
import { playPlan, fieldEnemies } from '../exporters/play/plan.mjs'

test('Opponents, controller and stats follow intent independently of visual subject', () => {
  const plan = playPlan(
    'Une boussole tire des éclairs. Jeu de plateformes. Vaincre deux sentinelles qui lancent des projectiles.',
  )
  const cfg = plan.gameplay.combat
  assert.deepEqual(
    [cfg.count, cfg.behavior, cfg.weapon, cfg.attack, cfg.required],
    [2, 'sentry', 'ranged', 'ranged', true],
  )
  assert.equal(plan.jobs.filter((j) => j.id === 'enemy').length, 1)
  const field = playPlan('Explore a market and fight four patrolling enemies with a sword.')
  assert.equal(field.gameplay.controller, 'eight-way')
  assert.equal(field.gameplay.combat.count, 4)
  assert.equal(field.gameplay.combat.behavior, 'patrol')
  assert.equal(field.gameplay.combat.weapon, 'melee')
  assert.equal(playPlan('Un village. Deux sentinelles tirent des flèches.').gameplay.combat.attack, 'ranged')
  assert.equal(playPlan('Short platformer. Defeat 10 guards.').count, 15)
  for (const prompt of [
    'Defeat 2 sentries. Player shoots arrows.',
    'Une archère affronte trois ennemis avec son arc.',
  ]) {
    const c = playPlan(prompt).gameplay.combat
    assert.deepEqual([c.weapon, c.attack], ['ranged', 'melee'])
  }
  for (const prompt of [
    'A village with friendly monsters. No combat.',
    'Des monstres amicaux dans la serre. Aucun combat.',
    'Platformer without combat or enemies',
    'Un jardin sans ennemis ni combat, avec une esquive.',
    'A peaceful village with a friendly archer.',
    'Explore une plage',
  ]) {
    const plan = playPlan(prompt)
    assert.equal(plan.gameplay.combat, undefined)
    assert.ok(!plan.jobs.some((j) => j.id === 'enemy'))
  }
})

test('Untrusted combat settings stay bounded and strictly typed', () => {
  const configure = (combat) =>
    gameplay('Temple', false, { controller: 'eight-way', rules: [], combat }).combat
  assert.equal(configure({ count: 2, windup: 24, attack: 'ranged' }).reach, 155)
  for (const combat of [
    null,
    [],
    { speed: -1 },
    { windup: 0 },
    { hp: 3.5 },
    { count: 40 },
    { behavior: 'constructor' },
    { weapon: 'exec' },
    { required: 1 },
    { reach: 110, sight: 80 },
    { code: 'unsafe' },
  ])
    assert.throws(() => configure(combat))
})

test('No enemy spawns inside or behind an impassable wall', () => {
  const field = {
    bounds: [
      [50, 100, 400],
      [850, 100, 400],
    ],
    spawn: [240, 210],
    rocks: [],
    walls: [
      [
        [280, 100],
        [320, 100],
        [320, 400],
        [280, 400],
      ],
    ],
  }
  const { enemies } = fieldEnemies({ count: 4 }, field)
  assert.equal(enemies.length, 4)
  assert.ok(enemies.every((p) => p.x < 280))
  assert.throws(
    () =>
      fieldEnemies(
        { count: 2 },
        {
          ...field,
          bounds: [
            [205, 150, 230],
            [260, 150, 230],
          ],
        },
      ),
    /reachable/,
  )
})

test(
  'Native simulation blocks cover, respects dodge and damage windows, and retires defeated attackers',
  { skip: !process.env.PIXEL_GODOT },
  (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'combat-'))
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    const cfg = gameplay('Duel', true).combat
    const code = readFileSync(new URL('../exporters/Combat.gd', import.meta.url), 'utf8')
    writeFileSync(join(dir, 'project.godot'), 'config_version=5\n')
    writeFileSync(
      join(dir, 'probe.gd'),
      `extends SceneTree
${code}
func _initialize():
    var cfg := ${JSON.stringify({ ...cfg, enemyHp: 2, windup: 8, recovery: 10 })}
    var battle := Combat.new(cfg)
    battle.add(Vector2(24,0))
    var clear := func(_p): return true
    var wall := func(p): return p.x<9 or p.x>17
    for i in 40: battle.step(Vector2.ZERO,Vector2.RIGHT,true,false,wall)
    assert(battle.hp==cfg.hp and battle.foes[0].hp==2)
    for i in 9: battle.step(Vector2.ZERO,Vector2.RIGHT,false,true,clear)
    assert(battle.hp==cfg.hp and battle.foes[0].state=="recover")
    for i in 40: battle.step(Vector2.ZERO,Vector2.RIGHT,false,false,clear)
    assert(battle.hp==cfg.hp-1)
    for i in 45: battle.step(Vector2.ZERO,Vector2.RIGHT,true,false,clear)
    assert(battle.kills==1 and battle.foes[0].state=="dead")
    var health:=battle.hp
    for i in 90: battle.step(Vector2.ZERO,Vector2.RIGHT,false,false,clear)
    assert(health==battle.hp)
    cfg.attack="ranged"
    cfg.reach=150
    cfg.recovery=65
    var turret:=Combat.new(cfg)
    turret.add(Vector2(-90,0))
    for i in 9: turret.step(Vector2.ZERO,Vector2.RIGHT,false,false,clear)
    assert(turret.shots.size()==1)
    for i in 50: turret.step(Vector2(0,60),Vector2.RIGHT,false,false,clear)
    assert(turret.hp==cfg.hp and turret.shots.is_empty())
    print("combat checks passed")
    quit()
`,
    )
    const out = execFileSync(
      process.env.PIXEL_GODOT,
      [
        '--headless',
        '--path',
        dir,
        '--script',
        'probe.gd',
        '--quit-after',
        '3',
        '--log-file',
        join(dir, 'engine.log'),
      ],
      { timeout: 15000, encoding: 'utf8' },
    )
    assert.match(out, /combat checks passed/)
  },
)
