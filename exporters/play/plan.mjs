import { effectPlan } from '../../core/scene-effects.mjs'
import { attackPlan } from '../../core/attack-art.mjs'
import { gameplay } from '../../core/gameplay.mjs'
import { sideView, platformPlan } from '../platform/plan.mjs'
import { artRequests } from '../../core/art-requests.mjs'
import { passagePlan, recipeFor } from '../../core/passage/plan.mjs'
import { canStand } from '../../core/ground.mjs'
import { check } from '../../core/io.mjs'
import { compass } from './actor.mjs'

const rooms =
  /\b(room|inside|interior|hall|boutique|taverne|serre|conservatory|salon|interieur|salle|atelier|bibliotheque|shop|library|tavern|chambre)\b/
const square =
  /\b(arena|arene|place|plaza|square|cour|jardin|garden|market|marche central|parc|village|ville|foret|forest|oasis|clearing|beach|plage)\b/
const layouts = {
  room: 'Open interior from above, walls along back and side edges. Plan rooms, doors, aisles and interactable objects around the requested activity.',
  plaza:
    'A large explorable area with open ground around and behind focal objects. Keep several approaches and exits.',
  passage: 'Traversable route along the specified structure. Keep both approaches visible.',
  free: 'Design the camera, playable regions, viewpoints and topology specifically for the requested action. Do not assume a linear path.',
}
function recipePlan(prompt) {
  if (sideView(prompt)) return platformPlan(prompt)
  const p = passagePlan(prompt)
  const s = prompt.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const greenhouse = /serre aux papillons|butterfly conservatory/.test(s)
  const layout = rooms.test(s)
    ? 'room'
    : square.test(s)
      ? 'plaza'
      : p.land || /\b(bridge|pont|chemin|passerelle|sentier|trail)\b/.test(s)
        ? 'passage'
        : 'free'
  // Built-in art must be requested specifically. Never substitute a landscape by genre.
  const land = greenhouse
    ? 'atrium'
    : /halte engloutie|sunken halt/.test(s)
      ? 'halt'
      : /observatoire suspendu|frozen observatory|aqueduc enneige/.test(s)
        ? 'observatory'
        : null
  const art = {
    ...p.art,
    land:
      'Original full bleed 16:9 pixel art game environment. No characters, text or UI. Detailed material clusters, strong silhouettes and coherent light. ' +
      layouts[layout] +
      ' Brief: ' +
      prompt,
    views:
      'Using the approved costume as reference, transparent 4 by 2 sheet. Four isolated heads above four matching armless torsos. Columns: straight front, right profile, back three-quarter facing upper right, straight back. No eyes visible from behind. No trailing cloth. Equal cells, empty gutters.',
  }
  return { ...p, art, land, layout }
}
export function playPlan(prompt) {
  if (sideView(prompt)) return platformPlan(prompt)
  const { layout, parallax, snow, mist, beams } = recipePlan(prompt)
  const motion = gameplay(prompt, false)
  const attackFX = attackPlan(prompt, motion.combat)
  const jobs = artRequests(prompt, layout, motion.combat)
  return {
    prompt,
    layout,
    actor: null,
    land: null,
    jobs,
    gameplay: motion,
    attackFX,
    effects: effectPlan(prompt, motion, attackFX),
    parallax,
    snow,
    mist,
    beams,
    art: { land: jobs[0].request.prompt, views: jobs[1].request.prompt },
  }
}
export function fieldEnemies(combat, field) {
  if (!combat) return {}
  const {
    spawn: [x, y],
    walls,
  } = field
  const enemies = []
  // Only place foes along paths the actor can actually traverse.
  for (let r = 112; r < 900 && enemies.length < combat.count; r += 84) {
    for (let i = 0; i < 32 && enemies.length < combat.count; i++) {
      const angle = (((i * 13) % 32) * Math.PI) / 16
      const dx = Math.cos(angle),
        dy = Math.sin(angle)
      const u = Math.round(x + r * dx),
        v = Math.round(y + r * dy)
      if (enemies.some((p) => Math.hypot(u - p.x, v - p.y) < 76)) continue
      let clear = true
      for (let d = r; d > 0; d -= 2) {
        const px = x + (d * (u - x)) / r,
          py = y + (d * (v - y)) / r
        if (!canStand(field, px, py) || walls.some((w) => blocked(w, [px, py]))) {
          clear = false
          break
        }
      }
      if (clear) enemies.push({ x: u, y: v })
    }
  }
  check(enemies.length === combat.count, 'Not enough reachable space for enemies')
  return { combat, enemies }
}
// Polygon exclusions allow walls, voids, islands and concave floor plans.
function blocked(wall, [x, y]) {
  let hit = false
  for (let i = 0, j = wall.length - 1; i < wall.length; j = i++) {
    const [a, b] = wall[i],
      [c, d] = wall[j]
    if (y < b !== y < d && x < ((c - a) * (y - b)) / (d - b) + a) hit = !hit
  }
  return hit
}
const tuple = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite)
export function resolvePlay(prompt, spec = {}, generated = false) {
  const plan = recipePlan(prompt)
  const {
    id = 'world',
    title = prompt,
    layout = plan.layout,
    landscape,
    views,
    costume,
    field,
    props = [],
    doors = [],
    near,
    ...options
  } = spec
  check(
    /^[a-z][a-z0-9-]{0,40}$/.test(id) && typeof title === 'string' && Object.hasOwn(layouts, layout),
    'Invalid playable scene',
  )
  if (landscape) options.land = 'custom'
  if (generated) options.actor = 'atlas'
  if (costume) options.actor = 'atlas'
  const atrium = (options.land ?? plan.land) === 'atrium'
  const land = atrium ? 'custom' : (options.land ?? plan.land)
  if (land === 'custom' && !atrium)
    check(field || (layout === 'passage' && options.path), 'Fit the field to the new painting')
  const recipe = recipeFor(
    prompt,
    {
      ...(atrium
        ? {
            mist: 0.24,
            beams: 0.76,
            wet: false,
            foreground: 'wood',
            lamps: [
              [480, 270, 0.65],
              [295, 56, 0.56],
              [664, 56, 0.52],
            ],
          }
        : {}),
      ...options,
      land,
    },
    plan,
  )
  if (atrium) recipe.land = 'atrium'
  check(recipe.land !== 'custom' || landscape, 'Supply landscape')
  check(generated || recipe.actor !== 'atlas' || (views && costume), 'Supply both costume and views')
  const [height, slope] = recipe.path
  const path = (x) => height + slope * x
  const preset = atrium
    ? {
        bounds: [
          [84, 169, 430],
          [210, 166, 496],
          [750, 166, 496],
          [876, 169, 430],
        ],
        rocks: [[480, 332, 81, 44]],
        spawn: [314, 248],
      }
    : layout === 'passage'
      ? { bounds: [60, 890].map((x) => [x, path(x) - 30, path(x) + 30]), spawn: [90, path(90)] }
      : {
          bounds: [
            [65, 160, 490],
            [895, 160, 490],
          ],
          spawn: [305, 355],
        }
  const { bounds, rocks = [], walls = [], spawn, facing = 'se' } = field ?? preset
  check(
    Array.isArray(bounds) &&
      bounds.length >= 2 &&
      bounds.every(
        (b, i) =>
          tuple(b, 3) &&
          b[0] >= 25 &&
          b[0] <= 935 &&
          (!i || b[0] > bounds[i - 1][0]) &&
          b[1] >= 95 &&
          b[2] <= 525 &&
          b[1] < b[2],
      ),
    'Invalid field boundaries',
  )
  check(Array.isArray(rocks) && rocks.every((r) => tuple(r, 4) && r[2] > 0 && r[3] > 0), 'Invalid solid')
  check(
    Array.isArray(walls) &&
      walls.every((w) => Array.isArray(w) && w.length >= 3 && w.length <= 256 && w.every((p) => tuple(p, 2))),
    'Invalid polygon',
  )
  const clear = (p) => tuple(p, 2) && canStand({ bounds, rocks }, ...p) && !walls.some((w) => blocked(w, p))
  check(clear(spawn) && compass.includes(facing), 'Invalid character spawn')
  const objects = atrium
    ? [
        {
          points: [
            410, 341, 410, 254, 425, 229, 450, 215, 470, 209, 480, 194, 489, 209, 512, 218, 535, 230, 550,
            262, 550, 340, 522, 364, 480, 373, 438, 362,
          ],
          depth: 337,
        },
        ...props,
      ]
    : props
  check(
    Array.isArray(objects) &&
      objects.every(
        (o) =>
          Number.isFinite(o.depth) &&
          o.depth > 0 &&
          o.depth < 540 &&
          (o.image
            ? tuple(o.rect, 4) && o.rect[2] > 0 && o.rect[3] > 0
            : Array.isArray(o.points) &&
              o.points.length >= 6 &&
              o.points.length % 2 === 0 &&
              o.points.every(Number.isFinite)),
      ),
    'Invalid prop',
  )
  check(
    Array.isArray(doors) && doors.every((d) => clear(d.at) && Number.isFinite(d.radius) && d.radius > 0),
    'Invalid door',
  )
  if (layout !== 'passage') recipe.path = [spawn[1], 0]
  return {
    recipe,
    id,
    title,
    layout,
    landscape,
    views,
    costume,
    bounds,
    rocks,
    walls,
    spawn,
    facing: compass.indexOf(facing),
    props: objects,
    doors,
    near,
  }
}
