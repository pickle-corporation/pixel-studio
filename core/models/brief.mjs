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
  copper: '#ca7041',
  navy: '#354175',
}
const names = [
  ['navy', /bleu nuit|midnight blue|navy/],
  ['teal', /turquoise|sarcelle|cyan|teal/],
  ['mint', /vert menthe|menthe|mint/],
  ['purple', /violet|purple|mauve|lilas|lavend/],
  ['red', /rouge|\bred\b|cramoisi|scarlet/],
  ['blue', /bleu|blue/],
  ['green', /vert(?! menthe)|green|emerald/],
  ['orange', /roux|rousse|orang/],
  ['pink', /rose|pink/],
  ['gold', /dore|gold/],
  ['yellow', /jaune|yellow/],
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
const keys = [
  'form',
  'head',
  'coat',
  'fur',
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
  head: ['fox', 'cat', 'rabbit', 'human', 'owl', 'mask', 'robot', 'custom'],
  ears: ['point', 'long', 'round', 'none'],
  tail: ['brush', 'striped', 'thin', 'none'],
  wings: ['moth', 'feather', 'none'],
  crest: ['horns', 'sprout', 'antenna', 'none'],
  hat: ['wizard', 'hood', 'cap', 'none'],
  build: ['small', 'tall', 'round'],
  mood: ['bold', 'shy', 'curious'],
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
  const s = prompt.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  const has = (re) => re.test(s)
  const head =
    design.head ??
    (/renard|fennec|\bfox|vulpin/.test(s)
      ? 'fox'
      : has(/lapin|lievre|bunny|rabbit|\bhare\b/)
        ? 'rabbit'
        : has(/\bchat|\bcat\b|kitten|felin|lynx|tigre|tiger/)
          ? 'cat'
          : has(/hibou|chouette|owl/)
            ? 'owl'
            : has(/robot|automate|android|droide|coursier|mecha|\bbot\b/)
              ? 'robot'
              : has(
                    /esprit|fantome|spectre|moth|papillon|spirit|ghost|golem|wisp|masque|forest sprite/,
                  )
                ? 'mask'
                : has(
                      /humain|human|sorc|mag(e|i)|elf|witch|wizard|explor|pirate|enfant|garcon|fille|boy|girl|pilote|alchim|ninja|danseu|aventuri|voyageu|archer|bard|guerr|knight|chevalier/,
                    )
                  ? 'human'
                  : null)
  check(
    head,
    'Original anatomy needs a Codex design. Follow skills/pixel-character/SKILL.md and pass a design JSON.',
  )
  const wings =
    design.wings ??
    (has(/sans ailes|wingless|no wings/)
      ? 'none'
      : has(/moth|papillon|libellule/)
        ? 'moth'
        : has(/ailes|\bwings|winged/)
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
  const scarf = has(/sans (?:une? )?echarpe|no scarf|without (?:a )?scarf/)
    ? false
    : has(/scarf|echarpe|foulard/) || form === 'wheel'
  const scarfWords = /(?:echarpe|foulard)\s+(?:[a-z#0-9]+)(?: nuit)?|(?:[a-z#0-9]+ )?scarf/
  const animal = ['fox', 'cat', 'rabbit'].includes(head)
  const subject = s.replace(scarfWords, '').replace(/(?:yeux|eyes?) [a-z]+|[a-z]+ eyes?/g, '')
  const fur =
    head === 'fox'
      ? '#dc642a'
      : head === 'cat'
        ? '#626082'
        : head === 'rabbit'
          ? '#dec7b2'
          : head === 'human'
            ? '#ba6e4c'
            : head === 'owl'
              ? '#9d6243'
              : '#ede7bd'
  const spec = {
    form,
    head,
    coat: pigment(
      animal
        ? (subject.match(
            /(?:veste|robe|coat|tunique|manteau|jacket|casquette|capuche) [a-z]+(?: nuit)?|[a-z]+ (?:coat|jacket|cap|hood)/,
          )?.[0] ?? '')
        : head === 'mask'
          ? subject.replace(/(?:masque|mask) [a-z]+|(?:ivoire|ivory) mask|dores?/g, '')
          : subject,
      head === 'robot' ? colors.mint : head === 'mask' ? colors.navy : '#247789',
    ),
    fur: animal ? pigment(subject.split(/veste|tunique|manteau|jacket|coat|robe/)[0], fur) : fur,
    accent: pigment(
      s.match(scarfWords)?.[0] ?? '',
      has(/or\b|gold/) && !scarf ? colors.gold : head === 'robot' ? '#e31929' : '#d63445',
    ),
    eyes: pigment(s.match(/yeux [a-z]+|[a-z]+ eyes/)?.[0] ?? '', '#ffce59'),
    scarf,
    goggles: has(/lunettes|goggles|aviat/) && !has(/sans lunettes|no goggles/),
    ears:
      head === 'rabbit'
        ? 'long'
        : head === 'cat' || head === 'fox'
          ? 'point'
          : head === 'human'
            ? 'round'
            : 'none',
    tail: has(/sans queue|tailless/)
      ? 'none'
      : has(/rayee|striped|annelee/)
        ? 'striped'
        : head === 'fox'
          ? 'brush'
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
    hat: has(/sorc|wizard|witch|chapeau pointu/)
      ? 'wizard'
      : has(/hood|capuche/)
        ? 'hood'
        : has(/casquette|beret|\bcap\b/)
          ? 'cap'
          : 'none',
    build: has(/grand et|elance|tall|longiligne/)
      ? 'tall'
      : has(/rond|round|trapu/)
        ? 'round'
        : 'small',
    mood: has(/timide|shy|peureu/) ? 'shy' : has(/brave|bold|fier|audac/) ? 'bold' : 'curious',
    replace: [],
    parts: [],
    motions: [],
    ...design,
  }
  for (const [k, list] of Object.entries(enums))
    check(list.includes(spec[k]), 'Invalid character ' + k)
  for (const k of ['coat', 'fur', 'accent', 'eyes'])
    check(
      typeof spec[k] === 'string' && /^#[a-f0-9]{6}$/i.test(spec[k]),
      'Invalid character color ' + k,
    )
  for (const k of ['scarf', 'goggles']) check(typeof spec[k] === 'boolean', 'Expected boolean ' + k)
  check(
    Array.isArray(spec.replace) && spec.replace.every((k) => anchors.includes(k)),
    'Invalid replacement',
  )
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
          ['at', 'views', 'shape', 'fill', 'stroke', 'swing', 'delay', 'actions', 'blink'].includes(
            k,
          ),
        ),
      'Unknown part property',
    )
    if (part.actions)
      check(
        Array.isArray(part.actions) && part.actions.every((a) => ids.has(a)),
        'Invalid part action',
      )
    if (part.blink !== undefined) check(typeof part.blink === 'boolean', 'Invalid blink')
    const { at, views, shape, fill, stroke, swing = 0, delay = 0 } = part
    check(
      anchors.includes(at) &&
        (!views ||
          (Array.isArray(views) &&
            views.every((v) => ['front', 'side', 'rear', 'diagonal'].includes(v)))),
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
    check(
      Number.isFinite(swing) && Math.abs(swing) <= 1.6 && Number.isFinite(delay),
      'Invalid joint motion',
    )
  }
  return spec
}
