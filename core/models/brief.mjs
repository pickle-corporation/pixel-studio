import { check } from '../io.mjs'
const colors = {
  red: '#e3393e',
  orange: '#ea7431',
  gold: '#f7b332',
  yellow: '#ffd14b',
  green: '#509e56',
  mint: '#55b4a1',
  blue: '#3977cb',
  teal: '#149d9c',
  purple: '#9860c9',
  pink: '#f77191',
  white: '#eee5cd',
  black: '#39334d',
  brown: '#91523b',
  silver: '#93a9bd',
  grey: '#85869a',
  amber: '#ffac33',
  copper: '#ca7041',
  navy: '#354175',
}
const names = [
  ['grey', /gris|gr[ea]y/],
  ['amber', /ambre|amber/],
  ['navy', /bleu nuit|midnight blue|navy/],
  ['teal', /turquoise|sarcelle|cyan|teal/],
  ['mint', /vert menthe|menthe|mint/],
  ['purple', /violet|purple|mauve|lilas|lavend/],
  ['red', /rouge|\bred\b|cramoisi|scarlet/],
  ['blue', /bleu|blue/],
  ['green', /vert(?! menthe)|green|emerald|emeraude/],
  ['orange', /roux|rousse|redhead|ginger|orang/],
  ['pink', /rose|pink/],
  ['gold', /dore|gold/],
  ['yellow', /jaune|yellow|blond/],
  ['brown', /brun|marron|brown/],
  ['white', /blanc|white|ivory|ivoire/],
  ['black', /noir|black/],
  ['silver', /argent|silver/],
  ['copper', /cuivr|copper|bronze/],
]
function pigment(s, fallback) {
  const hex = s.match(/#[0-9a-f]{6}/)?.[0]
  if (hex) return hex
  const hit = names
    .map(([key, re]) => [key, s.search(re)])
    .filter(([, i]) => i >= 0)
    .sort((a, b) => a[1] - b[1])[0]
  return hit ? colors[hit[0]] : fallback
}
export function mix(a, b, u) {
  let s = '#'
  for (let i = 1; i < 7; i += 2)
    s += Math.round((1 - u) * parseInt(a.slice(i, i + 2), 16) + u * parseInt(b.slice(i, i + 2), 16))
      .toString(16)
      .padStart(2, '0')
  return s
}
export const mammals = ['fox', 'wolf', 'raccoon', 'panda', 'cat', 'rabbit']
// Prefer concrete species over professions, equipment and costume words.
const subjects = [
  ['panda', /panda roux|red panda|petit panda/],
  ['raccoon', /raton[ -]laveur|raccoon/],
  ['wolf', /\bloup|\blouve|\bwolf|\bwolves/],
  ['fox', /renard|fennec|\bfox|vulpin/],
  ['rabbit', /lapin|lievre|bunny|rabbit|\bhare\b/],
  ['cat', /\bchat(?:te|on|ons|s|tes)?\b|\bcat\b|kitten|felin|lynx|tigre|tiger/],
  ['owl', /hibou|chouette|owl/],
  ['robot', /robot|automate|android|droide|coursier|mecha|\bbot\b/],
  ['mask', /esprit|fantome|spectre|moth|papillon|spirit|ghost|golem|wisp|masque|forest sprite/],
  [
    'human',
    /humain|human|eclaireu|rodeu|forestier|sentinelle|randonneu|herboriste|alchemist|herbalist|sorc|\bmag(e|i)|elf|witch|wizard|\bexplor(?:er|ateur|atrice)s?\b|pirate|enfant|garcon|fille|boy|girl|woman|femme|homme|scout|ranger|guard|warrior|traveler|swordsman|adventurer|pilot|alchim|ninja|danseu|aventuri|voyageu|archer|bard|guerr|knight|chevalier/,
  ],
]
const pelts = {
  panda: '#ea7431',
  wolf: '#777f9b',
  raccoon: '#918579',
  fox: '#dc642a',
  cat: '#626082',
  rabbit: '#dec7b2',
  owl: '#9d6243',
}
const keys = [
  'form',
  'head',
  'outfit',
  'coat',
  'fur',
  'hair',
  'hairStyle',
  'drape',
  'accent',
  'eyes',
  'scarf',
  'goggles',
  'ears',
  'tail',
  'wings',
  'crest',
  'hat',
  'parts',
  'replace',
  'build',
  'mood',
  'motions',
]
export const anchors = [
  'back',
  'tail',
  'wing',
  'leg',
  'body',
  'arm',
  'hand',
  'collar',
  'head',
  'ear',
  'face',
  'crown',
]
const enums = {
  form: ['biped', 'hover', 'wheel'],
  drape: ['heavy', 'regular', 'light'],
  hairStyle: ['short', 'flowing', 'ponytail'],
  outfit: ['jacket', 'tunic', 'coat', 'armor'],
  head: [...mammals, 'human', 'owl', 'mask', 'robot', 'custom'],
  ears: ['point', 'long', 'round', 'none'],
  tail: ['brush', 'striped', 'thin', 'bob', 'none'],
  wings: ['moth', 'feather', 'none'],
  crest: ['horns', 'sprout', 'antenna', 'none'],
  hat: ['wizard', 'hood', 'cap', 'none'],
  build: ['small', 'tall', 'round'],
  mood: ['bold', 'shy', 'curious'],
}
// Only characteristics spelled out by the author outrank visual studies.
// Unspecified traits remain open to art direction.
export function requestedTraits(prompt) {
  const s = prompt.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ')
  const has = (re) => re.test(s)

  const traits = {}
  if (has(/queue[- ]de[- ]cheval|ponytail|pony tail/)) traits.hairStyle = 'ponytail'
  else if (
    has(/cheveux (?:[a-z]+ )?courts|short[- ](?:[a-z]+[- ])?hair|coupe courte|au carre|pixie cut|bob cut/)
  )
    traits.hairStyle = 'short'
  else if (has(/long[- ](?:[a-z]+[- ])?hair|cheveux (?:[a-z]+ )?longs|boucles|curls|flowing hair/))
    traits.hairStyle = 'flowing'
  if (has(/lourd|heavy|rigid|epais/)) traits.drape = 'heavy'
  else if (has(/leger|lightweight|silk|soie/)) traits.drape = 'light'
  if (has(/grand et|elance|tall|longiligne/)) traits.build = 'tall'
  else if (/rond|round|trapu|stocky/.test(s.replace(/oreilles rondes|round ears/g, '')))
    traits.build = 'round'
  if (has(/timide|shy|peureu/)) traits.mood = 'shy'
  else if (has(/brave|bold|fier|audac/)) traits.mood = 'bold'
  return traits
}
export function designCharacter(prompt, design = {}) {
  check(
    typeof prompt === 'string' && prompt.trim() && prompt.length <= 4000,
    'A character prompt is required',
  )
  check(
    design &&
      typeof design === 'object' &&
      !Array.isArray(design) &&
      Object.keys(design).every((k) => keys.includes(k)),
    'Unknown character design property',
  )
  const s = prompt.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ')
  const has = (re) => re.test(s)
  const head = design.head ?? subjects.find(([, pattern]) => has(pattern))?.[0]
  check(
    head,
    'Original anatomy needs a Codex design. Follow skills/pixel-character/SKILL.md and pass a design JSON.',
  )
  const wings =
    design.wings ??
    (has(/sans ailes|wingless|no wings|without wings/)
      ? 'none'
      : has(/moth|papillon|libellule/)
        ? 'moth'
        : has(/\bailes\b|\bwings|winged/)
          ? 'feather'
          : 'none')
  const form =
    design.form ??
    (has(/bipede|biped|deux jambes|two legs/)
      ? 'biped'
      : has(/flott|levit|hover|volant|flying/) || wings !== 'none' || head === 'mask'
        ? 'hover'
        : head === 'robot'
          ? 'wheel'
          : 'biped')
  const scarf = has(
    /(?:sans|ni) (?:une? )?(?:echarpe|foulard)|(?:no|without) (?:a )?scarf|no accessories|sans accessoires?/,
  )
    ? false
    : has(/scarf|echarpe|foulard/) || form === 'wheel'
  const animal = mammals.includes(head)
  // Remove assigned colours before choosing fur. Both 'red coat' and
  // 'manteau rouge' must leave the coat pigment out of the body's palette.
  const scarfWords =
    /(?:echarpe|foulard)\b(?: (?:bleu nuit|vert menthe|[a-z#0-9]+))?|(?:(?:midnight blue|[a-z#0-9]+) )?scarf\b/
  const eyeWords = /(?:yeux|iris) (?:bleu nuit|vert menthe|[a-z#0-9]+)|[a-z#0-9]+[- ]eyes?\b/
  const coatWords =
    /(?:veste|robe|tunique|manteau|blouson|armure|cape|casquette|capuche)(?: (?:bleu nuit|vert menthe|[a-z#0-9]+))?|(?:(?:midnight blue|[a-z#0-9]+) )?(?:coat|jacket|tunic|cloak|armou?r|hood|cap)\b/
  const hairWords =
    /(?:cheveux|chevelure) (?:(?:longs?|courts?|boucles?|ondules?|frises?) )?[a-z#0-9]+|[a-z#0-9]+[- ]hair(?:ed)?\b|redhead/
  const wizard = has(/sorc|wizard|witch|chapeau pointu|pointed hat/)
  const subject = s.replace(eyeWords, '').replace(scarfWords, '').replace(hairWords, '')
  const kit = subject.match(coatWords)?.[0] ?? ''
  const coatless = subject
    .replace(coatWords, '')
    .replace(/(?:lunettes|queue|oreilles) [a-z]+|[a-z]+ (?:goggles|tail|ears)\b/g, '')
  const pilot = has(/aviat|pilot/)
  const outfit = has(
    /astronaute|cosmonaute|space pilot|spacesuit|pilote spatial|armure|armou?r\b|chevalier|knight|paladin/,
  )
    ? 'armor'
    : has(/manteau|cape\b|coat\b|cloak|\bmage\b|sorc|wizard|witch/)
      ? 'coat'
      : has(/tunique|tunic|archer|ranger|forestier|eclaireu|rodeu|scout/)
        ? 'tunic'
        : 'jacket'
  const skin = has(/peau noire|dark skin|dark-skinned/)
    ? '#985737'
    : has(/peau claire|fair skin/)
      ? '#ffc090'
      : '#e89764'
  const fur = head === 'human' ? skin : (pelts[head] ?? '#ede7bd')
  const spec = {
    form,
    head,
    outfit,
    coat: pigment(
      animal || (head === 'human' && kit)
        ? kit
        : head === 'mask'
          ? subject.replace(/(?:masque|mask) [a-z]+|(?:ivoire|ivory) mask|dores?/g, '')
          : subject,
      head === 'robot'
        ? colors.mint
        : head === 'mask' || (animal && pilot)
          ? colors.navy
          : outfit === 'armor'
            ? '#566585'
            : outfit === 'tunic'
              ? '#307663'
              : '#247789',
    ),
    hair: pigment(
      s.match(hairWords)?.[0] ??
        (head === 'human' ? coatless.match(/rousse|roux|brune?|blonde?/)?.[0] : '') ??
        '',
      '#693945',
    ),
    drape: 'regular',
    hairStyle: wizard ? 'flowing' : 'short',
    fur: animal ? pigment(coatless.replace(/red (fox|panda)/, 'orange $1'), fur) : fur,
    accent: pigment(
      s.match(scarfWords)?.[0] ?? '',
      animal && pilot
        ? colors.teal
        : has(/\bor\b|gold/) && !scarf
          ? colors.gold
          : head === 'robot'
            ? '#e31929'
            : '#d63445',
    ),
    eyes: pigment(s.match(eyeWords)?.[0] ?? '', animal && pilot ? colors.teal : '#ffce59'),
    scarf,
    goggles:
      (has(/lunettes|goggles|aviat/) || (animal && pilot)) &&
      !has(/(?:sans|ni) (?:les |des )?lunettes|(?:no|without) goggles|sans accessoire|no accessories/),
    ears: has(/sans oreilles|no ears|earless/)
      ? 'none'
      : head === 'raccoon' || head === 'panda' || has(/oreilles rondes|round ears/)
        ? 'round'
        : head === 'rabbit'
          ? 'long'
          : head === 'cat' || head === 'fox' || head === 'wolf'
            ? 'point'
            : head === 'human'
              ? 'round'
              : 'none',
    tail: has(/(?:sans|ni) queue|tailless|(?:no|without) (?:a )?tail/)
      ? 'none'
      : head === 'raccoon' || head === 'panda' || has(/rayee|striped|annelee|ringed/)
        ? 'striped'
        : head === 'fox' || head === 'wolf' || has(/queue touffue|bushy tail/)
          ? 'brush'
          : head === 'rabbit'
            ? 'bob'
            : head === 'cat'
              ? 'thin'
              : 'none',
    wings,
    crest: has(/antenn/)
      ? 'antenna'
      : has(/cornes|bois de|antler|horns/)
        ? 'horns'
        : has(/pousse|feuille|sprout|leaf/)
          ? 'sprout'
          : 'none',
    hat: has(/sans (?:aucun |un )?chapeau|tete nue|bareheaded|(?:no|without) (?:a )?hat/)
      ? 'none'
      : has(/capuche|hood/) && !has(/sans capuche|no hood|without (?:a )?hood/)
        ? 'hood'
        : wizard
          ? 'wizard'
          : has(/casquette|beret|\bcap\b/) && !has(/sans casquette|no cap|without (?:a )?cap/)
            ? 'cap'
            : 'none',
    build: 'small',
    mood: 'curious',
    ...requestedTraits(prompt),
    replace: [],
    parts: [],
    motions: [],
    ...design,
  }
  for (const [k, list] of Object.entries(enums)) check(list.includes(spec[k]), 'Invalid character ' + k)
  for (const k of ['coat', 'fur', 'hair', 'accent', 'eyes'])
    check(typeof spec[k] === 'string' && /^#[a-f0-9]{6}$/i.test(spec[k]), 'Invalid character color ' + k)
  for (const k of ['scarf', 'goggles']) check(typeof spec[k] === 'boolean', 'Expected boolean ' + k)
  check(Array.isArray(spec.replace) && spec.replace.every((k) => anchors.includes(k)), 'Invalid replacement')
  check(Array.isArray(spec.motions) && spec.motions.length <= 4, 'At most four extra motions')
  const ids = new Set(['idle', 'walk', 'run', 'jump', 'wave', 'bow'])
  for (const m of spec.motions) {
    check(
      m &&
        typeof m.id === 'string' &&
        /^[a-z][a-z0-9-]{0,30}$/.test(m.id) &&
        !ids.has(m.id) &&
        m.id !== 'constructor',
      'Invalid or duplicate motion',
    )
    ids.add(m.id)
    check(
      typeof m.loop === 'boolean' && Number.isInteger(m.ms) && m.ms >= 25 && m.ms <= 300,
      'Expected a loop flag and frame duration',
    )
    check(m.tracks && Object.keys(m.tracks).length, 'Missing motion tracks')
    for (const [joint, keys] of Object.entries(m.tracks)) {
      check(
        ['root', 'head', 'left', 'right', 'torso', 'tail', 'wing', 'crown'].includes(joint),
        'Unknown animated joint',
      )
      check(
        Array.isArray(keys) &&
          keys.length >= 2 &&
          keys.length <= 24 &&
          keys.every(
            (v, i) =>
              Array.isArray(v) &&
              v.length === 4 &&
              v.every(Number.isFinite) &&
              v[0] >= 0 &&
              v[0] <= 1 &&
              (!i || v[0] > keys[i - 1][0]) &&
              Math.abs(v[1]) <= 70 &&
              Math.abs(v[2]) <= 70 &&
              Math.abs(v[3]) <= 3.15,
          ) &&
          keys[0][0] === 0 &&
          keys.at(-1)[0] === 1,
        'Invalid motion keys',
      )
      if (m.loop)
        check(
          keys[0].slice(1).every((v, i) => v === keys.at(-1)[i + 1]),
          'Loop poses must agree at the seam',
        )
    }
  }
  check(Array.isArray(spec.parts) && spec.parts.length <= 96, 'Invalid parts')
  check(
    spec.head !== 'custom' || spec.parts.some((p) => p?.at === 'head'),
    'Draw a custom head at the head joint',
  )
  for (const part of spec.parts) {
    check(
      part &&
        Object.keys(part).every((k) =>
          ['at', 'views', 'shape', 'fill', 'stroke', 'swing', 'delay', 'actions', 'blink'].includes(k),
        ),
      'Unknown part property',
    )
    if (part.actions)
      check(Array.isArray(part.actions) && part.actions.every((a) => ids.has(a)), 'Invalid part action')
    if (part.blink !== undefined) check(typeof part.blink === 'boolean', 'Invalid blink')
    const { at, views, shape, fill, stroke, swing = 0, delay = 0 } = part
    check(
      anchors.includes(at) &&
        (!views ||
          (Array.isArray(views) && views.every((v) => ['front', 'side', 'rear', 'diagonal'].includes(v)))),
      'Invalid joint or view',
    )
    check(
      Array.isArray(shape) &&
        shape.length >= 4 &&
        shape.length <= 96 &&
        shape.length % 2 === 0 &&
        shape.every((v) => Number.isFinite(v) && Math.abs(v) <= 128),
      'Invalid shape',
    )
    check(shape.length !== 4 || (shape[2] > 0 && shape[3] > 0), 'Invalid ellipse')
    for (const c of [fill, stroke ?? '#000000'])
      check(
        typeof c === 'string' &&
          (/^#[a-f0-9]{6}$/i.test(c) ||
            ['fur', 'coat', 'eyes', 'accent', 'ink', 'cream', 'gold'].includes(c)),
        'Invalid part color',
      )
    check(Number.isFinite(swing) && Math.abs(swing) <= 1.6 && Number.isFinite(delay), 'Invalid joint motion')
  }
  return spec
}

// Secondary motion changes independently of limb timing and foot contacts.
export const fabricResponse = (spec) => (spec.drape === 'heavy' ? 0.52 : spec.drape === 'light' ? 1.24 : 1)
