import { pose, smooth, project } from './rig.mjs'
import { traceRoute } from '../route.mjs'
import { canStand } from '../ground.mjs'
import { projection } from '../motion.mjs'
import { mannequin } from './mannequin.mjs'
import { castRenderer } from './cast.mjs'
const { cos, atan, round, abs, min, max } = Math
export const size = 0.91,
  fps = 50
export function journey(recipe, bytes) {
  const [intercept, slope] = recipe.path,
    yaw = atan(slope / projection)
  const render =
    recipe.actor === 'cast'
      ? castRenderer(recipe)
      : mannequin(bytes, yaw, recipe.actor !== 'scout', recipe.tail)
  const line = (x) => intercept + x * slope
  const field = {
    bounds: [26, 380, 933].map((x) => [x, line(x) - 31, line(x) + 31]),
    spawn: [73, line(73)],
    rocks: [],
    route: [
      [73, line(73)],
      [764, line(764)],
    ],
  }
  traceRoute(field, false)
  traceRoute(field, true)
  const timeline = []
  let phase = 0,
    x = field.spawn[0],
    lastStride = 0
  for (let i = 0; i < 620; i++) {
    const t = i / fps
    const w = smooth((t - 0.38) / 0.8) * smooth(((recipe.pace === 'run' ? 8.55 : 11.68) - t) / 0.87)
    const r =
      recipe.pace === 'walk'
        ? 0
        : recipe.pace === 'run'
          ? w
          : smooth((t - 3.1) / 0.92) * smooth((9.56 - t) / 0.95)
    const dp = 1 / (1.12 - 0.48 * r) / fps
    const stride = w * (52 + 26 * r) * cos(yaw) * size
    phase += dp
    x += (lastStride + stride) * 0.5 * dp
    lastStride = stride
    if (recipe.pace === 'run' && t >= 9.3) break
    const y = line(x)
    if (!canStand(field, x, y)) throw Error('off route ' + x + ' ' + y)
    const camX = 320 * smooth((x - 108) / 628),
      camY = min(
        180,
        max(0, intercept - 223) +
          slope * (recipe.land === 'observatory' ? 401 : 548) * smooth((x - 64) / 721),
      ),
      cx = round(camX),
      cy = round(camY)
    timeline.push({
      t,
      camX,
      camY,
      x: round(x - camX) + cx,
      y: round(y - camY) + cy,
      cx,
      cy,
      w,
      r,
      phase,
      i,
    })
  }
  function actor({ t, w, r, phase, x, y, cx, cy }) {
    const cycle = phase
    const f = pose(r ? 'run' : w ? 'walk' : 'idle', cycle - Math.floor(cycle), [w, r, 0])
    const src = render(f, {
      scale: 3,
      w,
      r,
      clock: t,
      blink: +[0.33, 2.77, 7.36, 10.96].some((a) => abs(a - t) < 0.042),
    })
    const feet = []
    if (recipe.actor === 'cast') return { src, feet, f }
    for (const k of ['L', 'R']) {
      const a = f.p['rearfoot' + k],
        b = f.p['toe' + k]
      for (const q of [a, b]) {
        const [dx, dy] = project([q[0], 0, q[2]], yaw)
        feet.push([x - cx + dx * size, y - cy + dy * size, max(0, q[1] - 3.45), k])
      }
    }
    return { src, feet, f }
  }

  return { actor, timeline, field }
}
