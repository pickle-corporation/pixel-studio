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
    (intent.test(text) || threat || (distance.test(text) && /\b(?:contre|against)\b/.test(text))) &&
    !/\b(?:peaceful|pacifi(?:que|st)|non[- ]violent|non[- ]combat)\b/.test(text)
  )
}
export function combatPlan(text, side, input = {}) {
  check(input && typeof input === 'object' && !Array.isArray(input), 'Expected combat settings')
  const count = text.match(countPattern)
  const amount = count?.[1] ?? count?.[2]
  const [hero, ...rest] = text.split(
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
    ...input,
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
  return cfg
}
