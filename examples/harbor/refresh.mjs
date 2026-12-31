// Refresh the local, standalone review inputs from the two V5 example projects.
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { loadProject } from '../../core/project.mjs'
import { check, local, replace, json, hash } from '../../core/io.mjs'
import { decodeRGBA, encodeRGBA } from '../../core/png.mjs'

const root = fileURLToPath(new URL('.', import.meta.url))
const read = (dir, id) =>
  loadProject(fileURLToPath(new URL('../' + dir + '/', import.meta.url))).project.assets.find(
    (a) => a.id === id,
  )
const files = {}
function extract(v, [w, h], frames, columns) {
  const source = decodeRGBA(Buffer.from(v.png, 'base64'), v.id)
  const width = w * columns,
    height = h * Math.ceil(frames.length / columns)
  const pixels = Buffer.alloc(width * height * 4)
  frames.forEach(({ x, y }, i) => {
    for (let j = 0; j < h; j++) {
      const offset = ((y + j) * source.width + x) * 4
      source.pixels.copy(
        pixels,
        ((Math.floor(i / columns) * h + j) * width + (i % columns) * w) * 4,
        offset,
        offset + w * 4,
      )
    }
  })
  return encodeRGBA({ width, height, pixels })
}
const shop = read('compass', 'compass')
const mail = read('compass', 'mailbox')
for (const mode of ['volume']) {
  const v = shop.variants.find((v) => v.id === mode)
  check(v, 'Shop volume missing')
  const clip = v.clips.find((c) => c.state?.light && !c.state.sign && !c.state.door)
  files['compass-' + mode + '.png'] = extract(v, shop.size, clip.frames, 1)
  const box = mail.variants.find((v) => v.id === mode)
  check(box, 'Mailbox volume missing')
  const f = box.clips.find((c) => c.state?.mail).frames[0]
  const sheet = decodeRGBA(Buffer.from(box.png, 'base64'), mode)
  const pixels = Buffer.alloc(48 * 48 * 4)
  for (let y = 0; y < 48; y++)
    for (let x = 0; x < 48; x++) {
      const src = ((f.y + 2 * y + 1) * sheet.width + f.x + 2 * x + 1) * 4
      pixels.writeUInt32BE(sheet.pixels.readUInt32BE(src), 4 * (y * 48 + x))
    }
  files['mailbox-' + mode + '.png'] = encodeRGBA({ width: 48, height: 48, pixels })
}
const actor = read('marlow', 'marlow')
const v = actor.variants.find((v) => v.id === 'full')
const clips = v.clips.filter(
  (c) => ['se', 'ne', 'nw', 'sw'].includes(c.direction) && ['idle', 'run'].includes(c.action),
)
const frames = clips.flatMap((c) => c.frames)
const columns = 8
files['marlow.png'] = extract(v, actor.size, frames, columns)
const depthSource = hash(
  Buffer.concat([
    files['marlow.png'],
    Buffer.from(json(frames)),
    readFileSync(new URL('../marlow/sources/rigs/Marlow.yaml', import.meta.url)),
  ]),
)
function lanternMasks() {
  if (!process.argv.includes('--depth')) {
    const saved = JSON.parse(readFileSync(local(root, 'sources/harbor/marlow.json')))
    check(saved.depthSource === depthSource, 'Rebuild poses with refresh.mjs --depth')
    return Object.fromEntries(clips.map((c) => [c.id, saved.clips[c.id].map((f) => f.lampMask)]))
  }
  const hands = Object.fromEntries(clips.map((c) => [c.id, c.frames.map((f) => f.points.leftHand)]))
  return JSON.parse(
    execFileSync(process.env.PIXEL_PYTHON || 'python3', [local(root, 'depth.py')], {
      input: json(hands),
    }),
  )
}
const masks = lanternMasks()
const atlas = decodeRGBA(files['marlow.png'], 'marlow')
function clipMask(mask, x, y, hand) {
  check(mask?.length === 11, 'Missing lantern mask')
  return mask.map((bits, r) => {
    for (let c = 0; c < 9; c++) {
      const u = Math.round(hand[0]) + c - 4,
        v = Math.round(hand[1]) + r + 1
      if (
        u < 0 ||
        u >= actor.size[0] ||
        v >= actor.size[1] ||
        !atlas.pixels[4 * ((y + v) * atlas.width + x + u) + 3]
      )
        bits &= ~(1 << c)
    }
    return bits
  })
}
let i = 0
files['marlow.json'] = json({
  file: 'sources/harbor/marlow.png',
  size: actor.size,
  depthSource,
  clips: Object.fromEntries(
    clips.map((c) => [
      c.id,
      c.frames.map(({ pivot, ms, points }, pose) => {
        const x = (i % columns) * actor.size[0],
          y = Math.floor(i / columns) * actor.size[1]
        i++
        return {
          x,
          y,
          pivot,
          ms,
          hand: points.leftHand,
          lampMask: clipMask(masks[c.id][pose], x, y, points.leftHand),
        }
      }),
    ]),
  ),
})
for (const [file, bytes] of Object.entries(files))
  replace(local(root, 'sources/harbor/' + file), bytes)
