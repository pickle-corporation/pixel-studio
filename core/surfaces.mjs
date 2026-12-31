import { check } from './io.mjs'
import { Raster } from './terrain.mjs'

// The red channel is a material class, green stores emission, blue the frontmost owner.
const water = 0,
  paving = 30,
  timber = 55,
  wall = 85,
  prop = 125,
  boat = 145,
  building = 165,
  foliage = 195,
  lamp = 230
const { round, floor, max, min, abs } = Math
const byte = (n) => max(0, min(255, round(n)))
const rgb = (r, g, b) => ((byte(r) << 24) | (byte(g) << 16) | (byte(b) << 8) | 255) >>> 0
const lampRows = [
  '......b......',
  '.....ala.....',
  '......b......',
  '.....ccc.....',
  '....cdddc....',
  '...cddeddc...',
  '..bbbcccbbb..',
  '.abbbbbbbbba.',
  '..aceeeeeca..',
  '..bffgggffb..',
  '..bffghgffb..',
  '..bfgghggfb..',
  '..bfghhhgfb..',
  '..bfgghggfb..',
  '..bffghgffb..',
  '..bffgggffb..',
  '..acceeecca..',
  '.abbbbbbbbba.',
  '...cdddddc...',
  '....abcba....',
  '.....aba.....',
]
const palette = {
  a: 0x12182cff,
  l: 0xffe599ff,
  b: 0x302137ff,
  c: 0x894034ff,
  d: 0xbf6235ff,
  e: 0xffac38ff,
  f: 0xffcc50ff,
  g: 0xffe599ff,
  h: 0xfffcdcff,
}

export function lights(m, props, settings) {
  if (settings === undefined) return
  check(
    Number.isFinite(settings?.hour) &&
      settings.hour >= 0 &&
      settings.hour < 24 &&
      Number.isInteger(settings.rain) &&
      settings.rain >= 0 &&
      settings.rain <= 100,
    'Invalid time or rain level',
  )
  const lamps = [],
    windows = []
  for (const o of m.objects) {
    const p = props[o.name],
      [x, y] = o.pos
    if (p.lamp) lamps.push([x, y - 31])
    for (const [dx, dy, r] of p.windows ?? []) windows.push([x + dx, y + dy, r])
  }
  check(
    lamps.length <= 16 && windows.length <= 32 && m.objects.length <= 255,
    'Lighting capacity exceeded',
  )
  return { hour: settings.hour, rain: settings.rain, lamps, windows }
}

export function materials(m, kit, mode, passes) {
  const { width: w, height: h } = passes.land
  const paint = new Raster(w, h),
    surface = new Raster(w, h, rgb(water, 0, 0)),
    shape = new Raster(w, h),
    mirror = new Raster(w, h, rgb(0, 0, 0))
  for (const pass of Object.values(passes)) paint.paste(pass, 0, 0)
  for (const id of m.order) {
    const c = m.cells[id],
      tile = kit.tiles[c.tile]
    const x = c.pos[0] - 20,
      y = c.pos[1] - 10 + c.z - 28
    const stairs = c.type.startsWith('stairs')
    for (let i = 0; i < 40; i++) {
      const end = 28 - c.z + 19 - floor(abs(i - 19.5) / 2 + 0.5)
      for (let j = 0; j < 52; j++)
        if (tile.at(i, j)) {
          const kind = !stairs && j > end ? wall : c.type === 'quay' || stairs ? paving : timber
          surface.dot(x + i, y + j, rgb(kind, 0, 0))
        }
    }
  }
  for (const [index, o] of m.objects.entries()) {
    const p = kit.asset.terrain.props[o.name],
      sprite = kit.sprites[o.name][mode]
    const kind = o.building
      ? building
      : p.kind === 'tree' || p.foliage
        ? foliage
        : o.boat
          ? boat
          : prop
    paint.paste(sprite, o.left, o.top)
    for (let j = 0; j < sprite.height; j++)
      for (let i = 0; i < sprite.width; i++) {
        const k = 4 * (j * sprite.width + i),
          [x, y] = [o.left + i, o.top + j]
        if (!sprite.pixels[k + 3]) continue
        const r = sprite.pixels[k],
          g = sprite.pixels[k + 1],
          b = sprite.pixels[k + 2]
        const emit =
          p.windows &&
          r > 196 &&
          g > 122 &&
          b < 208 &&
          r > b * 1.35 &&
          p.windows.some(
            ([dx, dy, radius]) => Math.hypot(x - o.pos[0] - dx, y - o.pos[1] - dy) < radius * 0.6,
          )
        surface.dot(x, y, rgb(kind, emit ? (g > 172 ? 255 : 125) : 0, index + 1))
      }
    if (p.lamp)
      lampRows.forEach((row, j) =>
        [...row].forEach((ch, i) => {
          if (!palette[ch]) return
          const x = o.pos[0] + i - 6,
            y = o.pos[1] - 41 + j
          check(x >= 0 && x < w && y >= 0 && y < h, 'Lantern out of bounds')
          paint.dot(x, y, palette[ch])
          surface.dot(x, y, rgb(lamp, ch >= 'f' ? 255 : ch === 'e' ? 142 : 0, index + 1))
        }),
      )
  }
  const light = new Float32Array(w * h),
    s = surface.pixels,
    a = paint.pixels
  for (let k = 0; k < light.length; k++)
    light[k] = a[k * 4] * 0.26 + a[k * 4 + 1] * 0.6 + a[k * 4 + 2] * 0.14
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = y * w + x,
        type = s[k * 4],
        o = m.objects[s[k * 4 + 2] - 1]
      let nx = 0,
        ny = type === water ? -0.72 : type === paving || type === timber ? -0.68 : 0
      let gloss = type === water ? 225 : type === paving ? 118 : type === timber ? 88 : 50
      if (type === building) {
        const u = x - o.pos[0],
          v = y - o.pos[1],
          corner = 20 * (o.w - o.h)
        const roof =
          v < min(o.w * 20 - u * 0.5, o.h * 20 + u * 0.5) - round((o.pos[1] - o.top) * 0.69)
        nx = roof ? 0.32 : u < corner ? -0.55 : 0.55
        ny = roof ? -0.6 : 0.09
        gloss = roof ? 122 : 45
      } else if (o) {
        nx = max(-0.7, min(0.7, (x - o.pos[0]) / (type === foliage ? 52 : 24)))
        ny = -0.25
        gloss = type === foliage ? 22 : type === lamp ? 200 : 76
      }
      const sample = (i) => (s[i * 4] === type ? light[i] : light[k])
      if (x > 0 && x < w - 1) nx += (sample(k - 1) - sample(k + 1)) * 0.0018
      if (y > 0 && y < h - 1) ny += (sample(k - w) - sample(k + w)) * 0.0018
      shape.dot(x, y, rgb(128 + nx * 102, 128 + ny * 102, gloss))
      if (!o) continue
      // Project only visible pixels. The two receiver planes have different heights.
      const dx = x - o.pos[0]
      const base =
        o.pos[1] +
        (o.building
          ? min(o.w * 20 - dx * 0.5, o.h * 20 + dx * 0.5)
          : o.boat
            ? (o.name.endsWith('-y') ? -0.5 : 0.5) * dx + 12
            : 0)
      if (y > base) continue
      for (const sea of [false, true]) {
        const d = round(2 * (base + (sea ? o.z : 0)) - y)
        const target = s[(d * w + x) * 4]
        if (sea ? target !== water : target !== paving && target !== timber) continue
        const fade = 255 - (d - base) * (sea ? 1.4 : 2.9)
        if (fade > 0) mirror.dot(x, d, rgb(y >> 8, y & 255, fade))
      }
    }
  return { paint: paint.png(), surface: surface.png(), shape: shape.png(), mirror: mirror.png() }
}
