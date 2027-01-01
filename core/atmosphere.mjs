import { decodeImage, encodeRGBA } from './png.mjs'
import { check } from './io.mjs'

// A repeatable tile. Each octave wraps horizontally so layers can drift indefinitely.
let mist
export function mistTexture() {
  if (mist) return mist
  const pixels = Buffer.alloc(512 * 128 * 4, 255)
  let seed = 3819
  const grid = Float32Array.from(
    { length: 256 * 128 },
    () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  )
  const ease = (u) => u * u * (3 - 2 * u)
  function noise(x, y, n) {
    const u = Math.floor(x * n),
      v = Math.floor(y * n),
      a = ease(x * n - u),
      b = ease(y * n - v)
    const cell = (i, j) => grid[(i & (n - 1)) + ((j & 127) << 8)]
    return (
      (1 - b) * ((1 - a) * cell(u, v) + a * cell(u + 1, v)) +
      b * ((1 - a) * cell(u, v + 1) + a * cell(u + 1, v + 1))
    )
  }
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 512; x++) {
      const u = x / 512,
        v = y / 128
      const w = v + 0.26 * (noise(u, v * 0.7, 8) - 0.5) + 0.085 * (noise(u, v * 0.48, 32) - 0.5)
      let n = 0
      for (let k = 0; k < 6; k++) n += 0.46 * 0.59 ** k * noise(u, w * 0.58, 8 << k)
      const p = (y * 512 + x) * 4
      pixels[p + 3] =
        255 * Math.min(1, Math.max(0, (n - 0.306) * 2.12)) * Math.sin(v * Math.PI) ** 2.4
    }
  mist = encodeRGBA({ width: 512, height: 128, pixels })
  return mist
}

// Sample on a fixed grid, independent of source resolution. Group highlights by
// neighbourhood and keep local maxima far enough apart to avoid stacked halos.
function analyze(png) {
  const { width, height, pixels } = decodeImage(png, 'landscape')
  let purple = 0,
    green = 0,
    blue = 0,
    brightness = 0,
    count = 0
  const warm = [],
    violet = [],
    sun = [],
    cores = new Uint8Array(320 * 180)
  for (let y = 1; y < 360; y += 2)
    for (let x = 1; x < 640; x += 2) {
      const i = 4 * (Math.floor((y * height) / 360) * width + Math.floor((x * width) / 640))
      if (pixels[i + 3] < 128) continue
      const r = pixels[i],
        g = pixels[i + 1],
        b = pixels[i + 2]
      brightness += (r + 2 * g + b) / 4
      count++
      if (b > r + 16 && b > g + 8) blue++
      if (g > r + 10 && g > b + 10) green++
      if (b > 110 && r > g + 22 && b > g + 38) purple++
      if (r > 244 && g > 203 && r - b > 44 && g > b + 28) cores[(y >> 1) * 320 + (x >> 1)] = 1
      if (r > 230 && g > 126 && r - b > 90 && g > b + 43) warm.push({ x, y, score: r + g - b })
      if (r > 207 && b > 230 && b - g > 55 && r - g > 30)
        violet.push({ x, y, score: r + b + g * 0.3 })
      if (y < 120 && r > 219 && g > 209) sun.push({ x, y, score: r + g + b - 1.1 * y })
    }
  for (const p of warm) {
    let nearby = 0
    for (let y = Math.max(0, (p.y >> 1) - 3); y <= Math.min(179, (p.y >> 1) + 3); y++)
      for (let x = Math.max(0, (p.x >> 1) - 3); x <= Math.min(319, (p.x >> 1) + 3); x++)
        nearby += cores[y * 320 + x]
    p.score = nearby + p.score / 512
  }
  function peaks(points, spacing, n) {
    const result = []
    for (const p of points.sort((a, b) => b.score - a.score)) {
      if (result.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > spacing)) result.push(p)
      if (result.length === n) break
    }
    return result
  }
  return {
    green: green > count * 0.09,
    cold: blue > count * 0.32,
    dark: brightness < 78 * count,
    crystal: purple > count * 0.04,
    warm: peaks(
      warm.filter((p) => p.score >= (purple > count * 0.04 ? 4 : 2)),
      72,
      5,
    ),
    violet: peaks(violet, 88, 5),
    sun: peaks(sun, 60, 1)[0],
  }
}

export function atmosphere(setting, land, components) {
  check(
    ['auto', 'sunlit', 'frost', 'crystal', 'ambient'].includes(setting),
    'Invalid scene atmosphere',
  )
  const zones = Object.fromEntries(components.map((c) => [c.kind, c]))
  const image = analyze(land)
  function chooseProfile() {
    if (setting !== 'auto') return setting
    if (zones.snow?.strength) return 'frost'
    if (image.crystal) return 'crystal'
    if (zones.rays?.strength || zones.leaves?.strength || (image.green && !image.dark)) return 'sunlit'
    return image.cold && !image.dark ? 'frost' : 'ambient'
  }
  const profile = chooseProfile()
  const layers = []
  function layer(brush, x, y, w, h, color, alpha, speed = 0) {
    layers.push({ brush, x, y, w, h, color, alpha, speed })
  }
  const glow = (x, y, w, h, color, alpha) => layer('glow', x, y, w, h, color, alpha)
  const daylight = profile === 'sunlit',
    ice = profile === 'frost',
    cave = profile === 'crystal'
  const fog = zones.haze
  const level = fog?.y ?? (cave ? 310 : ice ? 188 : daylight ? 209 : 165)
  // Respect explicit zeroes and avoid stacking a full second haze or shaft pass.
  const amount = fog ? Math.sqrt(fog.strength) : 1
  if (amount) {
    const height = Math.max(cave ? 145 : 0, fog?.h ?? (ice ? 84 : 72))
    const base = cave ? 0x9861ff : ice ? 0x96d5ff : daylight ? 0xb7f2e7 : 0x9aaad5
    const edge = cave ? 0x66cbff : ice ? 0xd9efff : 0xfffbe0
    layer('mist', 0, level, 748, height, base, (cave ? 0.73 : ice ? 0.5 : 0.36) * amount, 16)
    layer(
      'mist',
      0,
      Math.min(354, level + height * 0.19),
      538,
      height * 0.66,
      edge,
      (cave ? 0.64 : ice ? 0.38 : 0.23) * amount,
      -12,
    )
    if (cave) layer('mist', 0, level - 22, 605, 104, 0xb566ff, 0.49 * amount, 9)
    if (ice) layer('mist', 0, 78, 830, 136, 0xadc4ff, 0.29 * amount, -9)
  }
  if (zones.rays?.strength !== 0 && (daylight || ice || cave)) {
    const x = zones.rays?.x ?? (cave ? 345 : ice ? 215 : (image.sun?.x ?? 260))
    const y = zones.rays?.y ?? 85
    layer(
      'rays',
      x,
      y + 48,
      daylight ? 391 : 258,
      342,
      cave ? 0xa385ff : ice ? 0xffdee4 : 0xffeb9c,
      zones.rays?.strength ? 0.22 : 0.42,
    )
    if (daylight) glow(x, y - 33, 290, 201, 0xffbc47, 0.42)
  }
  if (zones.bloom?.strength !== 0) {
    if (cave) {
      glow(320, 335, 551, 289, 0x534bff, 0.48)
      for (const p of image.violet) layer('crystal', p.x, p.y, 161, 116, 0xee44ff, 0.69)
    }
    if ((!daylight && image.dark) || ice || cave) {
      for (const p of image.warm) {
        if (zones.fire && Math.hypot(p.x - (zones.fire.x ?? 420), p.y - (zones.fire.y ?? 266)) < 46)
          continue
        layer('lamp', p.x, p.y, 102, 97, 0xff8d30, 0.85)
      }
    }
  }
  return { profile, layers }
}
