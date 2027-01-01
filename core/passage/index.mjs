import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { check, hash, json, local } from '../io.mjs'
import { encodeRGBA } from '../png.mjs'
import { canStand } from '../ground.mjs'
import { scene } from './scene.mjs'
import { recipeFor } from './plan.mjs'
import { fitPath } from './path.mjs'
import { fps } from './travel.mjs'

const settings = [
  'actor',
  'land',
  'foreground',
  'cold',
  'snow',
  'pace',
  'parallax',
  'beams',
  'mist',
  'wet',
  'leaves',
  'tail',
  'path',
  'zones',
  'lamps',
  'seed',
  'design',
]
export function prepare(prompt, config) {
  const data = config ? JSON.parse(fs.readFileSync(config, 'utf8')) : {}
  check(data && typeof data === 'object' && !Array.isArray(data), 'Expected a passage direction object')
  const { landscape, costume, ...direction } = data
  check(
    Object.keys(direction).every((k) => settings.includes(k)),
    'Unknown passage setting',
  )
  if (landscape) direction.land = 'custom'
  if (costume) direction.actor = 'atlas'
  const recipe = recipeFor(prompt, direction)
  function read(file, builtin) {
    if (file) return fs.readFileSync(local(path.dirname(config), file))
    check(['scout', 'warden', 'halt', 'observatory'].includes(builtin), 'Missing custom art')
    return fs.readFileSync(new URL('./art/' + builtin + '.png', import.meta.url))
  }
  const land = read(landscape, recipe.land)
  if (landscape && !direction.path) recipe.path = fitPath(land)
  const hero = recipe.actor === 'cast' ? null : read(costume, recipe.actor)
  return { recipe, land, hero, ...scene(recipe, land, hero) }
}

function audit(shot, stats) {
  return (frame, actor, [x, y, right, bottom], margin) => {
    const { i } = frame
    check(
      x >= 1 && y >= 1 && right < 639 && bottom < 359 && right - x > 5 && bottom - y > 10,
      'Character bounds at frame ' + i,
    )
    if (margin < 14) stats.foregroundReveals++
    stats.height[0] = Math.min(stats.height[0], Math.round(bottom - y))
    stats.height[1] = Math.max(stats.height[1], Math.round(bottom - y))
    check(canStand(shot.field, frame.x, frame.y), 'Outside path at frame ' + i)
    if (actor.soleY)
      for (const y of Object.values(actor.soleY))
        check(Number.isFinite(y) && y >= 0, 'Invalid boot at frame ' + i)
    if (actor.soleY) {
      for (const [side, level] of Object.entries(actor.soleY)) {
        const p = frame.joints
        const clearance = Math.min(p['rearfoot' + side][1], p['toe' + side][1], p['tip' + side][1]) - 3.45
        if (clearance < 1e-4) check(level < 1e-4, 'Unplanted boot at frame ' + i)
      }
    }
    if (actor.owner) {
      const scout = shot.recipe.actor === 'scout'
      const A = actor.owner,
        W = actor.width
      let neck = false,
        belt = false
      for (let p = 0; p < A.length && (!neck || !belt); p++) {
        if (A[p] === (scout ? 19 : 23) || A[p] === (scout ? 16 : 15))
          for (const offset of [-1, 1, -W, W]) {
            if (!scout) {
              if (A[p] === 23 && [15, 19, 11, 7].includes(A[p + offset])) neck = true
              if (A[p] === 15 && (A[p + offset] === 3 || A[p + offset] === 5)) belt = true
              continue
            }
            if (A[p] === 19 && A[p + offset] === 23) neck = true
            if (A[p] === 16 && (A[p + offset] === 17 || A[p + offset] === 18)) belt = true
          }
      }
      check(neck && belt, 'Detached head or tunic at frame ' + i)
    }
    stats.frames++
  }
}

async function movie(root, shot, review) {
  const start = Math.min(272, Math.round(shot.timeline.length * 0.44)),
    end = start + 125
  const filter =
    '[0:v]split[a][b];[a]trim=start_frame=' +
    start +
    ':end_frame=' +
    end +
    ',setpts=PTS-STARTPTS,fps=16,split[c][d];[d]palettegen=stats_mode=full:max_colors=208[p];[c][p]paletteuse=dither=none:diff_mode=rectangle[gif];[b]scale=1280:720:flags=neighbor:out_color_matrix=bt709[vid]'
  const child = spawn(
    'ffmpeg',
    [
      '-n',
      '-v',
      'error',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      '640x360',
      '-framerate',
      String(fps),
      '-i',
      '-',
      '-filter_complex',
      filter,
      '-map',
      '[gif]',
      '-loop',
      '0',
      'Passage.gif',
      '-map',
      '[vid]',
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '15',
      '-pix_fmt',
      'yuv420p',
      '-colorspace',
      'bt709',
      '-color_trc',
      'bt709',
      '-color_primaries',
      'bt709',
      '-movflags',
      '+faststart',
      'Passage.mp4',
    ],
    { cwd: root, stdio: ['pipe', 'ignore', 'pipe'] },
  )
  let failure = '',
    error
  child.on('error', (e) => (error = e))
  child.stdin.on('error', (e) => (error ??= e))
  child.stderr.on('data', (d) => (failure += d))
  const closed = new Promise((resolve) => child.once('close', resolve))
  try {
    await once(child, 'spawn')
    for (let i = 0; i < shot.timeline.length; i++) {
      if (error) throw error
      const pixels = shot.shot(i, review)
      if (!child.stdin.write(pixels)) await once(child.stdin, 'drain')
    }
    child.stdin.end()
    check((await closed) === 0, 'Encoding failed ' + failure)
  } catch (e) {
    child.kill()
    await closed
    throw Error(failure || error?.message || e.message)
  }
}

export async function passage(root, prompt, config, preview = false) {
  check(!fs.existsSync(root), 'Use a new passage directory')
  const shot = prepare(prompt, config)
  const { recipe, hero, land, plan, timeline } = shot
  const write = (name, bytes) => fs.writeFileSync(local(root, name), bytes, { flag: 'wx' })
  fs.mkdirSync(root)
  try {
    const { prompt: original, ...settings } = recipe
    write('land.png', land)
    if (hero) write('actor.png', hero)
    write(
      'direction.json',
      json({
        ...settings,
        landscape: recipe.land === 'custom' ? 'land.png' : undefined,
        costume: recipe.actor === 'atlas' ? 'actor.png' : undefined,
      }),
    )
    const stats = { frames: 0, foregroundReveals: 0, height: [360, 0] }
    const review = audit(shot, stats)
    const ids = [0, 148, 280, 354, Math.min(422, timeline.length - 2), timeline.length - 1]
    const writeFrame = (name, pixels) => write(name, encodeRGBA({ width: 640, height: 360, pixels }))
    for (const i of ids) writeFrame('frame-' + i + '.png', shot.shot(i, preview ? review : undefined))
    if (!preview) await movie(root, shot, review)
    const files = Object.fromEntries(
      fs
        .readdirSync(root)
        .sort()
        .map((f) => [f, hash(fs.readFileSync(local(root, f)))]),
    )
    write(
      'passage.json',
      json({
        format: 1,
        prompt: original,
        preview,
        recipe,
        lighting: plan,
        stats,
        fps,
        count: timeline.length,
        files,
      }),
    )
    verifyPassage(root)
    return path.join(root, preview ? 'frame-354.png' : 'Passage.mp4')
  } catch (e) {
    fs.rmSync(root, { recursive: true, force: true })
    throw e
  }
}
export function verifyPassage(root) {
  const report = JSON.parse(fs.readFileSync(local(root, 'passage.json')))
  check(
    report.format === 1 && report.stats.frames === (report.preview ? 6 : report.count),
    'Incomplete passage',
  )
  const expected = [
    'frame-148.png',
    'frame-280.png',
    'frame-422.png',
    'direction.json',
    'land.png',
    'frame-0.png',
    'frame-354.png',
    'frame-' + (report.count - 1) + '.png',
  ]
  if (report.recipe.actor !== 'cast') expected.push('actor.png')
  if (!report.preview) expected.push('Passage.mp4', 'Passage.gif')
  for (const name of expected) check(report.files[name], 'Missing ' + name)
  for (const [name, digest] of Object.entries(report.files)) {
    const bytes = fs.readFileSync(local(root, name))
    check(bytes.length && hash(bytes) === digest, 'Changed passage file ' + name)
  }
  return report.stats
}
