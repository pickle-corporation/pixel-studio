// Bake the approved walk along the forest path.
// ImageGen reference coordinates are in the original transparent PNGs.
import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { hash, json, check } from '../../core/io.mjs'
import { decodeRGBA, encodeRGBA } from '../../core/png.mjs'
import { locomotion, project } from './locomotion.mjs'
import { walk } from '../../core/models/walker.mjs'

const root = new URL('sources/walker/', import.meta.url)
const scene = JSON.parse(readFileSync(new URL('scenes/forest.json', import.meta.url)))
const { frames } = walk(scene.panorama.route)
const motion = locomotion(scene.panorama.route)
const { PI, sin, abs, round, min, max, floor } = Math
const clamp = (v, lo = 0, hi = 1) => max(lo, min(hi, v))
const ink = [14, 16, 32]
function reference(key, step) {
  const { width: w, height: h, pixels } = decodeRGBA(readFileSync(new URL(key + '.png', root)), key)
  const width = Math.ceil(w / step),
    lookup = []
  for (let y = 0; y < h; y += step)
    for (let x = 0; x < w; x += step) {
      let r = 0,
        g = 0,
        b = 0,
        n = 0
      for (let j = y; j < min(h, y + step); j++)
        for (let i = x; i < min(w, x + step); i++) {
          const k = (j * w + i) * 4
          if (pixels[k + 3] < 160) continue
          n++
          r += pixels[k]
          g += pixels[k + 1]
          b += pixels[k + 2]
        }
      lookup.push(n >= step * step * 0.42 ? [r / n, g / n, b / n] : null)
    }
  return (x, y) =>
    x >= 0 && x < w && y >= 0 && y < h ? lookup[floor(y / step) * width + floor(x / step)] : null
}
const paintB = reference('b', 10)
function stamp(p, x, y, color, shade = 1) {
  if (!color || x < 0 || y < 0 || x >= 80 || y >= 88) return
  const i = (80 * y + x) * 4
  for (let k = 0; k < 3; k++) p[i + k] = clamp(round((color[k] * shade) / 5) * 5, 0, 255)
  p[i + 3] = 255
}

const uv = {
  1: [392, 937, 491, 1198],
  2: [412, 1190, 500, 1410],
  3: [413, 1414, 495, 1463],
  4: [273, 579, 328, 740],
  5: [237, 756, 277, 827],
  6: [761, 905, 848, 961],
  7: [752, 960, 839, 1063],
  8: [328, 534, 701, 904],
  9: [263, 334, 789, 531],
  10: [323, 657, 446, 794],
  11: [462, 553, 513, 604],
  12: [383, 12, 677, 265],
  13: [341, 239, 704, 354],
  14: [60, 367, 349, 442],
}
const raw = spawnSync(
  process.env.PIXEL_PYTHON || 'python3',
  ['-B', fileURLToPath(new URL('../../adapters/spritekiln/walker.py', import.meta.url))],
  {
    input: JSON.stringify(motion),
    maxBuffer: 32 * 1024 * 1024,
    stdio: ['pipe', 'pipe', 'inherit'],
  },
).stdout
check(raw?.length === frames.length * 80 * 88 * 4, 'Incomplete character render')
function kiln(p, index) {
  const buf = raw.subarray(index * p.length, (index + 1) * p.length)
  const rect = Array.from({ length: 15 }, () => [80, 88, 0, 0])
  for (let i = 0; i < 80 * 88; i++) {
    const id = buf[i * 4],
      x = i % 80,
      y = floor(i / 80)
    if (!id) continue
    const r = rect[id]
    r[0] = min(r[0], x)
    r[1] = min(r[1], y)
    r[2] = max(r[2], x)
    r[3] = max(r[3], y)
  }
  for (let i = 0; i < 80 * 88; i++) {
    const id = buf[i * 4],
      x = i % 80,
      y = floor(i / 80)
    if (!id) continue
    const [l, h, r, b] = rect[id],
      bounds = uv[id]
    const u = (x - l + 0.5) / (r - l + 1),
      v = (y - h + 0.5) / (b - h + 1)
    let rgb = paintB(
      bounds[0] + u * (bounds[2] - bounds[0]),
      bounds[1] + v * (bounds[3] - bounds[1]),
    )
    const edge = [-1, 1, -80, 80].some((k) => !buf[(i + k) * 4])
    const down = buf[(i + 80) * 4] !== id
    const nx = (buf[i * 4 + 2] - 128) / 100,
      ny = (buf[i * 4 + 3] - 128) / 100
    const shade = buf[i * 4 + 1] / 255
    if (!rgb) rgb = id === 12 || id >= 13 ? [137, 35, 34] : [32, 43, 76]
    if (id === 11) rgb = nx < -0.55 ? [234, 166, 83] : [123, 68, 35]
    if ((id === 9 && down) || (id === 8 && down && v > 0.72)) rgb = [248, 181, 79]
    if (id === 8 && v > 0.68 && abs(u - 0.54) < (v - 0.68) * 0.22) rgb = ink
    if (id === 6) rgb = edge ? ink : ny > 0.1 ? [234, 145, 55] : [99, 50, 24]
    if (id === 7)
      rgb =
        u < 0.18 || u > 0.82
          ? [135, 65, 21]
          : [255, 160 + 92 * sin(u * PI) * sin(v * PI), 44 + 122 * sin(v * PI) * sin(u * PI)]
    if (id === 10 && y === h + 4) rgb = [66, 33, 27]
    if (id === 10 && abs(u - 0.52) < 0.09 && abs(v - 0.48) < 0.15) rgb = [255, 189, 89]
    const rim = nx < -0.72 && ny > -0.25
    const lit = rgb.map(
      (c, k) =>
        c * (0.69 + 0.67 * shade) + (rim ? [37, 96, 109][k] : 0) + max(0, nx) * [56, 24, 0][k],
    )
    stamp(p, x, y, edge && id !== 7 && id !== 6 ? ink : id === 7 ? rgb : lit)
  }
  const [l, h, r, b] = rect[7]
  check(r >= l, 'Hidden lantern')
  return [round((l + r) / 2), round((h + b) / 2)]
}
// Shift the shadow from heel to toe as the boot rolls over the ground.
const supports = motion.map(({ limbs, pitch }) =>
  limbs.map(({ heel, toe, roll, contact }) => {
    const weight = clamp(0.5 + roll * 1.6)
    const point = heel.map((v, i) => v + (toe[i] - v) * weight)
    const [x, y] = project(point, pitch)
    return [round(x), round(y), Number(contact)]
  }),
)
const meta = { path: hash(json(scene.panorama.route)), supports, actors: {} }
{
  const id = 'b'
  const width = 1760,
    height = Math.ceil(frames.length / 22) * 88,
    pixels = Buffer.alloc(width * height * 4)
  const lights = []
  for (const [index, f] of frames.entries()) {
    const p = Buffer.alloc(80 * 88 * 4)
    const light = kiln(p, index)
    // Remove isolated edge samples and fill pinholes left at articulated seams.
    for (let i = 81; i < 80 * 87 - 1; i++) {
      const count = [1, -1, 80, -80].reduce((n, k) => n + Number(p[(i + k) * 4 + 3] > 0), 0)
      if (!count && p[i * 4 + 3] && ![79, 81, -79, -81].some((k) => p[(i + k) * 4 + 3]))
        p.writeUInt32BE(0, i * 4)
      if (count === 4 && !p[i * 4 + 3]) p.writeUInt32BE(0x151323ff, i * 4)
    }
    lights.push(light)
    for (let j = 0; j < 88; j++)
      p.copy(pixels, ((j + f.y) * width + f.x) * 4, j * 320, (j + 1) * 320)
  }
  const png = encodeRGBA({ width, height, pixels })
  writeFileSync(new URL(id + '-walk.png', root), png)
  meta.actors[id] = {
    hash: hash(png),
    source: hash(readFileSync(new URL(id + '.png', root))),
    lights,
  }
}
writeFileSync(new URL('poses.json', root), JSON.stringify(meta) + '\n')
