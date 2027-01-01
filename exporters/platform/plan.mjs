import { check, hash } from '../../core/io.mjs'
import { characterStudies, salamander } from '../../core/character-studies.mjs'
import { designCharacter } from '../../core/models/brief.mjs'

const fold = (p) => p.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export const sideView = (p) =>
  typeof p === 'string' &&
  (/\b(?:platformer|platform game|plate-?former|jeu de plate[ -]?formes?)\b/.test(fold(p)) ||
    (/\b(?:side[ -]?scroll(?:ing|er)|vue de cote|side[ -]?view)\b/.test(fold(p)) &&
      /plate[ -]?forme|platform|saut|jump/.test(fold(p))))

export function platformPlan(prompt) {
  check(prompt.trim() && prompt.length <= 4000, 'Expected a platform prompt')
  const s = fold(prompt)
  const positive = s.replace(/\b(?:sans|without|no)\b[^,.;]*(?=[,.;]|$)/g, '')
  const snowy = /enneig|neige|glaci|snow|arctic|frozen|blizzard/.test(positive)
  const forge =
    /\b(?:forge|forges|foundry|fonderie)\b/.test(positive) && /volcan|lave\b|lava|magma/.test(positive)
  const conflict = /\b(?:sans|without|no)\b[^,.;]*(?:engrenag|gear|cog|chain|lave|lava)/.test(s)
  const land =
    forge && !conflict
      ? 'caldera'
      : snowy && /mountain|montagne|sommet|col\b|massif|alpine|peaks?\b/.test(positive)
        ? /nuit|night|aurore|aurora/.test(s)
          ? 'snow'
          : 'pass'
        : null
  let actor = null
  if (salamander(s)) actor = 'salamander'
  else {
    try {
      actor = designCharacter(prompt).head
    } catch (e) {
      if (!e.message.startsWith('Original anatomy needs')) throw e
    }
  }
  return {
    prompt,
    layout: 'platformer',
    land,
    actor,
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
    count: /\b(court|short|courte)\b/.test(positive) ? 7 : /\b(long|longue)\b/.test(positive) ? 15 : 11,
    studies: characterStudies(prompt),
    art: {
      land: land
        ? null
        : 'Full bleed 2.4:1 panorama in pixel art seen from the side. Leave the play plane empty, no protagonist, platforms, text or UI. ' +
          prompt,
      atlas: actor
        ? null
        : 'Side-facing actor, 80x56, feet at (50,46), 16 frames each of idle, run, rising, apex, falling, landing. ' +
          prompt,
    },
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
