import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync, existsSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { playPlan } from '../exporters/play/plan.mjs'
import { play } from '../exporters/play/index.mjs'
import { course } from '../exporters/platform/plan.mjs'
import { designCharacter } from '../core/models/brief.mjs'
import { generate, collect } from '../exporters/generate.mjs'
import { decodeImage, encodeRGBA } from '../core/png.mjs'

const prompt =
  'Une petite salamandre de feu explore une immense forge suspendue au-dessus d’un volcan. Plateformer en vue de côté, engrenages géants, chaînes oscillantes, plateformes mobiles et cascades de lave.'
const snow =
  'Un petit robot traverse un col enneigé, jeu de plateformes en vue de côté avec des plateformes mobiles, sans engrenages ni chaînes.'
function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), 'platform-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}
const read = (dir, key) => readFileSync(join(dir, key))
const world = (dir) => JSON.parse(read(dir, 'Godot/world.txt'))
const studio = fileURLToPath(new URL('../studio.mjs', import.meta.url))
const unfamiliar =
  'Short side-view platformer. A winged compass jumps between coral shelves in a flooded opera house.'
// Deliberately simple, distinct fixture sheets. All visual input crosses the
// same provider boundary as generated images. No subjects are bundled.
function fixture(job) {
  const { id, key } = job
  if (id === 'landscape')
    return encodeRGBA({
      width: 720,
      height: 480,
      pixels: Buffer.alloc(720 * 480 * 4, Buffer.from(key.slice(0, 6) + 'ff', 'hex')),
    })
  const cols = id === 'depth' ? 3 : ['props', 'near'].includes(id) ? 2 : 4,
    rows = id === 'poses' ? 4 : id === 'landscape' ? 1 : 2
  const width = cols * 48,
    height = rows * 32,
    pixels = Buffer.alloc(width * height * 4)
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      for (let y = 0; y < 32; y++)
        for (let x = 0; x < 48; x++) {
          const i = 4 * ((row * 32 + y) * width + col * 48 + x)
          if (id === 'landscape' || (x > 5 && x < 40 && y >= 8 + col && y < 28)) {
            pixels[i] = parseInt(key.slice(0, 2), 16)
            pixels[i + 1] = row * 47 + col * 13
            pixels[i + 2] = x * 3 + y
            pixels[i + 3] = 255
          }
        }
    }
  return encodeRGBA({ width, height, pixels })
}
const images = (jobs) => collect(jobs, fixture)
const build = (dest, story) => generate(dest, story, { images })
test('Known and unseen subjects request original images through the identical pipeline', () => {
  assert.throws(() => designCharacter('Une limace explore le désert'), /Original anatomy/)
  assert.equal(designCharacter('Une exploratrice').head, 'human')
  for (const story of [prompt, snow, unfamiliar]) {
    const plan = playPlan(story)
    assert.equal(plan.layout, 'platformer')
    assert.equal(plan.land, null)
    assert.equal(plan.actor, null)
    assert.deepEqual(
      plan.jobs.map((j) => j.id),
      ['landscape', 'poses', 'props', 'depth'],
    )
    for (const j of plan.jobs) assert.ok(j.request.prompt.includes(story))
  }
  assert.doesNotMatch(JSON.stringify(playPlan(unfamiliar)), /salamand|caldera|forge|robot/i)
  assert.equal(playPlan('Un robot sur une plateforme au milieu du marché').land, null)
})
test('One input generates shared clips for cast, Godot and Unity and respects exclusions', async (t) => {
  const dir = scratch(t),
    out = await build(join(dir, 'level'), prompt),
    actor = join(dir, 'actor')
  await generate(actor, prompt, { id: 'flint', images })
  const res = 'Unity/Assets/PixelStudio/Resources/Crossing/'
  const data = world(out)
  assert.deepEqual(JSON.parse(read(out, res + 'world.json')), data)
  assert.equal(data.platforms.filter((p) => p.hz).length, 4)
  assert.ok(data.chains.length && data.gears.length && data.falls.length)
  for (const name of readdirSync(join(out, 'Godot')).filter((x) => x.endsWith('.png'))) {
    assert.ok(read(out, 'Godot/' + name).equals(read(out, res + name.replace('.png', '.bytes'))))
  }
  assert.ok(!existsSync(join(out, 'Godot/attacks.png')))
  assert.ok(!existsSync(join(out, res + 'attacks.bytes')))
  const sheet = read(out, 'Godot/hero.png')
  assert.ok(sheet.equals(read(actor, 'reviews/characters/flint/sheet.png')))
  const { width, height, pixels } = decodeImage(sheet, 'hero')
  assert.deepEqual([width, height], [1280, 336])
  for (let row = 0; row < 6; row++)
    for (let f = 0; f < 16; f++) {
      let coverage = 0
      for (let y = 0; y < 56; y++)
        for (let x = 0; x < 80; x++) if (pixels[4 * ((row * 56 + y) * width + 80 * f + x) + 3]) coverage++
      assert.ok(coverage > 180)
    }
  const cold = await build(join(dir, 'snow'), snow),
    second = world(cold)
  assert.ok(second.snow && !second.hot && second.mobile)
  assert.equal(second.snowParticles, false)
  assert.equal(second.effects.filter((c) => c.preset === 'weather/snow').length, 1)
  assert.ok(!second.chains.length && !second.gears.length && !second.falls.length)
  for (const name of ['roue', 'treillis', 'lave', 'chute', 'chaine'])
    assert.ok(!existsSync(join(cold, 'Godot', name + '.png')))
  assert.notDeepEqual(data.platforms, second.platforms)
  for (const name of ['hero', 'panorama'])
    assert.ok(!read(cold, 'Godot/' + name + '.png').equals(read(out, 'Godot/' + name + '.png')))
  await assert.rejects(build(out, prompt), /fresh/)
})
test('Distinct front and back sprites scroll at different depths and honor exclusions', async (t) => {
  const root = scratch(t)
  const game = await build(join(root, 'depth'), unfamiliar)
  const { front, back, backWidth, span } = world(game)
  const unique = (items) =>
    new Set(items.map((l) => read(game, 'Godot/' + l.file + '.png').toString('base64'))).size
  assert.ok(unique(front) >= 4)
  assert.ok(unique(back) >= 3)
  assert.ok(front.every((l) => l.rate > 1))
  assert.ok(back.some((l) => l.rate > (backWidth - 512) / span && l.rate < 1))
  for (let i = 1; i < front.length; i++) assert.notEqual(front[i].file, front[i - 1].file)
  const off = world(await build(join(root, 'off'), unfamiliar + ' No parallax. No light.'))
  assert.deepEqual(off.front, [])
  assert.deepEqual(off.back, [])
  const clear = world(await build(join(root, 'clear'), unfamiliar + ' Sans premier plan.'))
  assert.deepEqual(clear.front, [])
  assert.ok(clear.back.length)
})
test('Light follows the brightest coherent area and ignores isolated pixels', async (t) => {
  const root = scratch(t)
  const render = async (name, x, options = '') => {
    const pixels = Buffer.alloc(960 * 400 * 4, Buffer.from([16, 21, 32, 255]))
    pixels.fill(255, 4 * 960 * 51, 4 * 960 * 51 + 4)
    if (x)
      for (let y = 132; y < 170; y++)
        pixels.fill(Buffer.from([255, 229, 169, 255]), 4 * (960 * y + x - 24), 4 * (960 * y + x + 24))
    const output = await generate(join(root, name), unfamiliar + options, {
      images: (jobs) =>
        collect(jobs, (j) =>
          j.id === 'landscape' ? encodeRGBA({ width: 960, height: 400, pixels }) : fixture(j),
        ),
    })
    return world(output)
  }
  const left = await render('left', 200),
    right = await render('right', 760)
  for (const [world, x] of [
    [left, 200],
    [right, 760],
  ]) {
    const glow = world.back.find((l) => l.file === 'glow')
    assert.ok(Math.abs((glow.x + glow.w / 2) / world.backWidth - x / 960) < 0.04)
    assert.ok(glow.r > glow.b && glow.pulse > 0)
    assert.equal(glow.rate, (world.backWidth - 512) / world.span)
    assert.ok(world.back.some((l) => l.file === 'rays'))
  }
  for (const level of [await render('dark', 0), await render('off', 760, ' Sans effets de lumière.')])
    assert.ok(!level.back.some((l) => l.file === 'rays' || l.file === 'glow'))
})
test('Host responses are bound to exact jobs and no failed render leaves a partial project', async (t) => {
  const dir = scratch(t),
    out = join(dir, 'out')
  const paths = {}
  for (const job of playPlan(unfamiliar).jobs) {
    const file = join(dir, job.id + '.png')
    paths[job.key] = file
    writeFileSync(file, fixture(job))
  }
  const run = (story) =>
    execFileSync(process.execPath, [studio, 'play', out, story], {
      input: JSON.stringify(paths) + '\n',
      stdio: 'pipe',
      env: { ...process.env, PIXEL_STUDIO_IMAGEGEN: '' },
    })
  assert.throws(() => run(snow), /Missing PNG/)
  assert.ok(!existsSync(out))
  await assert.rejects(
    generate(out, unfamiliar, {
      images: async (jobs) => ({ ...(await images(jobs)), props: Buffer.alloc(10) }),
    }),
    /PNG/,
  )
  assert.ok(!existsSync(out))
  await assert.rejects(
    collect(playPlan(prompt).jobs, () => Buffer.alloc(1)),
    /Duplicate/,
  )
  paths.gameplay = {
    controller: 'platformer',
    rules: [{ trigger: 'press', when: 'air', charges: 2, duration: 0.1, effects: { lift: 274, boost: 319 } }],
    collect: 3,
  }
  paths.effects = [
    { preset: 'holy/feather-burst', event: 'jump' },
    { preset: 'holy/feather-burst', event: 'land' },
  ]
  run(unfamiliar)
  const { effects } = world(out)
  assert.deepEqual(JSON.parse(read(out, 'plan.json')).effects, paths.effects)
  assert.equal(effects.length, 2)
  assert.equal(effects[0].file, effects[1].file)
  const png = read(out, 'Godot/' + effects[0].file + '.png')
  assert.deepEqual(
    png,
    read(out, 'Unity/Assets/PixelStudio/Resources/Crossing/' + effects[0].file + '.bytes'),
  )
  assert.ok(decodeImage(png, 'jump').pixels.some((v, i) => i % 4 === 3 && v))
  assert.deepEqual(JSON.parse(read(out, 'gameplay.json')), paths.gameplay)
  assert.deepEqual(JSON.parse(read(out, 'plan.json')).gameplay, paths.gameplay)
  assert.deepEqual(world(out).tokens, [1, 3, 5])
  assert.equal(world(out).platforms.length, 7)
  assert.ok(world(out).platforms.every((p) => !p.hz))
  const file = join(dir, 'world.json')
  writeFileSync(file, JSON.stringify({ landscape: '../missing.png' }))
  assert.throws(() => play(join(dir, 'unsafe'), unfamiliar, file), /Forbidden/)
})
test('Unlisted projected actors supply full eight-way sheets without a body preset', async (t) => {
  const prompt = 'A sentient chandelier gliding through a mosaic courtyard. Fireflies at dusk.'
  const plan = playPlan(prompt)
  assert.equal(plan.actor, null)
  assert.deepEqual(
    plan.jobs.map((j) => j.id),
    ['landscape', 'rest', 'contact', 'passing', 'opposite', 'near'],
  )
  const root = await generate(join(scratch(t), 'game'), prompt, {
    images: (jobs) =>
      collect(jobs, (job, ref) => {
        if (job.reference) assert.ok(ref.equals(fixture(jobs[1])))
        return fixture(job)
      }),
  })
  const scene = JSON.parse(read(root, 'Godot/scenes.json')).scenes[0]
  assert.equal(scene.effects[0].preset, 'weather/fireflies')
  const fx = scene.effects[0].file
  assert.deepEqual(
    read(root, 'Godot/' + fx + '.png'),
    read(root, 'Unity/Assets/PixelStudio/Resources/Crossing/' + fx + '.bytes'),
  )
  assert.equal(scene.layers.filter((x) => x.depth === 9999).length, 4)
  for (let gait = 0; gait < 3; gait++) {
    const name = scene.sprite + gait
    const bytes = read(root, 'Godot/' + name + '.png')
    assert.ok(bytes.equals(read(root, 'Unity/Assets/PixelStudio/Resources/Crossing/' + name + '.bytes')))
    const { width, height } = decodeImage(bytes, name)
    assert.deepEqual([width, height], [3840, 1280])
  }
})
test('Host can supply enemy art and combat intent even for an unfamiliar metaphor', (t) => {
  const dir = scratch(t),
    out = join(dir, 'encounter')
  const story = 'A curious wind steals the last lantern. Side-view platformer.'
  const plan = playPlan(story)
  const extra = JSON.parse(execFileSync(process.execPath, [studio, 'play-plan', story, '--enemy']))
  const paths = {
    gameplay: {
      ...plan.gameplay,
      combat: { count: 2, behavior: 'sentry', weapon: 'ranged', required: true },
    },
  }
  for (const job of [...plan.jobs, extra]) {
    const file = join(dir, job.id + '.png')
    paths[job.key] = file
    writeFileSync(file, fixture(job))
  }
  execFileSync(process.execPath, [studio, 'play', out, story], {
    input: JSON.stringify(paths) + '\n',
    env: { ...process.env, PIXEL_STUDIO_IMAGEGEN: '' },
  })
  const scene = world(out)
  const effects = read(out, 'Godot/attacks.png')
  assert.deepEqual(effects, read(out, 'Unity/Assets/PixelStudio/Resources/Crossing/attacks.bytes'))
  const { width, height } = decodeImage(effects, 'attacks')
  assert.deepEqual([width, height], [1024, (13 + scene.attackFX.actions.length * 5) * 64])
  assert.deepEqual(scene.attackFX, JSON.parse(read(out, 'plan.json')).attackFX)

  assert.equal(scene.enemies.length, 2)
  assert.equal(scene.combat.weapon, 'ranged')
  assert.deepEqual(scene.combat, JSON.parse(read(out, 'gameplay.json')).combat)
  assert.deepEqual(
    read(out, 'Godot/enemy.png'),
    read(out, 'Unity/Assets/PixelStudio/Resources/Crossing/enemy.bytes'),
  )
})
test('Procedural jumps fit the flight envelope even at opposite extremes of travel', () => {
  for (const count of [7, 11, 15])
    for (let seed = 1; seed < 512; seed++) {
      const { platforms, checkpoint } = course({ count, seed, mobile: true })
      for (const i of [0, checkpoint, count - 1]) assert.equal(platforms[i].hz, 0)
      for (let i = 1; i < count; i++) {
        const a = platforms[i - 1],
          b = platforms[i]
        const climb = a.y - b.y + a.dy + b.dy
        const gap = b.x - a.x - a.w + a.dx + b.dx
        const range = 192 * (0.35 + Math.sqrt((2 * (72 - climb)) / 2115.9184))
        assert.ok(gap + 13 <= range, 'unreachable platform ' + i)
      }
    }
})
for (const [id, story] of [
  ['forge', prompt],
  ['snow', snow],
  ['combat', 'Short side-view platformer. Defeat two patrolling enemies with a sword.'],
  ['air', unfamiliar + ' Double jump, dash and collect 3 lights.'],
])
  test('Godot plays every jump at 60 Hz: ' + id, { skip: !process.env.PIXEL_GODOT }, async (t) => {
    const dir = scratch(t),
      project = await build(join(dir, 'game'), story)
    const output = execFileSync(
      process.env.PIXEL_GODOT,
      [
        '--headless',
        '--path',
        join(project, 'Godot'),
        '--quit-after',
        '10',
        '--log-file',
        join(dir, 'engine.log'),
      ],
      {
        env: {
          ...process.env,
          PIXEL_CAPTURE: dir,
          PIXEL_LOG: '1',
          PIXEL_ABILITIES: id === 'air' ? '1' : '0',
        },
        encoding: 'utf8',
        timeout: 30000,
      },
    )
    assert.match(output, /END .* 0 true/)
    if (id === 'combat') {
      const trace = read(dir, 'combat.csv').toString().trim().split('\n')
      const states = trace.map((row) => row.split(',')[3])
      for (const state of ['patrol', 'chase', 'windup', 'recover', 'dead']) assert.ok(states.includes(state))
      assert.equal(trace.at(-1).split(',')[1], '2')
      assert.ok(trace.some((row) => Number(row.split(',')[0]) < 5))
    }
    if (id === 'air') {
      const frames = read(dir, 'ability.csv')
        .toString()
        .trim()
        .split('\n')
        .map((l) => l.split(',').map(Number))
      assert.equal(frames[17][4], 345)
      assert.ok(frames[17][7] < frames[16][7])
      assert.equal(frames[28][4], 0)
      assert.equal(frames[28][6], 0)
      assert.equal(frames[40][5], 396)
      assert.ok(frames[41][1] - frames[40][1] > 6)
      assert.equal(frames[53][5], 0)
      assert.equal(frames.at(-1)[6], 1)
    }
    const rows = read(dir, 'positions.csv')
      .toString()
      .trim()
      .split('\n')
      .map((r) => Number(r.split(',')[3]))
    assert.deepEqual(
      [...new Set(rows.filter((i) => i >= 0))],
      world(project).platforms.map((_, i) => i),
    )
  })

test('The host can resolve an implicit roster into independent native sprite sheets', (t) => {
  const dir = scratch(t),
    out = join(dir, 'roster')
  const story = 'Side-view platformer. A clock silences the bells and the great chime.'
  const plan = playPlan(story)
  const gameplay = {
    ...plan.gameplay,
    combat: {
      groups: [
        { name: 'bells', count: 2 },
        { name: 'great chime', boss: true },
      ],
    },
  }
  const extra = JSON.parse(
    execFileSync(process.execPath, [studio, 'play-plan', story, '--enemy', JSON.stringify(gameplay)]),
  )
  assert.deepEqual(
    extra.map((j) => j.id),
    ['enemy', 'enemy2'],
  )
  const paths = { gameplay, effects: [{ preset: 'spawn/disintegrate', event: 'kill' }] }
  for (const j of [...plan.jobs, ...extra]) {
    paths[j.key] = join(dir, j.id + '.png')
    writeFileSync(paths[j.key], fixture(j))
  }
  const exportPlan = (p) =>
    execFileSync(process.execPath, [studio, 'play', out, story], {
      input: JSON.stringify(p) + '\n',
      stdio: 'pipe',
      env: { ...process.env, PIXEL_STUDIO_IMAGEGEN: '' },
    })
  const partial = { ...paths }
  delete partial[extra[1].key]
  assert.throws(() => exportPlan(partial), /Incomplete image response/)
  exportPlan(paths)
  assert.equal(world(out).enemies.length, 3)
  assert.deepEqual(
    world(out).effects.map((c) => c.group),
    [1, 2],
  )
  for (const [i, j] of extra.entries()) {
    const data = read(out, 'Godot/' + j.id + '.png')
    assert.deepEqual(data, read(out, 'Unity/Assets/PixelStudio/Resources/Crossing/' + j.id + '.bytes'))
    assert.equal(decodeImage(data).width, 256 * (i + 1))
  }
})
