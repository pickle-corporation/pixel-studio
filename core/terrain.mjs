import { check } from './io.mjs'
import { decodeRGBA, encodeRGBA } from './png.mjs'
const { round: R, floor: F, min, sqrt } = Math
// P3 harbor tiles. One 40×20 diamond plus vertical faces in a 40×52 cell.
export function rnd(x, y = 0, z = 0) {
  let a = (Math.imul(x, 165667) + Math.imul(y, 53233) + Math.imul(z, 4327) + 413572) | 0
  a = Math.imul(a ^ (a >>> 13), 0x5bd1e995)
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296
}
export const stairHeight = (d) => 28 - 3 * min(6, F((d + 2) / 3.5))
export class Raster {
  constructor(width, height, fill = 0) {
    this.width = width
    this.height = height
    this.pixels = Buffer.alloc(width * height * 4)
    if (fill) for (let i = 0; i < this.pixels.length; i += 4) this.pixels.writeUInt32BE(fill, i)
  }
  at(x, y) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return 0
    return this.pixels.readUInt32BE(4 * (y * this.width + x))
  }
  dot(x, y, c) {
    x = R(x)
    y = R(y)
    if (c && x >= 0 && x < this.width && y >= 0 && y < this.height)
      this.pixels.writeUInt32BE(c, 4 * (y * this.width + x))
  }
  box(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, c)
  }
  oval(x, y, w, h, c) {
    for (let j = -h; j <= h; j++) {
      let a = R(sqrt(1 - (j / h) ** 2) * w)
      this.box(x - a, y + j, 2 * a + 1, 1, c)
    }
  }
  paste(b, x, y) {
    for (let j = 0; j < b.height; j++)
      for (let i = 0; i < b.width; i++) {
        const offset = 4 * (j * b.width + i)
        if (b.pixels[offset + 3]) this.dot(x + i, y + j, b.pixels.readUInt32BE(offset))
      }
  }
  png() {
    return encodeRGBA(this).toString('base64')
  }
}
function makeTile({ rock, dark, wood }, type, k, mask) {
  const a = new Raster(40, 52)
  for (let x = 0; x < 40; x++) {
    const side = x < 20,
      span = side ? x : 39 - x,
      top = 10 - F((span + 1) / 2),
      end = 19 - top
    if (top > end) continue
    const height = ['quay', 'bridge'].includes(type) ? 28 : 10,
      pier = ['bridge', 'pier'].includes(type)
    if (type !== 'water')
      for (let j = 1; j <= height; j++) {
        const u = side ? x : 39 - x,
          line = (j - 1) % 7,
          block = (u + F((j - 1) / 7) * 10) % 20
        let c = rock[line === 6 || block === 0 ? 1 : line === 0 ? 4 : side ? 3 : 2]
        if (j >= height - 2) c = dark[1]
        if (j === 1) c = rock[1]
        if (pier) c = wood[j === 1 || j === 6 || u === 0 ? 0 : j === 2 ? 4 : j < 6 ? 2 : 1]
        if (type === 'bridge' && j > 6) c = u < 3 || u > 16 ? wood[j > 24 ? 1 : 3] : null
        a.dot(x, 28 + end - height + j, c)
      }
    for (let y = top; y <= end; y++) {
      const u = F(y + 0.5 + (x + 0.5 - 20) * 0.5),
        v = F(y + 0.5 - (x + 0.5 - 20) * 0.5)
      let c = dark[3],
        z = height
      if (type === 'water') {
        z = 0
        c = dark[3]
        const r = rnd(F((x + (y % 2) * 4) / 6), y, k)
        if (r < 0.07) c = dark[4]
        if (r > 0.965 && y % 2) c = dark[2]
      } else if (type === 'quay') {
        const row = F(v / 5),
          b = (u + (row % 2) * 5) % 10,
          s = v % 5,
          h = rnd(F((u + (row % 2) * 5) / 10), row, k)
        c = rock[s === 0 || b === 0 ? 2 : s === 1 && b < 8 ? 5 : h < 0.24 ? 3 : h > 0.94 ? 5 : 4]
        if (s > 1 && b > 2 && rnd(u, v, k) < 0.055) c = rock[5]
        const edge = min(
          mask & 1 ? v : 40,
          mask & 2 ? 19 - u : 40,
          mask & 4 ? 19 - v : 40,
          mask & 8 ? u : 40,
        )
        if (edge < 5) c = rock[edge === 4 ? 1 : edge === 0 ? 6 : edge === 1 ? 5 : 4]
        if (
          edge < 4 &&
          ((mask & 5 && u === 9 && (v < 5 || v > 14)) ||
            (mask & 10 && v === 9 && (u < 5 || u > 14)))
        )
          c = rock[2]
      } else if (pier) {
        c = wood[v % 5 === 0 ? 1 : v % 5 === 1 ? 5 : rnd(F(u / 6), v, k) < 0.3 ? 3 : 4]
        if ((u === 2 || u === 17) && v % 5 === 3) c = wood[1]
        if ((mask & 8 && u < 2) || (mask & 2 && u > 17)) c = wood[6]
      } else {
        let d = type === 'stairs-x' ? u : v
        z = stairHeight(d)
        c = rock[d === 2 || d === 6 || d === 9 || d === 12 || d === 16 || d === 19 ? 6 : 5]
      }
      const b = 28 + y - z
      if (type === 'stairs-x' || type === 'stairs-y')
        for (let j = 1; j <= 3 && y > top; j++)
          if (!a.at(x, b - j)) a.dot(x, b - j, rock[j === 1 ? 2 : 3])
      a.dot(x, b, c)
    }
  }
  return a
}
export const families = {
  quay: 'Paving',
  pier: 'Piers',
  bridge: 'Bridges',
  water: 'Water',
  'stairs-x': 'Stairs X',
  'stairs-y': 'Stairs Y',
}
const keyPattern = /^[a-z][a-z0-9_-]*$/
export const validKey = (id) => typeof id === 'string' && keyPattern.test(id)
export const pair = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isSafeInteger)

function loadImage(snap, file) {
  check(typeof file === 'string' && /^sources\/.+\.png$/.test(file), 'Invalid prop source')
  const bytes = snap.read(file)
  const image = decodeRGBA(bytes, file)
  for (let i = 3; i < image.pixels.length; i += 4)
    check(image.pixels[i] === 0 || image.pixels[i] === 255, 'Non-binary prop alpha')
  return { ...image, png: bytes.toString('base64') }
}
function loadActor(snap, file) {
  if (!file) return
  check(
    typeof file === 'string' && /^sources\/.+\.json$/.test(file),
    'Invalid character source',
  )
  const { size, clips, file: sheet } = snap.parse(file)
  check(clips && typeof clips === 'object' && !Array.isArray(clips), 'Missing animations')
  const image = loadImage(snap, sheet)
  check(pair(size) && size.every((v) => v > 0), 'Invalid character format')
  const [w, h] = size
  for (const action of ['idle', 'run'])
    for (const dir of ['se', 'sw', 'nw', 'ne']) {
      const frames = clips[action + '_' + dir]
      check(
        Array.isArray(frames) &&
          frames.length &&
          frames.every(
            (f) =>
              pair([f.x, f.y]) &&
              f.x >= 0 &&
              f.y >= 0 &&
              f.x + w <= image.width &&
              f.y + h <= image.height &&
              Number.isSafeInteger(f.ms) &&
              f.ms > 0 &&
              (f.hand === undefined ||
                (Array.isArray(f.hand) &&
                  f.hand.length === 2 &&
                  f.hand.every((n, i) => Number.isFinite(n) && n >= 0 && n <= size[i]))) &&
              (f.lampMask === undefined ||
                (f.hand &&
                  Array.isArray(f.lampMask) &&
                  f.lampMask.length === 11 &&
                  f.lampMask.every((n) => Number.isInteger(n) && n >= 0 && n < 512))) &&
              Array.isArray(f.pivot) &&
              f.pivot.length === 2 &&
              f.pivot.every((v, i) => Number.isFinite(v) && v >= 0 && v <= size[i]),
          ),
        'Invalid map animation',
      )
    }
  return { png: image.png, size, clips }
}

export function makeKit(snap, a) {
  const { terrain: t, size } = a
  check(
    validKey(a.id) &&
      a.kind === 'tilesets' &&
      !a.variants &&
      !a.assembly &&
      !a.rig &&
      !a.generation &&
      size[0] === 640 &&
      size[1] === 676,
    'Invalid harbor tile format',
  )
  const palette = {}
  for (const [key, n] of Object.entries({ rock: 8, dark: 9, wood: 8, brass: 8, pine: 8 })) {
    const colors = t.palette?.[key]
    check(
      Array.isArray(colors) && colors.length === n && colors.every((c) => /^#[\da-f]{6}$/i.test(c)),
      'Invalid palette · ' + key,
    )
    palette[key] = colors.map((c) => parseInt(c.slice(1) + 'ff', 16))
  }
  const atlas = new Raster(...size),
    tiles = {},
    catalog = {}
  let index = 0
  for (const type of Object.keys(families)) {
    const stair = type.startsWith('stairs')
    for (let mask = 0; mask < (stair || type === 'water' ? 1 : 16); mask++)
      for (let k = 0; k < (stair ? 1 : 4); k++) {
        const id = [type, mask, k].join('_')
        const x = (index % 16) * 40,
          y = F(index / 16) * 52
        tiles[id] = makeTile(palette, type, k, mask)
        atlas.paste(tiles[id], x, y)
        catalog[id] = { type, mask, variant: k, x, y }
        index++
      }
  }
  check(
    t.props === undefined ||
      (t.props !== null && typeof t.props === 'object' && !Array.isArray(t.props)),
    'Invalid props',
  )
  const props = {},
    sprites = {}
  for (const [name, part] of Object.entries(t.props ?? {})) {
    check(part && typeof part === 'object', 'Incomplete prop · ' + name)
    const { kind, anchor, footprint } = part
    check(
      validKey(name) &&
        ['tree', 'building', 'boat', 'prop'].includes(kind) &&
        pair(anchor) &&
        pair(footprint) &&
        footprint.every((v) => v > 0 && v <= 64),
      'Invalid prop · ' + name,
    )
    const normal = loadImage(snap, part.file)
    const alternate = part.layers ? loadImage(snap, part.layers) : normal
    check(
      normal.width === alternate.width &&
        normal.height === alternate.height &&
        anchor[0] >= 0 &&
        anchor[0] <= normal.width &&
        anchor[1] >= 0 &&
        anchor[1] <= normal.height,
      'Incompatible anchor or dimensions · ' + name,
    )
    if (part.shadow !== undefined) {
      const { base, reach } = part.shadow ?? {}
      check(
        ['building', 'prop'].includes(kind) &&
          pair(base) &&
          base[0] >= 0 &&
          base[0] <= base[1] &&
          base[1] < normal.width &&
          Number.isInteger(reach) &&
          reach >= 2 &&
          reach <= 40 &&
          reach % 2 === 0,
        'Invalid shadow profile · ' + name,
      )
    }
    const { lamp, windows, foliage } = part
    check(
      (lamp === undefined || (typeof lamp === 'boolean' && kind === 'prop')) &&
        (foliage === undefined || typeof foliage === 'boolean') &&
        (windows === undefined ||
          (kind === 'building' &&
            Array.isArray(windows) &&
            windows.every(
              (p) =>
                Array.isArray(p) &&
                p.length === 3 &&
                p.every(Number.isSafeInteger) &&
                p[2] > 0 &&
                p[2] <= 256 &&
                p[0] + anchor[0] >= 0 &&
                p[0] + anchor[0] < normal.width &&
                p[1] + anchor[1] >= 0 &&
                p[1] + anchor[1] < normal.height,
            ))),
      'Invalid lighting · ' + name,
    )
    sprites[name] = { volume: normal, layers: alternate }
    props[name] = {
      kind,
      anchor,
      footprint,
      lamp,
      windows,
      foliage,
      ...(part.shadow ? { shadow: part.shadow } : {}),
      png: normal.png,
      ...(part.layers ? { layers: alternate.png } : {}),
    }
  }
  const terrain = { catalog, props, actor: loadActor(snap, t.actor), families }
  const variants = [
    {
      id: 'atlas',
      title: 'Atlas',
      png: atlas.png(),
      clips: [{ id: 'still', loop: false, frames: [{ x: 0, y: 0, ms: 1000 }] }],
    },
  ]
  return { asset: { ...a, terrain, variants }, palette, sprites, tiles }
}
