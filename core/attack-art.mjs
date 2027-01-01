import { positivePrompt } from './gameplay.mjs'
import { encounterDescriptions } from './combat.mjs'
import { catalog } from './effects.mjs'
import { encodeRGBA } from './png.mjs'

// The catalogue uses stage coordinates. Register each clip on its point of contact.
const clips = {
  'melee/sword-slash': [43, 58, 0.55, [1, 2, 4, 6, 9]],
  'melee/claw-swipe': [39, 66, 0.57, [2, 4, 6, 8, 11]],
  'melee/double-slash': [49, 69, 0.51, [2, 4, 6, 8, 11]],
  'melee/thrust': [42, 41, 0.29, [2, 3, 4, 5, 6]],
  'projectiles/plasma-shot': [108, 30, 0.52, [0, 3, 6, 9, 0]],
  'projectiles/laser-bolt': [108, 16, 0.5, [1, 5, 8, 12, 1]],
  'projectiles/arrow': [87, 16, 0.49, [0, 3, 6, 9, 0]],
  'fire/fireball': [107, 28, 0.46, [1, 5, 9, 13, 1]],
  'water/water-orb': [50, 48, 0.31, [0, 8, 16, 24, 0]],
  'ice/ice-lance': [137, 32, 0.42, [0, 3, 6, 9, 0]],
  'arcane/arcane-orb': [68, 51, 0.34, [0, 5, 9, 14, 0]],
  'arcane/spell-charge': [58, 56, 0.48, [0, 3, 7, 10, 15]],
  'projectiles/muzzle-pistol': [44, 39, 0.86, [0, 1, 2, 3, 4]],
  'impacts/hit-spark': [44, 45, 0.55, [0, 1, 2, 3, 4]],
  'impacts/crit-hit': [84, 83, 0.33, [0, 2, 4, 6, 8, 10, 12, 14]],
  'arcane/mana-burst': [104, 90, 0.39, [6, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 23, 26]],
}

const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
function select(text, attack, foe) {
  if (attack === 'melee') {
    if (/thrust|rapier|\blance\b|spear|estoc/.test(text)) return 'melee/thrust'
    if (/dual|double (?:slash|lame)|deux lames/.test(text)) return 'melee/double-slash'
    if (/griff|claw|fang|crocs/.test(text)) return 'melee/claw-swipe'
    if (/sword|katana|sabre|epee|blade/.test(text)) return 'melee/sword-slash'
    return foe ? 'melee/claw-swipe' : 'melee/sword-slash'
  }
  const projectile = text.match(
    /\b(?:shoots?|fires?|tire(?:nt)?|projette(?:nt)?|launch(?:es)?)\s+([^.,;!?]+)/,
  )?.[1]
  if (projectile) text = projectile
  if (/arrow|archer|fleche|\bbow\b|\barc\b/.test(text)) return 'projectiles/arrow'
  if (/glace|givre|frost|\bice\b/.test(text)) return 'ice/ice-lance'
  if (/vapeur|water|steam|bubble|bulle|\beau\b/.test(text)) return 'water/water-orb'
  if (/fireball|firebolt|\bfire\b(?! (?:a |an )?(?:laser|rifle|gun))|flam|braise|\bfeu\b/.test(text))
    return 'fire/fireball'
  if (/laser|pistol|rifle|fusil/.test(text)) return 'projectiles/laser-bolt'
  if (/arcane|magi|sorc|spell/.test(text)) return 'arcane/arcane-orb'
  if (foe?.burst > 1) return 'fire/fireball'
  if (foe?.behavior === 'sentry') return 'projectiles/laser-bolt'
  return foe ? 'arcane/arcane-orb' : 'projectiles/plasma-shot'
}

export function attackPlan(prompt, combat) {
  if (!combat) return
  const brief = fold(positivePrompt(prompt))
  const [subject, ...rest] = brief.split(
    /\b(?:contre|against|affronte[rz]?|elimin(?:e|er)|defeat|fight|ennemis?|enemies|enemy|boss)\b/,
  )
  const gear =
    rest.join(' ').match(/\b(?:with (?:my|your|his|her)|avec (?:son|sa|ses)|player|joueu[rs]e?)\b[^.,;]*/g) ??
    []
  const hero = [subject, ...gear].join(' ')
  const groups = combat.groups ?? [
    { name: gear.reduce((s, g) => s.replace(g, ''), rest.join(' ')), phases: [combat] },
  ]
  const actions = []
  function register(preset, hostile) {
    let i = actions.findIndex((a) => a.preset === preset && a.hostile === hostile)
    if (i < 0) i = actions.push({ preset, hostile }) - 1
    return 13 + 5 * i
  }
  const player = register(select(hero, combat.weapon), false)
  const solo = groups.filter((g) => g.boss).length === 1
  const details = new Map(solo ? encounterDescriptions(brief).instructions : [])
  const foes = groups.map((g) => ({
    phases: g.phases.map((p, i) => {
      const text = g.boss && solo && details.has(i + 1) ? details.get(i + 1) : fold(g.name)
      return register(select(text, p.attack, p), true)
    }),
  }))
  const muzzle = /pistol|rifle|fusil|gun\b/.test(hero) ? 'projectiles/muzzle-pistol' : 'impacts/hit-spark'
  return {
    hero: player,
    foes,
    actions,
    muzzle,
    trail: actions.some((a) => a.preset.endsWith('-orb')) ? 'projectiles/plasma-shot' : null,
    charge: 'arcane/spell-charge',
    impact: 'impacts/crit-hit',
    shift: 'arcane/mana-burst',
  }
}

const side = 64,
  width = 16 * side
const cold = [0x182350, 0x2858ad, 0x20bfee, 0x87fff6, 0xffffff]
const warm = [0x471032, 0xad2041, 0xff5221, 0xffc143, 0xfffce4]

function renderClip(preset) {
  const lib = catalog()
  const entry = lib.entries.find((e) => e.key === preset)
  const seq = lib.sequence(entry, {
    seed: entry.seed,
    color: entry.color,
    ms: entry.ms,
    scale: 100,
    power: 100,
  })
  const [x, y, scale, indices] = clips[preset]
  const h = preset.endsWith('-orb') ? seq.h - 18 : seq.h
  return indices.map((i) => ({ x, y, scale, w: seq.w, h, rgba: seq.frames[i] }))
}

// Downsample on the destination grid. Preserve thin highlights and leave a transparent gutter.
function stamp(image, col, row, source, angle, palette, launch = false) {
  const { x, y, scale, w, h, rgba } = source
  const dx = Math.cos(angle),
    dy = Math.sin(angle)
  const origin = (row * side + 32) * width + col * side + 32
  const mask = new Uint8Array(side * side)
  for (let j = -30; j < 30; j++)
    for (let i = -30; i < 30; i++) {
      const u = i * dx + j * dy,
        v = j * dx - i * dy
      if (launch && u < -7) continue
      const sx = x + u / scale,
        sy = y + v / scale
      let best = 0,
        offset = 0
      for (const oy of [-0.25, 0.25])
        for (const ox of [-0.25, 0.25]) {
          const a = Math.round(sx + ox / scale),
            b = Math.round(sy + oy / scale)
          if (a < 0 || b < 0 || a >= w || b >= h) continue
          const k = (b * w + a) * 4
          const light = (rgba[k] + rgba[k + 1] + rgba[k + 2]) * rgba[k + 3]
          if (light > best) {
            best = light
            offset = k
          }
        }
      if (!best) continue
      const alpha = rgba[offset + 3]
      if (alpha < 55) continue
      const shade = Math.min(4, Math.floor(best / alpha / 164))
      const rgb = palette ? palette[shade] : (rgba[offset] << 16) | (rgba[offset + 1] << 8) | rgba[offset + 2]
      image.pixels.writeUInt32BE((rgb * 256 + alpha) >>> 0, (origin + j * width + i) * 4)
      if (alpha >= 175) mask[(j + 32) * side + i + 32] = 1
    }
  if (!palette || row === 11 || (row >= 6 && row <= 10)) return
  for (let i = side; i < mask.length - side; i++) {
    if (!mask[i]) continue
    const k = origin + ((i >> 6) - 32) * width + (i % side) - 32
    for (const offset of [-1, 1, -width, width]) {
      const pos = 4 * (k + offset)
      if (image.pixels[pos + 3] < 120) image.pixels.writeUInt32BE((palette[0] * 256 + 180) >>> 0, pos)
    }
  }
}

export function attackSheet(plan) {
  const height = (13 + plan.actions.length * 5) * side
  const image = { width, height, pixels: Buffer.alloc(width * height * 4) }
  const charge = renderClip(plan.charge)
  const muzzle = renderClip(plan.muzzle)
  const hit = renderClip(plan.impact)
  const shift = renderClip(plan.shift)
  const trail = plan.trail && renderClip(plan.trail)
  const actions = plan.actions.map(({ preset }) => renderClip(preset))
  for (let col = 0; col < 16; col++) {
    const angle = (col * Math.PI) / 8
    for (let i = -3; i <= 2; i++) {
      const radius = 2 - i
      for (let j = -3; j <= 3; j++) {
        const slope = Math.abs(j) * 1.5
        if (Math.abs(slope - radius) > 1.8) continue
        const u = Math.round(Math.cos(angle) * i - Math.sin(angle) * j)
        const v = Math.round(Math.sin(angle) * i + Math.cos(angle) * j)
        const rgb = warm[Math.abs(slope - radius) < 0.6 ? 3 : 0]
        image.pixels.writeUInt32BE((rgb * 256 + 255) >>> 0, 4 * ((32 + v) * width + 32 + col * side + u))
      }
    }
    for (let f = 0; f < 5; f++) {
      stamp(image, col, 1 + f, charge[f], angle, warm)
      stamp(image, col, 6 + f, muzzle[f], angle, cold)
      plan.actions.forEach(({ hostile, preset }, index) => {
        const row = 13 + index * 5 + f,
          palette = hostile ? warm : cold
        if (f < 4 && preset.endsWith('-orb')) stamp(image, col, row, trail[f], angle, palette)
        stamp(image, col, row, actions[index][f], angle, palette, f === 4 && !preset.startsWith('melee/'))
      })
    }
    stamp(image, col, 11, hit[col % 8], 0, col < 8 ? cold : warm)
    stamp(image, col, 12, shift[col], 0, null)
  }
  return encodeRGBA(image)
}
