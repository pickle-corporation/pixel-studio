import { catalog } from './effects.mjs'
import { findEffects } from './effect-search.mjs'
import { check, hash } from './io.mjs'
import { decodeImage, encodeRGBA } from './png.mjs'

const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const triggers = [
  ['jump', /\b(?:jumps?|jumping|sauts?|saute|bondit|takeoff)\b/],
  ['land', /\b(?:landing|lands|atterrissage|atterrit|reception)\b/],
  ['dash', /\b(?:dash(?:es|ing)?|ruee|esquive|dodge)\b/],
  ['move', /\b(?:running|run|footsteps?|steps?|walking|marche|court|course|chaque pas)\b/],
  ['kill', /\b(?:death|dies?|on kill|each kill|elimination|mort|meurt|vaincu|defeated)\b/],
  ['hurt', /\b(?:hurt|wounded|blessure|blesse|subit|degats recus|takes damage)\b/],
  ['hit', /\b(?:on hit|hits?|impacts?|touches?|chaque coup|frappe)\b/],
  ['collect', /\b(?:pickup|collect(?:ion|ing)?|ramasse|ramassage|collecte)\b/],
  ['finish', /\b(?:victoire|finish|victory|arrivee|sortie|a la fin)\b/],
  ['start', /\b(?:apparition|au debut|entree|spawn|start)\b/],
  ['attack', /\b(?:attack\w*|shoot\w*|cast\w*|attaque\w*|tir\w*|lance\w*)\b/],
  ['phase', /\b(?:phase|transformation)\b/],
]
const events = new Set([
  ...triggers.map(([name]) => name),
  'enemy',
  'sky',
  'weather',
  'scenery',
  'aura',
  'transition',
])
const matchEvent = (text) => triggers.find(([, re]) => re.test(text))?.[0]
const enemy = /\b(?:boss|ennemi\w*|adversaire|enemy|enemies|foe)\b/

function eventFor(entry, text) {
  const { category, key, loop } = entry
  if (category === 'transitions') return 'transition'
  if (category === 'weather') return /aurora|clouds|god-rays|shooting-stars/.test(key) ? 'sky' : 'weather'
  const context = matchEvent(text)
  const attacker = enemy.test(text.split(/\b(?:against|at|towards?|contre|vers|sur|face a)\b/)[0])
    ? 'enemy'
    : 'attack'
  if (context) return context === 'attack' ? attacker : context
  if (category === 'moves' || category === 'melee' || category === 'projectiles') return attacker
  if (category === 'impacts') return key === 'impacts/heavy-landing' ? 'land' : 'hit'
  if (category === 'pickups') return loop ? 'scenery' : 'collect'
  if (category === 'ui') {
    if (/coin|level/.test(key)) return 'collect'
    if (/lost|health/.test(key)) return 'hurt'
    if (/achievement|quest|confetti/.test(key)) return 'finish'
    if (/crit|damage|combo/.test(key)) return 'hit'
  }
  if (category === 'spawn' && /death|disintegrate|soul-rise|burn/.test(key)) return 'kill'
  if (category === 'status' || /halo|shield|blessing|force-field|electrified|jetpack|charge/.test(key))
    return 'aura'
  if (category === 'explosions' || (category === 'lightning' && !loop)) return 'hit'
  if (/bolt|missile|fireball|lance|beam|breath|vine-whip/.test(key)) return 'attack'
  return loop ? 'scenery' : 'start'
}

function available(event, game) {
  switch (event) {
    case 'jump':
    case 'land':
      return game.controller === 'platformer'
    case 'finish':
      return game.controller === 'platformer' || !!game.combat
    case 'dash':
      return game.rules.some((r) => r.effects.boost)
    case 'collect':
      return !!game.collect
    case 'phase':
      return game.combat?.groups?.some((g) => g.phases.length > 1)
    case 'attack':
    case 'hit':
    case 'kill':
    case 'enemy':
    case 'hurt':
      return !!game.combat
    default:
      return true
  }
}

// A host can resolve metaphors into catalogue keys. It cannot provide shaders or files.
export function effectPlan(prompt, game, attacks, custom) {
  const entries = catalog().entries
  const auto = custom === undefined
  const matches = auto ? findEffects(prompt) : custom
  check(Array.isArray(matches) && (auto || matches.length <= 8), 'Expected at most eight scene effects')
  const used = new Set()
  const cues = []
  if (auto && matches.length > 8) matches.sort((a, b) => Number(b.explicit) - Number(a.explicit))
  const stages = Math.max(1, ...(game.combat?.groups ?? []).map((g) => g.phases.length))
  for (const item of matches) {
    check(
      item &&
        typeof item === 'object' &&
        (auto || Object.keys(item).every((k) => ['preset', 'event', 'phase'].includes(k))),
      'Invalid effect entry',
    )
    const entry = entries.find((e) => e.key === item.preset)
    check(entry, 'Unknown effect preset')
    const text = auto ? fold(item.clause).replace(entry.key, '') : ''
    const event = item.event === undefined ? eventFor(entry, text) : item.event
    check(events.has(event), 'Unknown effect event')
    check(
      (entry.category === 'weather') === ['sky', 'weather'].includes(event) &&
        (entry.category === 'transitions') === (event === 'transition'),
      'Incompatible effect layer',
    )
    const preset = entry.key
    if (auto && attacks) {
      if (
        ['attack', 'enemy'].includes(event) &&
        attacks.actions.some((a) => a.preset === preset && a.hostile === (event === 'enemy'))
      )
        continue
      if ((event === 'hit' && attacks.impact === preset) || (event === 'phase' && attacks.shift === preset))
        continue
    }
    let when = event
    if (!available(event, game)) {
      if (!auto && item.event !== undefined) check(false, 'Unavailable effect event: ' + event)
      when = entry.loop ? 'aura' : 'start'
    }
    const scoped = ['phase', 'hit', 'kill', 'enemy'].includes(when)
    const phase = auto && scoped ? Number(text.match(/\bphase\s*(\d+)/)?.[1] ?? 0) : item.phase
    if (phase !== undefined && (!auto || phase !== 0)) {
      check(scoped && Number.isInteger(phase) && phase >= 1 && phase <= stages, 'Invalid effect phase')
      if (when === 'phase' && phase === 1) {
        check(auto, 'Phase changes start at phase 2')
        when = 'enemy'
      }
    }
    const key = preset + '@' + when + (phase ?? 0)
    if (used.has(key)) continue
    used.add(key)
    cues.push({ preset, event: when, ...(phase ? { phase } : {}) })
    if (cues.length === 8) break
  }
  return cues
}

const frontOnly = new Set([
  'weather/cherry-blossoms',
  'weather/falling-leaves',
  'weather/rain',
  'weather/fireflies',
])
function style(image) {
  let r = 0,
    g = 0,
    b = 0,
    count = 0
  for (let i = 0; i < image.pixels.length; i += 4 * 97) {
    if (image.pixels[i + 3] < 128) continue
    r += image.pixels[i]
    g += image.pixels[i + 1]
    b += image.pixels[i + 2]
    count++
  }
  const peak = Math.max(1, r, g, b)
  return {
    tint: [r, g, b].map((c) => 0.85 + (0.15 * c) / peak),
    bright: (r * 3 + g * 6 + b) / Math.max(1, count * 10) > 148,
  }
}

// Match the local actor's resting silhouette instead of including the catalogue mannequin.
function silhouette(sheet, cell, rows) {
  let l = cell,
    r = 0,
    t = rows,
    b = 0
  const at = (x, y) => (y * sheet.width + x) * 4
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cell; x++) {
      if (sheet.pixels[at(x, y) + 3] < 100) continue
      l = Math.min(l, x)
      r = Math.max(r, x)
      t = Math.min(t, y)
      b = Math.max(b, y)
    }
  check(r >= l && b >= t, 'Missing actor for scene effects')
  const h = 38,
    w = Math.min(48, Math.max(8, Math.round(((r - l + 1) * h) / (b - t + 1))))
  const data = new Uint8Array(w * h),
    pixels = new Uint32Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = at(l + Math.floor((x * (r - l + 1)) / w), t + Math.floor((y * (b - t + 1)) / h))
      if (sheet.pixels[p + 3] < 100) continue
      data[y * w + x] = 1
      pixels[y * w + x] = sheet.pixels.readUInt32LE(p)
    }
  return {
    mask: { w, h, data },
    pixels,
    x: -Math.floor(w / 2),
    y: -h,
    w,
    h,
    k: 2,
    head: [0, -h],
    chest: [0, -26],
    eyes: [
      [w >> 1, 4],
      [(w >> 1) + 1, 4],
    ],
  }
}

function atlas(entry, actor, look) {
  const front = frontOnly.has(entry.key)
  const screen = entry.category === 'weather' || entry.category === 'transitions'
  const scale = screen ? 80 : Math.min(100, Math.max(50, Math.round(16000 / Math.max(entry.w, entry.h))))
  const seq = catalog().sequence(
    entry,
    { seed: entry.seed, color: entry.color, ms: entry.ms, scale, power: 100 },
    { actor, front },
  )
  const { w, h, x, y } = seq
  const frames = Math.min(seq.n, screen ? 96 : 48, Math.ceil((seq.ms * 18) / 1000))
  const cols = Math.ceil(Math.sqrt((frames * h) / w)),
    width = w * cols,
    height = h * Math.ceil(frames / cols)
  const pixels = Buffer.alloc(width * height * 4)
  let visible = 0
  for (let i = 0; i < frames; i++) {
    const k = seq.loop
      ? Math.floor((i * seq.n) / frames)
      : Math.round((i * (seq.n - 1)) / Math.max(1, frames - 1))
    const data = seq.frames[k]
    let base = (Math.floor(i / cols) * h * width + (i % cols) * w) * 4
    for (let v = 0; v < h; v++) {
      if (entry.key === 'weather/fireflies' && v >= h * 0.85) break
      for (let u = 0; u < w; u++) {
        const s = (v * w + u) * 4,
          d = base + u * 4
        const a = data[s + 3]
        if (!a) continue
        for (let c = 0; c < 3; c++) pixels[d + c] = Math.round(data[s + c] * look.tint[c])
        pixels[d + 3] = a
        visible += a
      }
      base += width * 4
    }
  }
  check(visible > 0, 'Invisible catalogue effect: ' + entry.key)
  return {
    png: encodeRGBA({ width, height, pixels }),
    w,
    h,
    x,
    y,
    cols,
    frames,
    coverage: visible / (255 * frames * w * h),
  }
}

export function exportEffects(cues, land, sheet, platform, texture, prefix = 'fx', enemies = []) {
  if (!cues.length) return []
  const look = style(land),
    actor = silhouette(sheet, platform ? 80 : 160, platform ? 56 : 160)
  const masks = []
  const cache = new Map()
  const textures = new Map()
  const weather = cues.filter((c) => ['sky', 'weather'].includes(c.event)).length
  function bind(cue, entry, mask, group = 0) {
    const file = prefix + entry.slot + (group ? '-g' + group : '')
    if (!cache.has(file)) {
      const { png, ...info } = atlas(entry, mask, look)
      const key = hash(png)
      if (!textures.has(key)) {
        texture(file, png)
        textures.set(key, file)
      }
      cache.set(file, { file: textures.get(key), ...info })
    }
    const { coverage, ...info } = cache.get(file)
    const overlay = ['weather', 'sky'].includes(cue.event)
    const budget = (look.bright ? 0.1 : 0.14) / Math.max(1, weather)
    const alpha = overlay
      ? Math.min(0.95, budget / Math.max(0.001, coverage))
      : cue.event === 'aura'
        ? 0.67
        : 1
    const scale = overlay || cue.event === 'transition' ? 1 : Math.min(1, 140 / info.w, 110 / info.h)
    let ms = entry.ms
    if (
      ['attack', 'enemy', 'hit', 'hurt', 'dash', 'jump', 'land', 'collect', 'kill', 'phase'].includes(
        cue.event,
      )
    )
      ms = Math.min(ms, cue.event === 'kill' ? 850 : 480)
    return { ...cue, ...info, ms, alpha, scale, seed: entry.seed, ...(group ? { group } : {}) }
  }
  return cues.flatMap((cue) => {
    const entry = catalog().entries.find((e) => e.key === cue.preset)
    if (
      !enemies.length ||
      !['enemy', 'hit', 'kill', 'phase'].includes(cue.event) ||
      !catalog().usesActor(entry.key)
    )
      return bind(cue, entry, actor)
    return enemies.map((bytes, i) => {
      if (!masks[i]) {
        const sheet = decodeImage(bytes, 'enemy')
        masks[i] = silhouette(sheet, sheet.width / 4, sheet.height / 2)
      }
      return bind(cue, entry, masks[i], i + 1)
    })
  })
}
