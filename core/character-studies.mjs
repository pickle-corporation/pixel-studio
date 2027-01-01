import fs from 'node:fs'
import { check } from './io.mjs'
import { designCharacter, mammals, requestedTraits } from './models/brief.mjs'

const lessons = new Map(
  JSON.parse(fs.readFileSync(new URL('../library/assets/courses.json', import.meta.url))).map((course) => [
    course.code,
    course,
  ]),
)
const roles = [
  [/sorc|witch|wizard|mage\b/, 'witch'],
  [/rodeu|ranger|scout|eclaireu|archer/, 'forest scout'],
  [/pirate/, 'pirate'],
  [/armor|armure|knight|chevalier|guard/, 'armored guard'],
  [/pilot|aviat/, 'aviator'],
  [/danse|dance/, 'dancer'],
]

// Search terms come only from the public vocabulary. No prompt, user names,
// project paths or user art are transmitted by the renderer.
export const salamander = (prompt) => /\b(?:salamandr(?:e|es)|salamanders?|newts?|tritons?)\b/i.test(prompt)
export const fireSkin = (prompt) =>
  /\b(?:fire|feu|flammes?|flaming|braise)\b/i.test(prompt.replace(/\b(?:sans|without|no)\b[^,.;]*/gi, ''))
function lesson([code, index, focus]) {
  const { title, page, images } = lessons.get(code)
  return { code, title, focus, page, image: 'library/' + images[index][0] }
}
export function characterStudies(prompt, design) {
  if (salamander(prompt)) {
    const picks = [
      ['M53', 0, 'low silhouette'],
      ['M02', 0, 'diagonal contacts'],
      ['M34', 0, 'toe tuck and landing'],
    ]
    if (fireSkin(prompt)) picks.push(['M19', 0, 'flame lag'])
    return {
      queries: [
        'salamander side view splayed limbs tail anatomy',
        'salamander walking diagonal gait slow motion',
      ],
      library: picks.map(lesson),
    }
  }
  let spec
  try {
    spec = designCharacter(prompt, design)
  } catch (error) {
    if (!error.message.startsWith('Original anatomy needs')) throw error
    // A custom rig still needs visual research before it is drawn.
    spec = { head: 'custom', form: 'custom', wings: 'none' }
  }
  const normalized = prompt.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  const role = roles.find(([re]) => re.test(normalized))?.[1]
  const animal = mammals.includes(spec.head)
  const kind = spec.head === 'panda' ? 'red panda' : spec.head === 'custom' ? 'original character' : spec.head
  const subject = [kind, role].filter(Boolean).join(' ')
  const wind = spec.scarf || spec.outfit === 'coat' || (spec.head === 'human' && spec.hairStyle !== 'short')
  const picks = [['M53', 0, 'silhouette']]
  if (spec.form === 'biped') {
    picks.push(['M74', 0, 'planted feet'], ['M66', 0, 'turns and stride'])
    if (spec.head === 'human') picks.push(['S29', 3, 'hair and eyes'], ['S50', 7, 'clothed stride'])
    if (animal) picks.push(['M44', 0, 'gaze'], ['S55', 4, 'directional proportions'])
  } else picks.push(['M07', 0, 'weight and rhythm'])
  if (spec.wings !== 'none') picks.push(['M78', 0, 'wing rotation'])
  if (wind) picks.push(['S33', 2, 'fabric and hair lag'])
  if (spec.outfit === 'armor' || spec.head === 'robot' || spec.goggles)
    picks.push(['M37', 0, 'metal highlights'])
  const movement =
    spec.wings !== 'none'
      ? 'wing beat flight'
      : spec.form === 'wheel'
        ? 'wheel suspension'
        : spec.form === 'hover'
          ? 'floating idle'
          : 'walk run contact poses'
  return {
    queries: [
      subject + ' pixel art character turnaround silhouette front side back',
      subject + ' ' + movement + ' animation reference',
      ...(animal ? [kind + ' ear position eye line paw anatomy side view'] : []),
      ...(wind
        ? [
            (spec.hairStyle === 'ponytail' ? 'ponytail' : 'hair') +
              ' and fabric follow through animation poses',
          ]
        : []),
    ],
    library: picks.map(lesson),
  }
}

// The agent translates each visual observation into a small design delta.
// Keep citations separate from the reproducible cast and the exported game.
export function resolveStudies(input, prompt = '') {
  if (!Object.hasOwn(input ?? {}, 'studies')) return { design: input }
  const { studies, ...explicit } = input
  check(
    Array.isArray(studies) && studies.length > 0 && studies.length <= 12,
    'Expected one to twelve character studies',
  )
  const design = {}
  for (const entry of studies) {
    const { source, observation, apply } = entry ?? {}
    const url = typeof source === 'string' && URL.canParse(source) ? new URL(source) : null
    check(
      lessons.has(source) || (url && url.protocol === 'https:' && !url.username && !url.password),
      'Expected a lesson or HTTPS reference',
    )
    check(
      typeof observation === 'string' && observation.trim() && observation.length <= 600,
      'Missing visual observation',
    )
    check(
      apply && typeof apply === 'object' && !Array.isArray(apply) && Object.keys(apply).length,
      'Missing study changes',
    )
    for (const [key, value] of Object.entries(apply)) {
      if (key === 'motions' || key === 'parts') {
        check(Array.isArray(value) && value.length, 'Empty reference artwork or motion')
        design[key] = [...(design[key] ?? []), ...value]
      } else {
        check(['hairStyle', 'drape', 'build', 'mood'].includes(key), 'Unsupported study change')
        check(!Object.hasOwn(design, key) || design[key] === value, 'Conflicting study changes for ' + key)
        design[key] = value
      }
    }
  }
  const requested = requestedTraits(prompt)
  for (const key of Object.keys(design)) if (Object.hasOwn(requested, key)) design[key] = requested[key]
  return { design: { ...design, ...explicit }, studies }
}
