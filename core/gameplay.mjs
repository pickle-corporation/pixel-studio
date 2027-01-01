import { withoutEffectIds } from './effect-search.mjs'
import { combatPlan, wantsCombat } from './combat.mjs'
import { check } from './io.mjs'

const effects = { lift: [80, 460], boost: [200, 640], limit: [32, 440], scale: [1, 2] }
const record = (v) => v && typeof v === 'object' && !Array.isArray(v)
function bounded(n, min, max) {
  check(
    Number.isFinite(n) && n >= min && n <= max && Math.round(n * 1000) / 1000 === n,
    'Invalid gameplay value',
  )
  return n
}

function infer(text, side) {
  const rules = []
  const target =
    side &&
    text.match(
      /\b(?:collect(?:e|er|es|ing)?|ramass(?:e|er)|gather|recuper(?:e|er)|pick up) +(\d+|trois|deux|three|two)\b/,
    )
  const amounts = { two: 2, deux: 2, three: 3, trois: 3 }
  const collect = target ? (amounts[target[1]] ?? Number(target[1])) : 0
  if (side) {
    const triple = /\btriple[ -](?:saut|jump)/.test(text)
    if (
      triple ||
      /\b(?:double[ -](?:saut|jump)|saut aerien|air jump|deuxieme saut|saute deux fois)\b/.test(text)
    )
      rules.push({ trigger: 'jump', when: 'air', charges: triple ? 2 : 1, effects: { lift: 345 } })
    if (/\b(?:planer|vol plane|plane en l.air|parachute|glid(?:e|ing)|slow fall|chute lente)\b/.test(text))
      rules.push({ trigger: 'held', when: 'air', effects: { limit: 92 } })
  }
  if (/\b(?:dash(?:es|ing)?|ruee|esquive|dodge|airdash|roulade)\b/.test(text))
    rules.push({
      trigger: 'press',
      when: side && /air[ -]?dash|(?:dash|ruee) aerien/.test(text) ? 'air' : 'any',
      duration: 0.14,
      cooldown: 0.65,
      effects: { boost: 396 },
    })
  if (side && /\b(?:sprint|sprinter|sprinting)\b/.test(text))
    rules.push({ trigger: 'action', when: 'ground', effects: { scale: 1.45 } })
  return collect ? { rules, collect } : { rules }
}

export function positivePrompt(prompt) {
  return prompt.replace(/\b(?:sans|without|no|pas de)\b[^,.;]*?(?=\b(?:avec|mais|with|but)\b|[,.;]|$)/gi, '')
}

export function gameplay(prompt, side, custom) {
  const controller = side ? 'platformer' : 'eight-way'
  const normalized = prompt.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const positive = withoutEffectIds(positivePrompt(prompt))
  const text = positive.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const plan = custom === undefined ? { controller, ...infer(text, side) } : custom
  check(
    record(plan) &&
      plan.controller === controller &&
      Object.keys(plan).every((k) => ['controller', 'rules', 'collect', 'combat'].includes(k)) &&
      Array.isArray(plan.rules) &&
      plan.rules.length <= 8,
    'Invalid gameplay plan',
  )
  if (plan.collect !== undefined)
    check(
      side && Number.isInteger(plan.collect) && plan.collect > 0 && plan.collect <= 13,
      'Invalid collection target',
    )
  for (const rule of plan.rules) {
    check(
      record(rule) &&
        Object.keys(rule).every((k) =>
          ['trigger', 'when', 'charges', 'cooldown', 'duration', 'effects'].includes(k),
        ),
      'Unknown gameplay field',
    )
    const { trigger, when, effects: values, charges, duration, cooldown } = rule
    check(
      ['press', 'action', 'move', ...(side ? ['held', 'jump'] : [])].includes(trigger) &&
        ['any', 'ground', ...(side ? ['air'] : [])].includes(when),
      'Invalid gameplay trigger or condition',
    )
    const pulse = trigger === 'jump' || trigger === 'press'
    if (trigger === 'jump') check(when === 'air', 'Extra jump requires air')
    if (charges !== undefined)
      check(
        when === 'air' && pulse && Number.isInteger(bounded(charges, 1, 5)),
        'Charges require a discrete air action',
      )
    if (cooldown !== undefined) check(pulse && bounded(cooldown, 0.05, 10), 'Invalid cooldown')
    if (duration !== undefined) check(pulse && bounded(duration, 0.02, 3), 'Invalid duration')
    check(record(values) && Object.keys(values).length > 0, 'Missing gameplay effects')
    for (const [name, value] of Object.entries(values)) {
      check(
        Object.hasOwn(effects, name) && (side || ['boost', 'scale'].includes(name)),
        'Invalid gameplay effect',
      )
      bounded(value, ...effects[name])
      if (name === 'lift') check(pulse && when === 'air', 'Lift requires a discrete air action')
      else check(!pulse || duration !== undefined, 'Timed effect needs duration')
    }
    check(
      duration === undefined || Object.keys(values).some((k) => k !== 'lift'),
      'Instant lift cannot have duration',
    )
  }
  if (plan.combat !== undefined || (custom === undefined && wantsCombat(text, normalized)))
    return { ...plan, combat: combatPlan(text, side, plan.combat, positive) }
  return plan
}
