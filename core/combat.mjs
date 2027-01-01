import { check } from './io.mjs'

const limits = {
  count: [1, 12],
  hp: [1, 30],
  power: [1, 20],
  range: [22, 360],
  cooldown: [6, 180],
  enemyHp: [1, 50],
  damage: [1, 20],
  speed: [10, 160],
  sight: [50, 400],
  reach: [20, 300],
  windup: [8, 120],
  recovery: [10, 240],
}
const modes = {
  weapon: ['melee', 'ranged'],
  attack: ['melee', 'ranged'],
  behavior: ['hunter', 'sentry', 'patrol'],
}
const numbers = {
  un: 1,
  une: 1,
  one: 1,
  deux: 2,
  two: 2,
  trois: 3,
  three: 3,
  quatre: 4,
  four: 4,
  cinq: 5,
  five: 5,
  six: 6,
}
const quantity = '(\\d+|' + Object.keys(numbers).join('|') + ')'
const countPattern = new RegExp(
  '\\b(?:defeat|fight|kill|eliminate|affronte[rz]?|battre|vaincre|elimin(?:e|er)|combattre|combat|contre|against) (?:les |the )?' +
    quantity +
    '\\b|\\b' +
    quantity +
    ' (?:ennemis?|enemies|enemy|archers?|gardes?|guards?|monsters?|monstres?|drones?|sentinels?|sentinelles?|sentries|sentry|turrets?|tourelles?)\\b',
)
const intent =
  /\b(?:combat|combats|combattre|combattant|affronte[rz]?|battre|vaincre|elimin(?:e|er)|ennemis?|enemies|enemy|fight(?:s|ing)?|battle|kill|defeat|hostiles?|boss|duel|monstres?|monsters?|attaquent|attack(?:s|ing)?|attaque[rz]?|sentinelles?|sentries|sentry|turrets?|tourelles?)\b/
const distance =
  /\b(?:shoot\w*|projectiles?|tire\w*|fire[sd]? (?:a |the )?(?:bolts?|arrows?|shots?)|[a] distance|ranged|archere?s?|arrows?|fleches?|bow|arc)\b/

export function wantsCombat(text, normalized) {
  if (
    /\b(?:sans|pas de|aucun|aucune|no|without)(?: any| aucune?)? (?:combats?|ennemis?|enemies|enemy|fighting|battles?)\b/.test(
      normalized,
    )
  )
    return false
  const threat =
    /\b(?:guards?|gardes?|archers?)\b.*\b(?:chase|projectiles?|tirent|poursuivent|patrol|patrouill\w*)\b/.test(
      text,
    )
  return (
    (intent.test(text) ||
      threat ||
      text.split(/[.!?;]/).some((s) => encounterList(s).filter((n) => role.test(n)).length >= 2) ||
      (distance.test(text) && /\b(?:contre|against)\b/.test(text))) &&
    !/\b(?:peaceful|pacifi(?:que|st)|non[- ]violent|non[- ]combat)\b/.test(text)
  )
}
export function combatPlan(text, side, input = {}, prompt = text) {
  check(input && typeof input === 'object' && !Array.isArray(input), 'Expected combat settings')
  const count = text.match(countPattern)
  const amount = count?.[1] ?? count?.[2]
  const { groups = inferGroups(prompt), ...base } = input
  const combatText =
    groups && Array.isArray(groups)
      ? groups.reduce((s, g) => (typeof g?.name === 'string' ? s.replace(fold(g.name), ' enemy ') : s), text)
      : text
  const [hero, ...rest] = combatText.split(
    /\b(?:contre|against|affronte[rz]?|elimin(?:e|er)|defeat|fight|enemies|enemy|ennemis?|hostiles?|sentinelles?|sentries|sentry|turrets?|tourelles?|guards?|gardes?)\b/,
  )
  const actor = [hero]
  const opponent = rest
    .join(' ')
    .replace(
      /(?:(?:^|[.,;])\s*(?:(?:the )?player|hero(?:ine)?|(?:le |la )?joueu(?:r|se))|\bavec (?:son|sa|ses)|\bwith (?:my|your|her|his))\b[^.,;]*(?=[.,;]|$)/g,
      (clause) => {
        actor.push(clause)
        return ''
      },
    )
  const weapon = input.weapon ?? (distance.test(actor.join(' ')) ? 'ranged' : 'melee')
  const attack = input.attack ?? (distance.test(opponent) ? 'ranged' : 'melee')
  const cfg = {
    count: amount ? (numbers[amount] ?? Number(amount)) : /\b(?:boss|duel)\b/.test(text) ? 1 : 3,
    hp: 5,
    power: 1,
    weapon,
    range: weapon === 'ranged' ? 225 : side ? 52 : 68,
    cooldown: weapon === 'ranged' ? 17 : 20,
    behavior: /sentinell?e?|sentry|sentries|immobile|stationary|turret|tourelle/.test(text)
      ? 'sentry'
      : /patrouill|patrol/.test(text)
        ? 'patrol'
        : 'hunter',
    attack,
    enemyHp: /\bboss\b/.test(text) ? 9 : 3,
    damage: 1,
    speed: /fast|rapide/.test(opponent) ? 92 : 60,
    reach: attack === 'ranged' ? 155 : 36,
    sight: 205,
    windup: 30,
    recovery: 48,
    required: /\b(?:elimin\w*|vaincre|defeat|kill|battre|ouvrir la sortie|unlock the gate)\b/.test(text),
    ...base,
  }
  for (const [key, value] of Object.entries(cfg)) {
    if (Object.hasOwn(limits, key)) {
      const [min, max] = limits[key]
      check(Number.isInteger(value) && value >= min && value <= max, 'Invalid combat ' + key)
    } else if (Object.hasOwn(modes, key)) {
      check(modes[key].includes(value), 'Unknown combat ' + key)
    } else check(key === 'required' && typeof value === 'boolean', 'Invalid combat option ' + key)
  }
  check(cfg.sight >= cfg.reach, 'Enemy reach exceeds sight')
  if (groups !== undefined) {
    check(Array.isArray(groups) && groups.length > 0 && groups.length <= 12, 'Expected 1 to 12 enemy groups')
    cfg.groups = groups.map(normalizeGroup)
    check(
      new Set(cfg.groups.map((g) => fold(g.name.trim()))).size === cfg.groups.length,
      'Duplicate enemy group',
    )
    cfg.count = cfg.groups.reduce((n, g) => n + g.count, 0)
    check(cfg.count <= 12, 'Too many opponents')
  }
  return cfg
}

const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const amountWord = String.raw`(?:\d+|a|an|the|le|la|les|des|${Object.keys(numbers).join('|')})`
const leading = new RegExp('^(' + amountWord + ')\\b', 'i')
const role =
  /\b(?:hunters?|chasseurs?|archers?|guards?|gardes?|patrouilleurs?|sentinelles?|sentinels?|sentries|sentry|turrets?|tourelles?|ennemis?|enemies|enemy|monstres?|monsters?|drones?)\b/
const delimiter = new RegExp(
  '(?:,\\s*(?:(?:puis|then|and|et)\\s+)?|\\s+(?:and|et|puis|then|plus)\\s+)(?=(?:' +
    amountWord +
    '|boss|' +
    role.source +
    ')\\b)',
  'i',
)

const cue =
  /(?:^|\s)(?:contre|against|defeat|fight|kill|eliminate|affronte[rz]?|[ée]limine[rz]?|vaincre|battre|combat)\b[: ]*(?:(?:contre|against|avec|with) )?/i
function encounterList(sentence) {
  const event = fold(sentence).search(
    /\b(?:a (?:la mort|chaque (?:attaque|elimination|mort|impact))|quand (?:le boss|un ennemi) (?:meurt|attaque)|on (?:each |every )?(?:kill|enemy death|boss attack)|when (?:the boss|an enemy) (?:dies|attacks))\b/,
  )
  if (event >= 0) sentence = sentence.slice(0, event)
  const match = cue.exec(sentence) ?? /(?:enemies|ennemis)\s*:\s*/i.exec(sentence)
  const list = match
    ? sentence.slice(match.index + match[0].length)
    : sentence.replace(/^.*?\b(?:avec|with)\s+(?!(?:\d+|\w+)[- ]phases?\b)/i, '')
  const names = list
    .replace(/\s+(?:with (?:my|your|her|his)|avec (?:son|sa|ses))\b.*$/i, '')
    .trim()
    .split(delimiter)
    .map((s) => s.trim())
    .filter(Boolean)
  const boss = names.find((s) => /\bboss\b/i.test(s))
  if (!match && !names.some((s) => role.test(fold(s)) && (leading.test(s) || fold(s).search(role) === 0)))
    return boss ? [boss] : []
  return names.filter(
    (s) =>
      !/^(?:a|an|un|une) (?:dash|double jump|sprint|sword|shield|bow|ruée|double saut|épée|bouclier|arc)\b/i.test(
        s,
      ),
  )
}
function phaseSettings(description) {
  const phase = {}
  const threshold = description.match(/(\d+)\s*%/)
  if (threshold) phase.at = Number(threshold[1])
  const burst = description.match(/(\d+)\s+(?:shots?|projectiles?|tirs?|arrows?|fleches?)\b/)
  if (burst) phase.burst = Number(burst[1])
  else if (/\b(?:salve|volley|fan|barrage)\b/.test(description)) phase.burst = 3
  if (phase.burst !== undefined || distance.test(description) || /\btirs?\b/.test(description))
    phase.attack = 'ranged'
  else if (/melee|contact|corps a corps/.test(description)) phase.attack = 'melee'
  if (/sentry|sentinel|immobile|stationary/.test(description)) phase.behavior = 'sentry'
  else if (/chase|hunter|poursui/.test(description)) phase.behavior = 'hunter'
  else if (/patrol|patrouill/.test(description)) phase.behavior = 'patrol'
  return phase
}
export function encounterDescriptions(prompt) {
  const names = []
  const instructions = []
  for (let sentence of prompt.split(/[.!?;]/)) {
    const inline = /\b(?:phases?|phase boss)\s*[:,]\s*(.+)$/i.exec(sentence)
    if (inline && /\bboss\b/i.test(sentence)) {
      const tactics = fold(inline[1]).split(/,\s*|\s+(?:and|et|then|puis)\s+/)
      if (tactics.length > 1 && tactics.some((t) => Object.keys(phaseSettings(t)).length)) {
        const numbered = tactics.every((t, i) => t.trim().startsWith(i + 1 + ' '))
        tactics.forEach((t, i) => instructions.push([i + 1, numbered ? t.trim().slice(2) : t]))
        sentence = sentence.slice(0, -inline[1].length).trim().replace(/[:,]$/, '')
      }
    }
    const phase = /^\s*phase\s+(\d+)\s*[:–-]?\s*(.+)$/i.exec(sentence)
    if (phase) {
      instructions.push([Number(phase[1]), fold(phase[2])])
      continue
    }
    const last = names.at(-1)
    if (last && /\bboss\b/i.test(last) && /^\s*(?:the|le|la) boss\b/i.test(sentence)) {
      names[names.length - 1] += '.' + sentence
    } else names.push(...encounterList(sentence))
  }
  return { names, instructions }
}

function inferGroups(prompt) {
  const { names, instructions } = encounterDescriptions(prompt)
  if (names.length < 2 && !names.some((s) => /\bboss\b/i.test(s))) return
  const singleBoss = names.filter((s) => /\bboss\b/i.test(s)).length === 1
  return names.map((name) => {
    const term = fold(name)
    const word = term.match(leading)?.[1]
    const count = /^\w+[- ]phases?\b/.test(term)
      ? 1
      : (numbers[word] ?? (/^\d+$/.test(word) ? Number(word) : 1))
    const isBoss = /\bboss\b/.test(term)
    const group = { name, count, boss: isBoss }
    if (isBoss) {
      const size = term.match(
        /(\d+|one|two|three|four|five|six|une|deux|trois|quatre|cinq)[- ]phases?\b|\bphases?[: ]+(\d+)/,
      )
      const n = size?.[1] ?? size?.[2]
      const steps = singleBoss ? instructions : []
      const length = n ? (numbers[n] ?? Number(n)) : Math.max(2, ...steps.map(([index]) => index))
      check(length >= 1 && length <= 6, 'Expected 1 to 6 phases')
      group.phases = Array.from({ length }, () => ({}))
      for (const [index, description] of steps) {
        check(group.phases[index - 1], 'Unknown boss phase')
        group.phases[index - 1] = phaseSettings(description)
      }
    }
    return group
  })
}

const tuningKeys = ['attack', 'behavior', 'damage', 'speed', 'sight', 'reach', 'windup', 'recovery', 'burst']
function keys(value, allowed) {
  check(
    value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.keys(value).every((k) => allowed.includes(k)),
    'Invalid group or phase fields',
  )
}
function integer(n, min, max) {
  check(Number.isInteger(n) && n >= min && n <= max, 'Invalid group or phase number')
  return n
}
function normalizeGroup(group) {
  keys(group, ['name', 'count', 'boss', 'enemyHp', 'phases', ...tuningKeys])
  const {
    name,
    count = 1,
    boss = false,
    enemyHp = boss ? 9 : 3,
    phases = boss ? [{}, {}] : [{}],
    ...defaults
  } = group
  check(
    typeof name === 'string' && name.trim() && name.length <= 400 && typeof boss === 'boolean',
    'Invalid enemy description',
  )
  integer(count, 1, 12)
  integer(enemyHp, 1, 50)
  check(Array.isArray(phases) && phases.length >= 1 && phases.length <= 6, 'Expected 1 to 6 phases')
  const s = fold(name)
  const behavior = /sentinel|tourelle|turret|sentr|stationary|immobile/.test(s)
    ? 'sentry'
    : /patrol|patrouill/.test(s)
      ? 'patrol'
      : 'hunter'
  let boundary = enemyHp + 1
  const result = phases.map((p, i) => {
    keys(p, ['at', ...tuningKeys])
    const attack =
      p.attack ?? defaults.attack ?? (distance.test(s) || behavior === 'sentry' || i > 0 ? 'ranged' : 'melee')
    const phase = {
      at: Math.ceil((100 * (phases.length - i)) / phases.length),
      behavior,
      attack,
      damage: 1,
      speed: Math.min(160, (/fast|rapide/.test(s) ? 92 : 60) + i * 14),
      reach: attack === 'ranged' ? 155 : 36,
      sight: 205,
      windup: Math.max(12, 30 - 4 * i),
      recovery: Math.max(18, 48 - 7 * i),
      burst: attack === 'ranged' && i > 0 ? Math.min(5, 2 * i - 1) : 1,
      ...defaults,
      ...p,
    }
    integer(phase.at, 1, 100)
    const threshold = Math.floor((enemyHp * phase.at) / 100)
    check(
      (i !== 0 || phase.at === 100) && threshold > 0 && threshold < boundary,
      'Phase thresholds must map to distinct descending HP starting at 100%',
    )
    boundary = threshold
    for (const k of ['attack', 'behavior']) check(modes[k].includes(phase[k]), 'Invalid phase ' + k)
    for (const k of ['damage', 'speed', 'reach', 'sight', 'windup', 'recovery'])
      integer(phase[k], ...limits[k])
    integer(phase.burst, 1, phase.attack === 'ranged' ? 5 : 1)
    check(phase.sight >= phase.reach, 'Enemy reach exceeds sight')
    return phase
  })
  return { name, count, boss, enemyHp, phases: result }
}
