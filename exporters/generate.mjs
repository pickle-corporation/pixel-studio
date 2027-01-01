import fs from 'node:fs'
import path from 'node:path'
import { createInterface } from 'node:readline'
import { execFileSync } from 'node:child_process'
import { check, json, hash } from '../core/io.mjs'
import { gameplay as validateGameplay } from '../core/gameplay.mjs'
import { artRequests, enemyJobs } from '../core/art-requests.mjs'
import { compassSheets, projectedLand, foreground } from '../core/generated-art.mjs'
import { sideView } from './platform/plan.mjs'
import { sideCast } from './platform/index.mjs'
import { play } from './play/index.mjs'
import { playPlan } from './play/plan.mjs'

// A host owns image generation. Bind every return to the exact request,
// never scan a shared images directory or infer an asset from its name.
export async function collect(jobs, render) {
  const sources = {},
    digests = new Set()
  for (const job of jobs) {
    const bytes = await render(job, job.reference ? sources[job.reference] : undefined)
    check(Buffer.isBuffer(bytes) && bytes.length <= 64000000, 'Expected image bytes for ' + job.id)
    const key = hash(bytes)
    check(!digests.has(key), 'Duplicate image: ' + job.id)
    digests.add(key)
    sources[job.id] = bytes
  }
  return sources
}

export async function hostImages(jobs, gameplay, prompt, effects) {
  const program = process.env.PIXEL_STUDIO_IMAGEGEN
  if (program) {
    check(path.isAbsolute(program), 'Use an absolute image provider executable path')
    return collect(jobs, (job, reference) =>
      execFileSync(program, [], {
        input: json(reference ? { ...job, referencePng: reference.toString('base64') } : job),
        timeout: 600000,
        maxBuffer: 64000000,
      }),
    )
  }
  const lines = createInterface({ input: process.stdin, terminal: false })
  try {
    console.log(json({ type: 'pixel-studio.imagegen', jobs, gameplay, effects }))
    for await (const line of lines) {
      const paths = JSON.parse(line)
      let rules
      if (gameplay && paths && Object.hasOwn(paths, 'gameplay')) {
        rules = validateGameplay(prompt, sideView(prompt), paths.gameplay)
        delete paths.gameplay
      }
      const selected = gameplay ? paths?.effects : undefined
      if (gameplay && paths) delete paths.effects
      if (rules && gameplay) {
        jobs = jobs.filter((j) => !j.id.startsWith('enemy'))
        if (rules.combat) jobs.push(...enemyJobs(prompt, rules.combat))
      }
      check(paths && Object.keys(paths).length === jobs.length, 'Incomplete image response')
      const files = await collect(jobs, ({ key, id }) => {
        const file = paths[key]
        check(
          typeof file === 'string' && path.isAbsolute(file) && path.extname(file).toLowerCase() === '.png',
          'Missing PNG: ' + id,
        )
        const stat = fs.lstatSync(file)
        check(stat.isFile() && stat.size <= 64000000, 'Invalid image: ' + id)
        return fs.readFileSync(file)
      })
      if (rules) files.gameplay = rules
      if (selected !== undefined) files.effects = selected
      return files
    }
    throw Error('ImageGen host required. Open pixel-scene in Codex or configure PIXEL_STUDIO_IMAGEGEN.')
  } finally {
    lines.close()
    process.stdin.pause()
  }
}

export async function generate(dest, prompt, { id, images = hostImages } = {}) {
  check(!fs.existsSync(dest), 'Use a fresh destination')
  if (id !== undefined) check(/^[a-z][a-z0-9_-]{0,62}$/.test(id), 'Invalid character ID')
  const side = sideView(prompt)
  const plan = id ? { prompt, jobs: artRequests(prompt, side ? 'profile' : 'character') } : playPlan(prompt)
  const files = await images(plan.jobs, plan.gameplay, prompt, plan.effects)
  if (side)
    return id ? sideCast(dest, id, prompt, null, files) : play(dest, prompt, undefined, undefined, files)
  if (!id && files.gameplay) plan.jobs = artRequests(prompt, plan.layout, files.gameplay.combat)
  const sheets = compassSheets(files)
  if (id) {
    fs.mkdirSync(dest)
    try {
      const dir = path.join(dest, 'reviews', 'characters', id)
      fs.mkdirSync(dir, { recursive: true })
      for (const [i, name] of ['idle', 'walk', 'run'].entries())
        fs.writeFileSync(path.join(dir, name + '.png'), sheets[i])
      fs.writeFileSync(
        path.join(dir, 'sheet.json'),
        json({
          id,
          prompt,
          cell: [160, 160],
          pivot: [60, 112],
          frames: 24,
          directions: ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'],
        }),
      )
      fs.writeFileSync(
        path.join(dest, 'reviews', 'index.html'),
        `<!doctype html><meta charset=utf-8><title>${id}</title>
 <style>body{display:flex;flex-wrap:wrap;background:#384762;color:white;font:18px system-ui}div{width:160px;height:1280px;image-rendering:pixelated;animation:cycle 1s steps(24) infinite}@keyframes cycle{to{background-position-x:-3840px}}</style>
 ${['idle', 'walk', 'run'].map((name) => `<figure>${name}<div style="background-image:url(characters/${id}/${name}.png)"></div></figure>`).join('')}`,
      )
      return dest
    } catch (e) {
      fs.rmSync(dest, { recursive: true, force: true })
      throw e
    }
  }
  const landscape = projectedLand(files.landscape)
  const props = files.near ? foreground(files.near) : []
  const near = props.map((_, i) => ({
    image: 'near' + i,
    rect: [-42 + i * 356, 325 + (i % 2) * 66, 144, 144],
    rate: 1.55 + i * 0.12,
  }))
  // The generation brief reserves this strip for navigation. A supplied
  // WORLD.json can instead describe arbitrary polygons, doors and props.
  const field = {
    bounds: [
      [75, 254, 478],
      [885, 254, 478],
    ],
    spawn: [337, 356],
  }
  return play(
    dest,
    prompt,
    undefined,
    { landscape: 'landscape', field, near, leaves: false, gameplay: files.gameplay, effects: files.effects },
    { sheets, landscape, plan, props, enemies: files },
  )
}
