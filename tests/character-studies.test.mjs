import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { characterStudies, resolveStudies } from '../core/character-studies.mjs'
import { castAsset, castFiles, createCast, sceneActor } from '../core/cast.mjs'
import { designCharacter } from '../core/models/brief.mjs'
import { paintPose } from '../core/models/actor.mjs'
import { hash } from '../core/io.mjs'
import { decodeRGBA } from '../core/png.mjs'

const witch = 'Une sorcière aux cheveux roux, yeux verts, manteau violet et écharpe dorée.'
const scout =
  'Une éclaireuse aux cheveux argentés en queue de cheval, tunique verte, écharpe rouge, yeux ambre.'
test('Target anatomy, role and motion without disclosing the raw brief', () => {
  for (const [prompt, code] of [
    [scout, 'S33'],
    [witch, 'S50'],
    ['red panda pilot', 'M37'],
    ['winged owl', 'M78'],
    ['A clockwork teapot', 'M53'],
    ['Coursier', 'M37'],
  ]) {
    const plan = characterStudies(prompt + ' secretproject12')
    assert.ok(!JSON.stringify(plan).includes('secretproject12'))
    assert.ok(plan.library.some((ref) => ref.code === code))
    for (const ref of plan.library) assert.ok(fs.statSync(ref.image).size > 0)
  }
  assert.match(characterStudies('Une renarde').queries.join(' '), /paw anatomy/)
})
test('Study choices affect the drawing, preserve contacts and stay out of scenes', (t) => {
  const dir = fs.mkdtempSync(join(tmpdir(), 'art-study-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const studies = [
    { source: 'S33', observation: 'Trailing cloth lifts on the stride.', apply: { drape: 'light' } },
    {
      source: 'https://www.slynyrd.com/blog/2020/7/28/pixelblog-29-anime-faces-and-hair',
      observation: 'Keep a clear eyeline.',
      apply: { hairStyle: 'ponytail' },
    },
  ]
  fs.writeFileSync(join(dir, 'design.json'), JSON.stringify({ studies }))
  createCast(join(dir, 'project'), 'scout', scout, join(dir, 'design.json'))
  const read = (file) => JSON.parse(fs.readFileSync(join(dir, 'project', file)))
  const { cast } = read('assets/characters/scout.json')
  assert.deepEqual(cast.design, { drape: 'light', hairStyle: 'ponytail' })
  assert.deepEqual(read('art-direction/scout.references.json').studied, studies)
  const spec = designCharacter(cast.prompt, cast.design)
  assert.partialDeepStrictEqual(spec, {
    hair: '#93a9bd',
    eyes: '#ffac33',
    coat: '#509e56',
    accent: '#e3393e',
    outfit: 'tunic',
  })
  const pose = (design) => paintPose(design, 'e', 'run', 0.25, 78)
  const before = pose(designCharacter(scout)),
    after = pose(spec)
  assert.notDeepEqual(before.pixels, after.pixels)
  assert.deepEqual(before.contacts, after.contacts)
  assert.deepEqual(before.points, after.points)
  assert.equal(resolveStudies({ studies, drape: 'heavy' }).design.drape, 'heavy')
  assert.deepEqual(resolveStudies({ studies }, 'Une femme aux cheveux courts et au manteau lourd').design, {
    hairStyle: 'short',
    drape: 'heavy',
  })
  assert.throws(() => resolveStudies({ studies: [{ ...studies[0], source: 'file:///tmp/x' }] }), /HTTPS/)
  assert.throws(() => resolveStudies({ studies: [{ ...studies[0], apply: { head: 'fox' } }] }), /Unsupported/)
})
test('Approved witch keeps every native pixel across 48 clips and matches the scene', () => {
  const asset = castAsset({ id: 'witch', cast: { prompt: witch }, size: [128, 128] })
  const [sheet] = asset.variants
  assert.equal(sheet.timeline.frames.length, 704)
  const pixels = decodeRGBA(Buffer.from(sheet.png, 'base64')).pixels
  assert.equal(hash(pixels), 'b85c88da3d4988729bcfb84d3790edac79e0fd4825ea9d351536f5507b136bad')
  const scene = sceneActor(designCharacter(witch))
  const game = decodeRGBA(Buffer.from(scene.png, 'base64')).pixels
  assert.equal(hash(game), hash(pixels.subarray(0, game.length)))
  const review = decodeRGBA(castFiles(asset).next().value.bytes)
  assert.equal(review.width, 8 * 128)
  assert.equal(review.height, 6 * 128)
})
test('Human clothing, hair, headwear and custom parts remain independent', () => {
  const brief = 'A tall dark-skinned witch with short silver hair, without a hat, no scarf'
  const spec = designCharacter(brief)
  assert.partialDeepStrictEqual(spec, {
    hat: 'none',
    scarf: false,
    hairStyle: 'short',
    hair: '#93a9bd',
    fur: '#985737',
  })
  const pose = (design) => paintPose(designCharacter(brief, design), 'se', 'idle', 0, 0).pixels
  for (const change of [
    { hairStyle: 'flowing' },
    { hat: 'wizard' },
    { eyes: '#0011ee' },
    { outfit: 'tunic' },
    { parts: [{ at: 'crown', shape: [0, -4, 4, 4], fill: '#80ffee' }] },
  ])
    assert.notDeepEqual(pose(change), pose({}))
})
