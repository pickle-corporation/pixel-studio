import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { designCharacter } from '../core/models/brief.mjs'
import { paintPose } from '../core/models/actor.mjs'
import { createCast, sceneActor } from '../core/cast.mjs'
import { verify } from '../core/build.mjs'

const run = (...args) => execFileSync(process.execPath, ['studio.mjs', ...args], { stdio: 'pipe' })
const example = (name) =>
  JSON.parse(
    fs
      .readFileSync('docs/' + name + '.md', 'utf8')
      .split('```json')[1]
      .split('```')[0],
  )
function workspace(t) {
  const root = fs.mkdtempSync(join(tmpdir(), 'cast-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  return (name) => join(root, name)
}

test('A brief chooses anatomy, palette, gait and accessories independently', () => {
  const fox = designCharacter(
    'Une renarde rousse avec une écharpe turquoise, des lunettes et une queue rayée',
  )
  assert.partialDeepStrictEqual(fox, {
    form: 'biped',
    fur: '#ea7431',
    accent: '#149d9c',
    head: 'fox',
    goggles: true,
    tail: 'striped',
  })
  const moth = designCharacter(
    'Un esprit au masque ivoire, bois de cerf dorés et ailes de papillon bleu nuit',
  )
  assert.partialDeepStrictEqual(moth, {
    form: 'hover',
    head: 'mask',
    coat: '#354175',
    wings: 'moth',
    crest: 'horns',
  })
  const bot = designCharacter('A mint robot with a red scarf')
  assert.partialDeepStrictEqual(bot, {
    form: 'wheel',
    head: 'robot',
    coat: '#55b4a1',
    accent: '#e3393e',
  })
  assert.equal(designCharacter('Un robot sans écharpe').scarf, false)
  for (const [spec, n] of [
    [fox, 1],
    [bot, 1],
    [moth, 0],
  ]) {
    const front = paintPose(spec, 's', 'run', 0, 78)
    assert.equal(front.contacts.length, n)
    assert.notDeepEqual(front.pixels, paintPose(spec, 'n', 'run', 0, 78).pixels)
    assert.notDeepEqual(front.pixels, paintPose(spec, 's', 'run', 0.25, 78).pixels)
  }
  const tall = designCharacter('a tall flying rabbit')
  for (let i = 0; i < 16; i++) paintPose(tall, 'e', 'jump', i / 16, 0)
  const clips = sceneActor(fox).clips
  assert.equal(clips.length, 24)
  assert.ok(clips.every((c) => c.maxContactDriftPx <= Math.SQRT2 + 0.001))
})

test('Unrecognized anatomy, an open loop and a clipped pose fail before creating output', (t) => {
  const file = workspace(t)
  assert.throws(() => createCast(file('bad'), 'cove', 'Une bouilloire'), /anatomy/)
  const design = example('cast')
  const motion = structuredClone(design)
  motion.motions[0].tracks.head.at(-1)[1] = 1
  assert.throws(() => designCharacter('keeper', motion), /seam/)
  design.parts.push({ at: 'head', shape: [0, -120, 12, 12], fill: 'cream' })
  fs.writeFileSync(file('design.json'), JSON.stringify(design))
  assert.throws(
    () => createCast(file('bad'), 'cove', 'keeper', file('design.json')),
    /exceeds frame/,
  )
  assert.equal(fs.existsSync(file('bad')), false)
})

test('An original joint drawing and gesture survive the CLI, Aseprite and rebuild check', (t) => {
  const file = workspace(t)
  const design = example('cast')
  fs.writeFileSync(file('design.json'), JSON.stringify(design))
  run('cast', file('project'), 'keeper', 'A floating lighthouse keeper', file('design.json'))
  const output = file('project/reviews/characters/keeper/')
  const sheet = JSON.parse(fs.readFileSync(output + 'sheet.json'))
  assert.equal(sheet.clips.length, 56)
  const scan = sheet.clips.find((c) => c.id === 'scan-se')
  assert.equal(scan.frames.length, 16)
  assert.ok(scan.frames.every((f) => !f.contacts.length && f.ms === 70))
  assert.notEqual(scan.frames[0].points.head[0], scan.frames[4].points.head[0])
  const bytes = fs.readFileSync(output + 'animation.aseprite')
  assert.equal(bytes.readUInt16LE(4), 0xa5e0)
  assert.equal(bytes.readUInt16LE(6), 832)
  fs.appendFileSync(output + 'sheet.png', 'invalid')
  assert.throws(() => verify(file('project')))
})

test('Web, Godot and Unity play exactly the same generated actor', (t) => {
  const file = workspace(t)
  const spec = example('scenes')
  spec.frostwatch.subject = { prompt: 'Une sorcière en robe violette' }
  fs.mkdirSync(file('sources/images'), { recursive: true })
  fs.copyFileSync('viewer/studies/pass-land.png', file(spec.frostwatch.art.land))
  fs.writeFileSync(file('recipe.json'), JSON.stringify(spec))
  run('compose', file('Project'), file('recipe.json'))
  run('native', file('Project'), 'frostwatch', file('Games'))
  const html = fs.readFileSync(file('Project/reviews/scenes/frostwatch.html'), 'utf8')
  const web = JSON.parse(html.match(/id="data">(.+?)<\/script>/s)[1])
  assert.equal(web.subject, 'cast')
  assert.equal(web.actor.clips.length, 24)
  for (const dir of ['Godot', 'Unity/Assets/PixelStudio/Resources/Crossing']) {
    const base = file('Games/' + dir + '/')
    const [scene] = JSON.parse(fs.readFileSync(base + 'scenes.json')).scenes
    assert.equal(scene.form, 'biped')
    assert.match(scene.sprite, /^actor-/)
    assert.ok(
      fs.readFileSync(base + scene.sprite + (dir === 'Godot' ? '.png' : '.bytes'), 'base64') ===
        web.actor.png,
    )
  }
})
