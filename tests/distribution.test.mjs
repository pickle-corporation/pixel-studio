import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { identify, inspect, packageFiles, projects, skills, demo } from '../core/distribution.mjs'
import { hash } from '../core/io.mjs'
import { catalogRuntime } from '../core/catalog-runtime.mjs'
import { animationDocument } from '../core/animation-aseprite.mjs'
import { createRequire } from 'node:module'

test('Distribution · versions, sources and agent references', () => {
  assert.equal(identify(), '1.14.1')
  const list = packageFiles()
  assert.equal(projects.length, 8)
  const readme = fs.readFileSync('README.md', 'utf8')
  const [intro, references] = readme.split('## References')
  assert.ok(references && !references.includes('\n## '))
  for (const name of ['ply2d', 'SpriteKiln', 'PixelFX']) {
    assert.ok(!intro.includes(name))
    assert.ok(references.includes(name))
  }
  assert.ok(
    !list.some((f) =>
      /examples\/(atelier\/|forest\/.*\/(bis|a|c)(\/|-|\.)|compass\/.*-layers|harbor\/scenes\/(place|canal|bassin))/.test(
        f,
      ),
    ),
  )
  const inventory = JSON.parse(fs.readFileSync('library/inventory.json', 'utf8'))
  assert.deepEqual(
    list.filter((name) => name.startsWith('library/')).sort(),
    ['README.md', 'inventory.json', ...Object.keys(inventory)].map((name) => 'library/' + name).sort(),
  )
  const commands = [...intro.matchAll(/\$pixel-studio:([\w-]+)/g)].map((m) => m[1]).sort()
  const creators = skills.filter((name) => name.startsWith('pixel-') && name !== 'pixel-gallery')
  assert.deepEqual(commands, ['enhance', 'observe', ...creators])
  const demos = [...intro.matchAll(/src="(docs\/demos\/[^"]+)"/g)].map((m) => m[1])
  assert.equal(demos.length, creators.length)
  assert.equal(new Set(demos).size, creators.length)
  for (const file of demos) assert.ok(list.includes(file), 'Missing demo · ' + file)
  assert.deepEqual(
    list.filter((n) => n.endsWith('SKILL.md')),
    skills.map((name) => 'skills/' + name + '/SKILL.md'),
  )
  for (const skill of skills) {
    const folder = join('skills', skill)
    const source = fs.readFileSync(join(folder, 'SKILL.md'), 'utf8')
    if (skill.startsWith('pixel-')) assert.ok(source.includes('../enhance/SKILL.md'), skill)
    if (skill !== 'observe') assert.ok(source.includes('../observe/SKILL.md'), skill)
    for (const [, target] of source.matchAll(/\]\(([^)]+\.md)\)/g))
      assert.ok(list.includes(join(folder, target)), skill + ' · missing ' + target)
  }
  for (const name of projects) assert.ok(list.includes('examples/' + name + '/studio.json'))
  for (const name of [
    'skills/enhance/references/graphics-vocabulary.md',
    'skills/enhance/agents/openai.yaml',
    'skills/observe/agents/openai.yaml',
    'skills/observe/references/media.md',
    'skills/observe/references/visual-analysis.md',
    'skills/observe/scripts/observe.py',
    'skills/observe/scripts/contact_sheet.py',
    'adapters/pixelfx/LICENSE',
    'adapters/ply2d/LICENSE',
    'adapters/spritekiln/LICENSE',
    'README.md',
    'viewer/showcase.html',
  ])
    assert.ok(list.includes(name))
  assert.ok(
    !list.some((f) =>
      /examples\/atelier\/|\.work\/|\/exports\/|\/reviews\/|\.mp4$/.test(f),
    ),
  )
})
test('Distribution checks detect changes and protect existing folders', (t) => {
  const dir = fs.mkdtempSync(join(tmpdir(), 'studio-qa-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const files = {}
  for (const file of [
    'plugin.json',
    'package.json',
    ...skills.map((name) => 'skills/' + name + '/SKILL.md'),
    ...projects.map((id) => 'examples/' + id + '/studio.json'),
  ]) {
    const target = join(dir, file)
    fs.mkdirSync(join(target, '..'), { recursive: true })
    const bytes = fs.readFileSync(file)
    files[file] = hash(bytes)
    fs.writeFileSync(target, bytes)
  }
  fs.writeFileSync(join(dir, 'integrity.json'), JSON.stringify({ version: identify(), files }))
  assert.equal(inspect(dir).installed, true)
  fs.appendFileSync(join(dir, 'examples/forest/studio.json'), ' ')
  assert.throws(() => inspect(dir), /changed/i)
  assert.throws(() => demo(dir), /already exists/i)
  assert.ok(fs.existsSync(join(dir, 'integrity.json')))
})
test('PixelFX keywords stay out of Aseprite frame tags', () => {
  const require = createRequire(import.meta.url)
  const library = require('../adapters/pixelfx/catalog.cjs')
  const runtime = catalogRuntime(library, require('../adapters/pixelfx/reference.json'))
  for (const effect of runtime.entries) {
    assert.ok(Array.isArray(effect.keywords))
    assert.equal(effect.tags, undefined)
    const { key, loop } = effect
    const frame = new Uint8Array(4)
    const writer = animationDocument({
      ...effect,
      w: 1,
      h: 1,
      frames: [frame],
      stops: [0, 40],
      settings: { color: '#ffffff' },
    })
    assert.ok(writer.next().value)
  }
})
