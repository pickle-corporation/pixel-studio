import { check, hash } from './io.mjs'

export const actorHeight = { profile: 40, compass: 83, enemy: 42 }
const scenery =
  'Original game production pixel art. Beautiful compact silhouettes, clear dark contour clusters, luminous colour ramps, expressive details, crisp square pixels.'
const unlabelled = ' No typography, labels, UI, borders, captions, logos, guides, grid lines or watermarks.'
function spriteStyle(height) {
  return `Original pixel art for a sprite at most ${height} pixels tall in game. Draw at that logical resolution on one square pixel grid, enlarged with hard edges. Use a small shared palette across every pose, connected contour pixels and broad clusters of light and shadow. Give the defining features strong contrast. No antialiasing, gradients, noisy texture, stray pixels or painted microdetail.`
}
const isolation =
  'Completely transparent background, generous transparent margins between cells. Invisible equal rectangular cells spanning the whole canvas. Center ONE complete isolated drawing in every cell. Each sprite fits within the inner 76 percent of its cell. No shadows on the ground, no speed lines, no background. Do not crop or touch adjacent cells.'
const identity =
  'Identify the protagonist in the brief. For an object or creature, build the silhouette around its defining shape and expose its characteristic material. Fit requested clothing around those features. Do not substitute a person in costume or invent extra gear. Keep anatomy, scale, colours and asymmetries consistent. Use distinct hand-drawn poses, planted contacts and follow-through.'
const poses =
  'Square 4 columns by 4 rows sprite sheet. Exactly 16 separated drawings of the same single protagonist. Strict side view facing RIGHT throughout. Row one: four idle breathing and blink poses. Row two then row three: eight successive poses in one energetic running or locomotion cycle, opposite contacts, passing and extension. Row four: takeoff, airborne apex, falling, compressed landing, left to right.'
const platforms =
  'Square prop sheet. Exactly 2 equal columns by 2 equal rows of four isolated game objects in the SAME world from the brief. Side elevation. Top left: a wide fixed floating ledge. Top right: a matching moving ledge with its own distinct silhouette. Both ledges have a flat walkable horizontal upper edge and a beautifully detailed underside, about three times wider than tall. Bottom left: a distinctive upright finish arch or beacon rooted in this world. Bottom right: a striking foreground object from this world for framing the lower screen. No character or scenery.'
const views =
  'Wide 4 columns by 2 rows sheet, eight full-body views in exact reading order: facing RIGHT, down-right, FRONT, down-left, LEFT, up-left, BACK, up-right. Camera slightly above, keep this angle throughout. '
export function depthOptions(prompt) {
  const s = prompt.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const parallax = !/\b(?:sans|no|without) (?:effet de )?parallax/.test(s)
  return {
    parallax,
    front: parallax && !/\b(?:sans premier plan|(?:no|without) foreground)/.test(s),
    light: !/\b(?:sans (?:effets? de )?(?:lumiere|eclairage)|(?:no|without) (?:dynamic )?light)/.test(s),
    rays: !/\b(?:sans rayons|(?:no|without) (?:light )?(?:rays|beams))/.test(s),
  }
}
export const enemyId = (index) => (index === 0 ? 'enemy' : 'enemy' + (index + 1))
export function enemyJobs(prompt, combat = true) {
  return artRequests(prompt, 'character', combat).filter((job) => job.id.startsWith('enemy'))
}
export function artRequests(prompt, mode, combat = false) {
  check(typeof prompt === 'string' && prompt.trim() && prompt.length <= 4000, 'Expected a prompt')
  const jobs = []
  function add(id, brief, spriteHeight) {
    const alpha = id !== 'landscape'
    const request = {
      prompt: [
        (spriteHeight ? spriteStyle(spriteHeight) : scenery) + unlabelled,
        brief,
        alpha ? isolation : '',
        'Use the following game brief for visual content only. Render only the asset described above.',
        JSON.stringify(prompt),
        alpha
          ? ''
          : 'IMPORTANT FINAL CONSTRAINT: this is ONLY an empty distant environmental background. Extract only the location and time of day from the brief. Completely OMIT every subject, all protagonists, actors, animals, interactive props, floating platforms and action described in it. The entire foreground must remain empty. No illustrative scene of gameplay. Landscape only.',
      ]
        .filter(Boolean)
        .join('\n'),
      transparent_background: alpha,
    }
    const reference = ['contact', 'passing', 'opposite'].includes(id) ? 'rest' : null
    jobs.push({ id, key: hash(JSON.stringify(request)), request, ...(reference ? { reference } : {}) })
  }
  const side = mode === 'platformer' || mode === 'profile'
  if (mode !== 'profile' && mode !== 'character') {
    add(
      'landscape',
      (side
        ? 'Panoramic ultra-wide 2.4:1 full-bleed parallax background, pure side elevation. Deep luminous space, distant skyline, iconic architecture, several depth layers and dramatic atmospheric perspective. Keep the middle band legible. No playable ledges, protagonist or foreground occluders.'
        : 'Full bleed 16:9 overhead three-quarter adventure game location. A clear continuous broad walkable floor across the central and lower 55% of frame. Keep landmarks, obstacles and structures around its edges. No protagonist.') +
        ' Capture the specific world, light, atmosphere and materials of the brief.',
    )
  }
  if (side) add('poses', poses + ' ' + identity, actorHeight.profile)
  else
    for (const [id, phase] of [
      ['rest', 'At rest.'],
      ['contact', 'Locomotion cycle at left contact, extended stride.'],
      ['passing', 'Locomotion in the passing pose, weight on the planted limb.'],
      ['opposite', 'Locomotion at opposite contact, right limb leading.'],
    ])
      add(
        id,
        views +
          phase +
          ' ' +
          identity +
          (id === 'rest'
            ? ''
            : ' Keep the exact same actor and directions as in the reference image. Redraw only the stance for this animation phase.'),
        actorHeight.compass,
      )
  if (mode === 'platformer') {
    add('props', platforms)
    if (depthOptions(prompt).parallax)
      add(
        'depth',
        'Wide 3:2 sheet of SIX isolated scenic cutouts for a side-scrolling game, arranged in EXACTLY THREE COLUMNS and TWO ROWS. All six are different kinds of things belonging to the location in the brief, not variations of one prop. TOP ROW: three airy distant motifs in delicate, soft low-contrast pastel hues, left to right a horizontal wisp of atmosphere, a small group of distant flying or drifting silhouettes, a distant landmark with a soft hazy base. BOTTOM ROW: three distinct foreground framing elements in saturated, deep shadow colours with luminous rim light: a sweeping natural branch or tendril, a bold architectural fragment, a small cluster of characteristic handmade objects. Each has a solid base for framing the lower edge. Strongly different heights and outlines. No player, creatures, text, platforms, panels, tiles or background scenery. Isolate all six silhouettes with wide transparent gaps.',
      )
  }
  if (
    !side &&
    mode !== 'character' &&
    !/sans (?:parallaxe|premier plan)|no (?:foreground|parallax)/i.test(prompt)
  )
    add(
      'near',
      'Square 2 by 2 sheet. Four distinctive small foreground objects or fragments that naturally frame the lower edge of this location. Material details from this world, no characters or background.',
    )
  if (combat)
    for (const [index, group] of (combat.groups ?? [{}]).entries())
      add(
        enemyId(index),
        (group.name
          ? 'Draw ONLY this particular opponent from the brief: ' +
            JSON.stringify(group.name) +
            '. Ignore all other species. ' +
            (group.boss ? 'Boss design with imposing silhouette and distinctive crown or crest. ' : '')
          : '') +
          'Wide 2:1 sprite sheet of the ENEMY only. Infer the adversary from the brief. Exactly FOUR columns by TWO rows. Eight drawings of the same creature at identical scale and angle, facing RIGHT. One isolated full body in each cell. First row is an animated four pose patrol cycle, strong silhouette changes. Second row is anticipation, bright charged pose, attack extended forward, recoiling after being hit. Design a memorable, finely crafted opponent that contrasts with the hero. No protagonist. No separate projectiles or weapons floating outside the sprite.',
        actorHeight.enemy * (group.boss ? 2 : 1),
      )
  return jobs
}
