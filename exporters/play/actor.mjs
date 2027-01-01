import { decodeImage, encodeRGBA } from '../../core/png.mjs'
import { check } from '../../core/io.mjs'
import { mannequin } from '../../core/passage/mannequin.mjs'
import { atlasCells } from '../../core/passage/costume.mjs'
import { castRenderer } from '../../core/passage/cast.mjs'
import { pose, project } from '../../core/passage/rig.mjs'
import { size } from '../../core/passage/travel.mjs'
import { shadePose } from '../../core/passage/scene.mjs'

export const compass = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne']
export const actions = ['idle', 'walk', 'run']
export function wardrobe(recipe, art, angles) {
  if (recipe.actor === 'cast') return compass.map((d) => castRenderer(recipe, d))
  check(angles, 'Supply a 4 x 2 turnaround via views for all eight directions')
  const views = decodeImage(angles, 'views', 8000000)
  views.cells = atlasCells(views.pixels, views.width, views.height)
  const cache = new Map()
  return compass.map((_, d) => {
    const yaw = [0, 1, 2, 1, 0, -1, -2, -1][d]
    if (!cache.has(yaw))
      cache.set(
        yaw,
        mannequin(
          art,
          (yaw * Math.PI) / 4,
          recipe.actor !== 'scout',
          recipe.tail,
          views,
          [3, 2, 1, -1, 0][yaw + 2],
        ),
      )
    return cache.get(yaw)
  })
}

// A frame includes the projected cast shadow, so the lit side and shadow
// stay aligned with the world when the character faces west.
export function sheet(renderers, recipe, gait, n = 24) {
  const width = 160 * n,
    height = 160 * 8,
    pixels = new Uint8ClampedArray(width * height * 4)
  const light = [0.33, 0.18]
  for (let d = 0; d < 8; d++)
    for (let i = 0; i < n; i++) {
      const mirror = d >= 3 && d <= 5 && recipe.actor !== 'cast'
      const phase = (i / n + (mirror && gait ? 0.5 : 0)) % 1
      const frame = pose(actions[gait], phase)
      const src = renderers[d](frame, {
        scale: 3,
        w: +!!gait,
        r: +(gait === 2),
        clock: phase * 2.008,
        blink: !gait && i === n - 1,
      })
      const feet = []
      if (src.owner)
        for (const side of ['L', 'R'])
          for (const joint of ['rearfoot', 'toe']) {
            const point = frame.p[joint + side]
            const [x, y] = project([point[0], 0, point[2]], ((mirror ? 4 - d : d) * Math.PI) / 4)
            feet.push([(mirror ? -x : x) * size, y * size, Math.max(0, point[1] - 3.45)])
          }
      const at = (x, y) => 4 * ((160 * d + 112 + y) * width + 160 * i + 60 + x)
      let drawn = 0
      shadePose(
        src,
        feet,
        0,
        0,
        () => light,
        recipe,
        (x, y, a) => {
          if (a > 0.005) pixels.set([6, 9, 21, a * 255], at(x, y))
        },
        (x, y, r, g, b, a) => {
          if (!a) return
          drawn++
          const k = at(x, y),
            under = (pixels[k + 3] / 255) * (1 - a),
            alpha = a + under
          pixels.set(
            [
              (r * a + 6 * under) / alpha,
              (g * a + 9 * under) / alpha,
              (b * a + 21 * under) / alpha,
              255 * alpha,
            ],
            k,
          )
        },
        mirror,
      )
      check(drawn > 80, 'Empty pose ' + compass[d])
    }
  return encodeRGBA({ width, height, pixels: Buffer.from(pixels.buffer) })
}
