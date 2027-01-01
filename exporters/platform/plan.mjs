import { effectPlan } from '../../core/scene-effects.mjs'
import { attackPlan } from '../../core/attack-art.mjs'
import { gameplay } from '../../core/gameplay.mjs'
import { check, hash } from '../../core/io.mjs'
import { artRequests, depthOptions } from '../../core/art-requests.mjs'
const fold = (p) => p.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export const sideView = (p) =>
  typeof p === 'string' &&
  (/\b(?:platformer|platform game|plate-?former|jeu de plate[ -]?formes?)\b/.test(fold(p)) ||
    (/\b(?:side[ -]?scroll(?:ing|er)|vue de cote|side[ -]?view)\b/.test(fold(p)) &&
      /plate[ -]?forme|platform|saut|jump/.test(fold(p))))

export function platformPlan(prompt, rules, effects) {
  check(prompt.trim() && prompt.length <= 4000, 'Expected a platform prompt')
  const s = fold(prompt)
  const positive = s.replace(/\b(?:sans|without|no)\b[^,.;]*(?=[,.;]|$)/g, '')
  const motion = gameplay(prompt, true, rules)
  const attackFX = attackPlan(prompt, motion.combat)
  const length = /\b(court|short|courte)\b/.test(positive) ? 7 : /\b(long|longue)\b/.test(positive) ? 15 : 11
  const snowy = /enneig|neige|glaci|snow|arctic|frozen|blizzard/.test(positive)
  return {
    prompt,
    layout: 'platformer',
    gameplay: motion,
    attackFX,
    effects: effectPlan(prompt, motion, attackFX, effects),
    land: null,
    actor: null,
    jobs: artRequests(prompt, 'platformer', motion.combat),
    seed: parseInt(hash(prompt).slice(0, 7), 16) || 1,
    snow: snowy,
    hot: /volcan|lava|lave\b|magma/.test(positive),
    gears: /engrenage|roues? dentees?|\b(?:cogs?|gears?|cogwheels?)\b/.test(positive),
    chains: /\b(?:chaines?|chains?)\b/.test(positive),
    falls: /(cascad|chute|flowing|fall|coulee).*(lava|lave|magma)|(lava|magma).*(fall|cascad)/.test(positive),
    mobile:
      /plate[ -]?formes? (?:mobile|mouvant|oscill)|moving platforms?|mobile platforms?|ascenseurs?|lifts?/.test(
        positive,
      ),
    count: [7, 11, 15].find(
      (n) => n >= length && n - 2 >= Math.max(motion.collect ?? 0, motion.combat?.count ?? 0),
    ),
    ...depthOptions(prompt),
  }
}

// Bound the largest gap including travel. A full jump at 192 px/s reaches
// 117 px on level ground. Limit climbs on either side of lifts.
export function course(plan) {
  let seed = plan.seed
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const checkpoint = Math.floor(plan.count / 2),
    platforms = []
  let x = 0,
    y = 224
  for (let i = 0; i < plan.count; i++) {
    const end = i === plan.count - 1
    const section = i <= checkpoint ? i : i - checkpoint
    const move = plan.mobile && i > 0 && !end && i !== checkpoint && section % 2 === 0
    const vertical = move && section % 4 === 0
    const dx = move && !vertical ? 18 + Math.floor(random() * 5) : 0
    const dy = vertical ? 16 + Math.floor(random() * 7) : 0
    const w =
      i === 0
        ? 208
        : end
          ? 230
          : i === checkpoint
            ? 154
            : move
              ? 88 + 4 * Math.floor(random() * 3)
              : 104 + 8 * Math.floor(random() * 4)
    if (i) {
      const prev = platforms.at(-1)
      x = prev.x + prev.w + 52 + Math.floor(random() * 13)
      const climb = prev.dy || dy ? 18 : 34
      const target = 145 + Math.floor(random() * 62)
      y = Math.min(y + 40, Math.max(y - climb, end ? 128 : target))
    }
    platforms.push({ x, y, w, dx, dy, hz: move ? 1.5 + random() : 0 })
  }
  const last = platforms.at(-1)
  return { platforms, checkpoint, goal: last.x + 160, span: last.x + last.w - 512 }
}
