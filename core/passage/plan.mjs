import { check, hash } from '../io.mjs'
import { characterStudies } from '../character-studies.mjs'
import { castDesign } from '../cast.mjs'

const layout = `A production texture atlas of EIGHT SEPARATE COSTUME PARTS, for a 2D pixel art game. Transparent background. Widescreen canvas width exactly twice the height. Perfect invisible 4 COLUMN x 2 ROW grid of 8 equal square cells. One isolated part in each cell centered with wide transparent gutter. NEVER assemble a character. No border no shadows no grid lines no writing. Each piece fills about 75% of its cell height. All pieces seen in the exact same 3/4 view facing RIGHT from slightly above. Each limb points STRAIGHT DOWN for rigging. High end hand-pixeled animation art, masterful bold silhouette, clean hard pixel clusters with deep ink purple outlines, layered material shadows, moonlit edges from top left. Rich luminous colors.

TOP row in order: complete head and hair without neck, short armless torso from collar to just below belt, one upper arm from shoulder to elbow, one forearm including hand. BOTTOM row: one thigh from hip to knee, one shin from knee to ankle without foot, one shoe ONLY with flat sole and toe to right, trailing fabric horizontal with attachment on right. Last cell is an unused cloth swatch if no trailing fabric. Each cell has one completely separate piece. No scene or lettering.`
const environment = `Original detailed full bleed 16:9 pixel art game environment. No characters, UI, text, frame, foreground overlay, particles, or painted light rays. Orthographic camera looking down, no horizon. A broad uninterrupted traversable surface across the ENTIRE frame from the LEFT edge at 35% height through the center at 57% to RIGHT edge at 79%, sloping down to the RIGHT. 17% canvas height wide, gently textured, keep this route clear. Place an iconic storytelling landmark on the far side upper right, distant layers in atmospheric perspective. Fine handcrafted pixel clusters, angular shadows, color ramps, shafts of light implied by pools of brightness from upper left. Luminous highlights, readable silhouette at game scale. Preserve the subject's world, palette, time of day and mood.`
export function passagePlan(prompt) {
  check(typeof prompt === 'string' && prompt.trim() && prompt.length <= 4000, 'Expected a passage prompt')
  const s = prompt.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const snow = /neige|givre|glace|hiver|winter|snow|frost|frozen/.test(s) && !/sans neige|no snow/.test(s)
  const cold = snow || /lune|nuit|night|moon|nocturne/.test(s)
  const observatory = /observato|aqueduc|aqueduct/.test(s)
  const station = /\b(halte|gare|rails?|train|station|marais|marsh|swamp)\b|railway|ferroviaire/.test(s)
  const land = observatory ? 'observatory' : station ? 'halt' : null
  const scout = /eclaireuse|\bscout\b/.test(s)
  const warden = /gardienne du givre|frost warden|masque de chouette|owl mask/.test(s)
  let actor = scout ? 'scout' : warden ? 'warden' : null
  if (!actor) {
    try {
      const spec = castDesign({ prompt })
      if (spec.head !== 'human') actor = 'cast'
    } catch (error) {
      if (!error.message.startsWith('Original anatomy needs')) throw error
    }
  }
  const pace =
    /sans courir|walk only|marche seulement|marche lentement|se promene/.test(s) ||
    (/\b(marche|walks?|walking)\b/.test(s) && !/cour(t|se|ir)|run/.test(s))
      ? 'walk'
      : /sprint|course seule|run only/.test(s) ||
          (/\b(court|courant|runs?|running)\b/.test(s) && !/marche|walk/.test(s))
        ? 'run'
        : 'mixed'
  const parallax = !/sans (?:parallaxe|premier plan)|no (?:foreground|parallax)/.test(s)
  const beams = /sans rayons|no (?:rays|beams)/.test(s) ? 0 : cold ? 0.69 : 1
  const mist = /sans (?:brume|brouillard)|no (?:mist|fog)/.test(s) ? 0 : 1
  const wet = land === 'halt' || /\bwater|\briver|canal|riviere|\beau\b|\blac\b|lake|lagun/.test(s)
  const foreground = snow
    ? 'pine'
    : /desert|ruine|ruin|canyon|desertique/.test(s)
      ? 'stone'
      : /ville|city|urban|neon|toits/.test(s)
        ? 'cables'
        : wet
          ? 'marsh'
          : 'wood'
  const tail =
    (scout || warden || /scarf|echarpe|ruban|ribbon/.test(s)) &&
    !/sans echarpe|no scarf|without (?:a )?scarf/.test(s)
  return {
    prompt,
    actor,
    land,
    foreground,
    cold,
    snow,
    pace,
    parallax,
    beams,
    mist,
    wet,
    tail,
    leaves: !snow && !/sans feuilles|no leaves/.test(s),
    seed: land === 'halt' ? 50804 : parseInt(hash(prompt).slice(0, 7), 16) || 1,
    art: { land: environment + ' World brief: ' + prompt, atlas: layout + ' Costume brief: ' + prompt },
    studies: characterStudies(prompt),
  }
}
export function recipeFor(prompt, options = {}) {
  const p = passagePlan(prompt)
  const { art, studies, ...defaults } = p
  const r = { ...defaults, ...options, prompt }
  check(
    ['halt', 'observatory', 'custom'].includes(r.land),
    'Generate a new 16:9 landscape with the passage-plan art brief',
  )
  check(
    ['scout', 'warden', 'atlas', 'cast'].includes(r.actor),
    'Generate an original 4 by 2 costume atlas with the passage-plan art brief',
  )
  check(['marsh', 'wood', 'pine', 'stone', 'cables'].includes(r.foreground), 'Invalid foreground')
  if (r.actor === 'cast') castDesign({ prompt, design: r.design })
  check(['walk', 'mixed', 'run'].includes(r.pace), 'Invalid pace')
  for (const k of ['cold', 'wet', 'leaves', 'tail', 'parallax', 'snow'])
    check(typeof r[k] === 'boolean', 'Expected boolean ' + k)
  for (const k of ['beams', 'mist'])
    check(Number.isFinite(r[k]) && r[k] >= 0 && r[k] <= 1.5, 'Invalid ' + k)
  check(Number.isSafeInteger(r.seed) && r.seed > 0 && r.seed < 2147483647, 'Invalid seed')
  r.path ??= r.land === 'observatory' ? [229, 0.204] : [189, 0.25]
  check(
    Array.isArray(r.path) &&
      r.path.length === 2 &&
      r.path.every(Number.isFinite) &&
      r.path[0] >= 161 &&
      r.path[0] <= 260 &&
      r.path[1] >= 0.12 &&
      r.path[1] <= 0.34 &&
      r.path[0] + r.path[1] * 885 < 507,
    'Invalid path on 960 by 540 landscape',
  )
  r.zones ??=
    r.land === 'observatory'
      ? [
          {
            points: [
              501, 166, 574, 120, 586, 53, 644, 16, 810, 0, 878, 52, 927, 164, 897, 235, 734, 355, 552, 256,
            ],
            depth: 0.43,
          },
        ]
      : []
  check(
    Array.isArray(r.zones) &&
      r.zones.length <= 24 &&
      r.zones.every(
        (z) =>
          Array.isArray(z?.points) &&
          z.points.length >= 6 &&
          z.points.length <= 128 &&
          z.points.length % 2 === 0 &&
          z.points.every(Number.isFinite) &&
          Number.isFinite(z.depth) &&
          z.depth >= 0 &&
          z.depth <= 1,
      ),
    'Invalid depth zones',
  )
  if (r.lamps)
    check(
      Array.isArray(r.lamps) &&
        r.lamps.length <= 32 &&
        r.lamps.every(
          (a) =>
            Array.isArray(a) &&
            a.length === 3 &&
            a.every(Number.isFinite) &&
            a[0] >= 0 &&
            a[0] < 960 &&
            a[1] >= 0 &&
            a[1] < 540 &&
            a[2] >= 0 &&
            a[2] <= 2,
        ),
      'Invalid lamps',
    )
  return r
}

// Find pools of light in the painting. Each vote is back-projected along
// the sun vector to a canopy opening. Separate warm point sources from sky.
export function lightingPlan(recipe, pixels, stationLamps) {
  if (recipe.land === 'halt')
    return {
      lamps: recipe.lamps ?? stationLamps,
      gaps: [
        [51, 45, 1.08],
        [245, 47, 0.78],
        [464, 48, 1.12],
        [614, 49, 0.33],
      ],
    }
  const scores = new Float64Array(64),
    points = []
  for (let y = 2; y < 538; y += 2)
    for (let x = 2; x < 958; x += 2) {
      const k = 4 * (y * 960 + x),
        r = pixels[k],
        g = pixels[k + 1],
        b = pixels[k + 2]
      const u = Math.floor((x - y * 0.53 + 300) / 20)
      scores[u] += Math.max(0, (r + 2 * g + b) * 0.25 - 116) ** 2
      if (r > 221 && r - b > 72 && g > 122 && g - b > 28) points.push([x, y, r + g - b])
    }
  const lamps = []
  for (const [x, y] of points.sort((a, b) => b[2] - a[2])) {
    if (lamps.every(([u, v]) => Math.hypot(u - x, v - y) > 62))
      lamps.push([x, y, lamps.length ? 0.48 : 0.89])
    if (lamps.length === 7) break
  }
  const gaps = []
  for (const [i, power] of [...scores.entries()].sort((a, b) => b[1] - a[1])) {
    const u = i * 20 - 290
    if (power > 0 && u >= -50 && u <= 740 && gaps.every(([v]) => Math.abs(u - v) > 155))
      gaps.push([u, 42 + gaps.length * 6, 1.03 - gaps.length * 0.09])
    if (gaps.length === 4) break
  }
  if (gaps.length < 2) gaps.push([108, 62, 0.91], [432, 54, 0.96])
  return { lamps: recipe.lamps ?? lamps, gaps }
}
