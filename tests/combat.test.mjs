import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { attackPlan, attackSheet } from '../core/attack-art.mjs'
import { decodeImage } from '../core/png.mjs'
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
    const mixed = gameplay('Duel', true, {
      controller: 'platformer',
      rules: [],
      combat: {
        power: 20,
        cooldown: 6,
        groups: [
          { name: 'guards', count: 2 },
          { name: 'crown', boss: true, enemyHp: 9, phases: [{}, {}, {}] },
        ],
      },
    }).combat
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
    var mixed:=Combat.new(${JSON.stringify(mixed)})
    mixed.add(Vector2(620,0))
    mixed.add(Vector2(640,0))
    mixed.add(Vector2(30,0))
    var boss:=mixed.foes[2]
    assert(mixed.foes[0].kind==0 and mixed.foes[1].kind==0 and boss.kind==1)
    mixed.shoot(boss.pos,Vector2.LEFT,boss)
    mixed.step(Vector2.ZERO,Vector2.RIGHT,true,false,clear)
    assert(boss.hp==6 and boss.phase==1 and boss.shift==24 and mixed.shots.is_empty())
    for i in 23: mixed.step(Vector2.ZERO,Vector2.RIGHT,true,false,clear)
    assert(boss.hp==6 and boss.phase==1 and boss.shift==1)
    mixed.step(Vector2.ZERO,Vector2.RIGHT,true,false,clear)
    assert(boss.hp==3 and boss.phase==2 and boss.shift==24)
    for i in 46: mixed.step(Vector2.ZERO,Vector2.RIGHT,false,false,clear)
    assert(mixed.shots.size()==3 and mixed.shots[0].velocity.y*mixed.shots[2].velocity.y<0)
    mixed.step(Vector2.ZERO,Vector2.RIGHT,true,false,clear)
    assert(boss.hp==0 and mixed.kills==1 and mixed.shots.is_empty())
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

test('Separate enemy groups, weapon and boss phase count follow the brief', () => {
  for (const prompt of [
    'Combat contre deux patrouilleurs et trois archers, puis un boss à 3 phases.',
    'A platformer with two patrolling guards and three archers. Defeat a boss in three phases.',
    'Short platformer. Fight 2 patrols, 3 archers and a 3-phase boss.',
  ]) {
    const { gameplay: plan, jobs } = playPlan(prompt)
    const { groups, count, weapon } = plan.combat
    assert.equal(count, 6)
    assert.equal(weapon, 'melee')
    assert.deepEqual(
      groups.map((g) => [g.count, g.boss, g.phases.length]),
      [
        [2, false, 1],
        [3, false, 1],
        [1, true, 3],
      ],
    )
    assert.equal(groups[0].phases[0].behavior, 'patrol')
    assert.equal(groups[1].phases[0].attack, 'ranged')
    assert.deepEqual(
      groups[2].phases.map((p) => [p.at, p.attack, p.burst]),
      [
        [100, 'melee', 1],
        [67, 'ranged', 1],
        [34, 'ranged', 3],
      ],
    )
    assert.deepEqual(gameplay(prompt, plan.controller === 'platformer', plan), plan)
    const enemies = jobs.filter((j) => j.id.startsWith('enemy'))
    assert.deepEqual(
      enemies.map((j) => j.id),
      ['enemy', 'enemy2', 'enemy3'],
    )
    assert.equal(new Set(enemies.map((j) => j.key)).size, 3)
    enemies.forEach((job, i) => assert.ok(job.request.prompt.includes(groups[i].name)))
  }
  assert.equal(playPlan('Un duel sans boss.').gameplay.combat.groups, undefined)
  assert.equal(playPlan('A boss with three phases').gameplay.combat.groups[0].phases.length, 3)
  assert.equal(playPlan('Un jardin sans boss.').gameplay.combat, undefined)
  assert.equal(playPlan('Fight 3 guards with a sword and a shield.').gameplay.combat.groups, undefined)
  assert.throws(() => playPlan('Fight a boss with 7 phases.'))
})

test('Reject unplayable thresholds, ambiguous sheets and unsupported moves', () => {
  const configure = (groups) =>
    gameplay('Temple', false, { controller: 'eight-way', rules: [], combat: { groups } }).combat
  const g = { name: 'Light keeper', boss: true }
  for (const groups of [
    [],
    [g, g],
    [null],
    [{ ...g, count: 12 }, { name: 'Swarm' }],
    [{ ...g, phases: [] }],
    [{ ...g, phases: [{ at: 99 }] }],
    [{ ...g, phases: [{}, { at: 38 }, { at: 37 }] }],
    [{ ...g, enemyHp: 1 }],
    [{ ...g, phases: [{ attack: 'melee', burst: 2 }] }],
    [{ ...g, phases: [{}, { burst: 6 }] }],
    [{ ...g, phases: [{ code: 'untrusted' }] }],
    [{ ...g, behavior: 'constructor' }],
    [{ ...g, sight: 70, reach: 71 }],
  ])
    assert.throws(() => configure(groups))
  const result = configure([
    { ...g, phases: [{ behavior: 'patrol' }, { at: 45, attack: 'ranged', burst: 4, behavior: 'sentry' }] },
  ])
  assert.equal(result.groups[0].phases[1].burst, 4)
})

test('Phase instructions stay with one boss and never inflate the roster', () => {
  const roster = (s) => playPlan(s).gameplay.combat
  assert.equal(roster('Two enemies and a 3-phase boss.').count, 3)
  assert.equal(roster('Un jeu de plateforme avec des archers, des gardes et un boss à 3 phases.').count, 3)
  assert.equal(roster('Fight 2 guards and a boss with your bow.').weapon, 'ranged')
  const follow = roster(
    'A platformer with a boss. The boss has three phases. Phase 1: ranged. Phase 2 at 65%: melee. Phase 3 at 30%: 5 shots.',
  )
  assert.equal(follow.count, 1)
  assert.deepEqual(
    follow.groups[0].phases.map((p) => [p.at, p.attack, p.burst]),
    [
      [100, 'ranged', 1],
      [65, 'melee', 1],
      [30, 'ranged', 5],
    ],
  )
  const inline = roster('Affronte un boss à trois phases : 1 mêlée, 2 tir, 3 salve.')
  assert.equal(inline.count, 1)
  assert.deepEqual(
    inline.groups[0].phases.map((p) => [p.attack, p.burst]),
    [
      ['melee', 1],
      ['ranged', 1],
      ['ranged', 3],
    ],
  )
  assert.equal(roster('Fight 2 archers and a boss in two phases, one melee and one ranged.').count, 3)
})

test('Combat resolves catalogue clips per actor and phase with no extra art requests', () => {
  const text =
    'A scout shoots a laser. Fight two archers and a boss with 3 phases. Phase 1: melee claws. Phase 2: ranged ice. Phase 3: 3 fire projectiles.'
  for (const prompt of [text, 'Short platformer. ' + text]) {
    const { attackFX: fx, jobs } = playPlan(prompt)
    assert.deepEqual(
      fx.actions.map((a) => a.preset),
      ['projectiles/laser-bolt', 'projectiles/arrow', 'melee/claw-swipe', 'ice/ice-lance', 'fire/fireball'],
    )
    assert.deepEqual(
      fx.foes.map((f) => f.phases),
      [[18], [23, 28, 33]],
    )
    assert.ok(!jobs.some((j) => j.id === 'attacks'))
  }
  assert.equal(playPlan('Un village sans combat.').attackFX, undefined)
  const french = playPlan('Une archère tire des flèches. Affronte une sentinelle et un boss en trois phases.')
  assert.equal(french.attackFX.actions[0].preset, 'projectiles/arrow')
  assert.equal(french.attackFX.actions[1].preset, 'projectiles/laser-bolt')
  assert.equal(
    playPlan('Un duelliste à la rapière. Affronte un boss à deux phases.').attackFX.actions[0].preset,
    'melee/thrust',
  )
})

test('All directional combat clips fit inside their cells and identical actions share rows', () => {
  const names = [
    'sword',
    'claw',
    'double slash',
    'spear',
    'laser',
    'water',
    'arcane',
    'ice',
    'fire',
    'arrow',
    'laser',
  ]
  const groups = names.map((name, i) => ({ name, phases: [{ attack: i < 4 ? 'melee' : 'ranged' }] }))
  const plan = attackPlan('A hero.', { weapon: 'ranged', groups })
  assert.equal(plan.actions.length, names.length)
  assert.deepEqual(plan.foes.at(-1), plan.foes[4])
  const { pixels, width, height } = decodeImage(attackSheet(plan), 'attacks')
  const coverage = new Uint16Array((width * height) / 4096)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (!pixels[4 * (y * width + x) + 3]) continue
      assert.ok(x % 64 > 0 && x % 64 < 63 && y % 64 > 0 && y % 64 < 63, 'FX clipped at ' + x + ',' + y)
      coverage[(y >> 6) * 16 + (x >> 6)]++
    }
  assert.ok(coverage.every((count) => count > 0))
})

test('Explicit projectile and phase instructions take priority over scenery', () => {
  const player = (s) => playPlan(s).attackFX.actions[0].preset
  assert.equal(player('Une magicienne tire du feu sans glace. Combat.'), 'fire/fireball')
  assert.equal(player('Shoot a laser without arrows. Fight two guards.'), 'projectiles/laser-bolt')
  assert.equal(
    player('Un temple de glace. Une sorcière tire des boules de feu. Affronte 2 archers.'),
    'fire/fireball',
  )
  assert.equal(
    player('A water temple. A scout shoots a laser. Fight two sentries.'),
    'projectiles/laser-bolt',
  )
  for (const s of [
    'Fight a boss with two phases: 1 ranged ice, 2 ranged fire.',
    'Fight a boss with two phases. Phase 1: ranged ice. Phase 2: ranged fire.',
  ]) {
    const fx = playPlan(s).attackFX
    assert.deepEqual(
      fx.actions.slice(1).map((a) => a.preset),
      ['ice/ice-lance', 'fire/fireball'],
    )
  }
})
