import { head, headPalette } from './head.mjs'
import { directions, actions, projection as slope } from '../motion.mjs'
export { directions, actions }
export const width = 80,
  height = 96,
  pivot = [40, 80]
const w = width,
  h = height
const { sin, cos, hypot, sqrt, PI, round: R, floor: F, min, max } = Math
const mul = (a, r) => a.map((x) => x * r),
  add = (a, b, r = 1) => a.map((x, i) => x + r * b[i]),
  mix = (a, b, r) => add(mul(a, 1 - r), b, r)
const unit = (a) => mul(a, 1 / hypot(...a)),
  dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0)
const clamp = (x) => max(0, min(1, x)),
  ramp = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const cosP = sqrt(1 - slope * slope)

const forward = (a) => [cos(a), 0, sin(a)],
  right = (a) => [-sin(a), 0, cos(a)],
  up = [0, 1, 0]
const proj = ([x, y, z]) => [R(x), R(z * slope - y * cosP)]
function knee(hip, ankle, pole) {
  const line = add(ankle, hip, -1),
    axis = unit(line),
    side = unit(add(pole, axis, -dot(pole, axis)))
  return add(mix(hip, ankle, 0.5), side, sqrt(max(0, 17.65 ** 2 - dot(line, line) / 4)))
}
const colors = {
  skin: '4a3037 884a3b be7152 e59864 f8bd83 ffda9e',
  coat: '111328 19233a 2a3c55 3e5872 658397 95b7bf',
  shirt: '273345 435561 6a847d 9fb09b d3cf9b',
  denim: '191b2a 242435 33364a 454b5e 5e6476 858497',
  boot: '171923 2a2029 412b2d 654034 905b3d bf8750',
  gold: '5f423b 966039 e4b35e ffdf94',
}
for (let k in colors) colors[k] = colors[k].split(' ').map((v) => parseInt(v + 'ff', 16))
const { skin: S, coat: C, denim: D, boot: B, shirt: T, gold: G } = colors

const headInk = Object.fromEntries(
  Object.entries(headPalette).map(([k, v]) => [k, parseInt(v.slice(1) + 'ff', 16)]),
)
export function pose(direction, action = 'idle', phase = 0, backpack = true) {
  const pixels = Buffer.alloc(w * h * 4)
  function px(x, y, c) {
    x = R(x)
    y = R(y)
    if (x < 1 || x >= w - 1 || y < 0 || y >= h) throw Error('sprite clipped ' + [x, y])
    pixels.writeUInt32BE(c, (y * w + x) * 4)
  }
  function box(x, y, a, b, c) {
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) px(x + i, y + j, c)
  }
  function poly(points, c) {
    for (
      let y = Math.ceil(min(...points.map((p) => p[1])));
      y < max(...points.map((p) => p[1]));
      y++
    ) {
      let cross = []
      points.forEach(([x1, y1], i) => {
        const [x2, y2] = points[(i + 1) % points.length]
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y))
          cross.push(x1 + ((x2 - x1) * (y - y1)) / (y2 - y1))
      })
      cross.sort((a, b) => a - b)
      for (let i = 0; i < cross.length; i += 2)
        for (let x = Math.ceil(cross[i]); x < cross[i + 1]; x++) px(x, y, c)
    }
  }
  function line(a, b, c, r = 0) {
    const len = max(1, Math.ceil(hypot(a[0] - b[0], a[1] - b[1]) * 1.35))
    for (let i = 0; i <= len; i++) {
      const [x, y] = mix(a, b, i / len)
      box(x - r, y - r, 2 * r + 1, 2 * r + 1, c)
    }
  }
  function limb(a, b, r, s, pal, shade = 0) {
    const [x, y] = a,
      [u, v] = add(b, a, -1),
      len = max(1, u * u + v * v)
    for (let j = F(min(y, b[1]) - r); j <= max(y, b[1]) + r; j++)
      for (let i = F(min(x, b[0]) - r); i <= max(x, b[0]) + r; i++) {
        const t = clamp(((i - x) * u + (j - y) * v) / len),
          dx = i - x - t * u,
          dy = j - y - t * v,
          rad = r + (s - r) * t
        if (dx * dx + dy * dy > rad * rad) continue
        let q = (-0.68 * dx - 0.77 * dy) / rad
        if (t < 0.05) q += 0.2
        px(
          i,
          j,
          pal[
            max(
              0,
              min(
                pal.length - 1,
                (q > 0.59 ? 4 : q > 0.24 ? 3 : q > -0.11 ? 2 : q > -0.5 ? 1 : 0) + shade,
              ),
            )
          ],
        )
      }
  }

  const a = (directions.indexOf(direction) * PI) / 4
  if (a < 0) throw Error('Unknown direction')
  const O = [0, 0, 0],
    wave = phase * 2 * PI
  const run = action === 'run',
    moving = action !== 'idle'
  const { stride } = actions[action]
  const screen = (p) => add(pivot, proj(p))
  const move = (p, x, y, z, theta = a) =>
    add(add(add(p, forward(theta), x), up, y), right(theta), z)

  const swingBody = moving ? sin(wave - 0.32) : 0
  const lift = moving ? -(run ? 2.45 : 1.04) * cos(wave * 2 - (run ? 1.9 : 0.96)) : 0
  const breath = moving ? 0 : sin(wave)
  const hips = move(O, 0, (run ? 35.7 : moving ? 36.8 : 37.7) + lift, swingBody)
  const chest = move(
    hips,
    run ? 6.6 : moving ? 2.1 : 1,
    (run ? 16.8 : 18) + 0.78 * breath - 0.15 * lift,
    -0.5 * swingBody,
  )
  const shoulderYaw = a + (moving ? 0.24 * cos(wave - 0.26) : 0),
    hipYaw = a - (moving ? 0.14 * cos(wave) : 0)
  const arms = [],
    legs = [],
    points = {},
    contacts = []
  for (let side of [-1, 1]) {
    const key = side === 1 ? 'right' : 'left'
    const ph = (phase + (side === 1 ? 0 : 0.5)) % 1
    const stance = run ? 0.375 : 0.59
    const swing = clamp((ph - stance) / (1 - stance))
    const reach = (stance / 2 - ph + ramp(swing)) * stride
    const plant = move(O, moving ? reach : side * 1.6, 0, side * (moving ? 3.3 : 4.1))
    const tilt = moving
      ? 0.22 * (1 - ramp(ph / 0.1)) -
        (run ? 1.18 : 0.88) * ramp((ph - stance + 0.14) / 0.25) +
        (run ? 1.4 : 1.1) * ramp((ph - stance - 0.11) / (1 - stance - 0.11))
      : 0
    const front = forward(a + (moving ? 0 : side * 0.12))
    const roll = add(mul(front, cos(tilt)), up, sin(tilt))
    const center = add(
      add(plant, add(roll, front, -1), tilt > 0 ? 4 : -5),
      up,
      (run ? 12 : 3.8) * sin(PI * swing),
    )
    const toe = add(center, roll, 5),
      heel = add(center, roll, -4)
    const ankle = add(add(center, up, 3.8), roll, -1.7)
    const hip = move(hips, 0, side * 0.56 * swingBody, side * 3.7, hipYaw)
    const bend = knee(hip, ankle, forward(a))
    const near = side * cos(a) > -0.01
    points[key] = screen(tilt < 0 ? toe : heel)
    if (!moving || ph < stance) contacts.push(key)
    points[key + 'Heel'] = screen(heel)
    points[key + 'Toe'] = screen(toe)
    legs.push({
      depth: center[2],
      near,
      hip: screen(hip),
      k: screen(bend),
      ankle: screen(ankle),
      heel: screen(heel),
      toe: screen(toe),
    })

    const shoulder = move(chest, 0, 1, side * 8.15, shoulderYaw)
    const swingArm = moving ? -side * cos(wave - (run ? -0.32 : 0.18)) : 0
    const upper = (run ? -0.54 : -0.19) + (run ? 0.63 : 0.36) * swingArm
    const lower = upper + (run ? 1.42 : 0.54) + 0.13 * swingArm + 0.075 * sin(wave - 0.55) * side
    const elbow = move(shoulder, 12.7 * sin(upper), -12.7 * cos(upper), side * 1)
    const hand = move(elbow, 12.3 * sin(lower), -12.3 * cos(lower), -side * 0.8)
    arms.push({
      near: side * cos(a) > 0.1 || (sin(a) > 0.9 && hand[2] > chest[2] - 5),
      b: screen(shoulder),
      e: screen(elbow),
      f: screen(hand),
    })
    points[key + 'Hand'] = screen(hand)
  }
  const [hx, hy] = screen(hips),
    [cx, cy] = screen(chest)

  const [nx, ny] = screen(move(chest, run ? 3 : 2, 5, 0))
  points.neck = [nx, ny]
  const off = (p, x, y) => [p[0] + x, p[1] + y]
  function leg({ near, hip, k, ankle, heel, toe }) {
    const s = near ? 0 : -1
    limb(hip, k, 4.35, 3.35, D, s)
    limb(k, ankle, 3.42, 2.38, D, s)
    line(off(hip, -2, 2), off(k, -2, -2), D[4 + s])
    line(off(k, -2, -1), off(k, 1, -2), D[1 + s])
    line(off(k, -1, 1), off(k, 2, 0), D[3 + s])
    line(off(k, -2, 4), off(k, 1, 2), D[1 + s])
    const cuff = mix(k, ankle, 0.5)
    limb(cuff, ankle, 3.1, 2.62, B, s)
    line(off(cuff, -3, -1), off(cuff, 2, -1), B[4 + s])
    line(off(cuff, -2, 1), off(cuff, 2, 1), B[1 + s])
    const top = off(toe, 0, -2),
      back = off(heel, 0, -2)
    limb(back, top, 2.6, 1.9, B, s)
    limb(ankle, top, 2.7, 1.4, B, s)
    line(heel, toe, B[0])
    line(off(heel, 0, -1), off(toe, 0, -1), B[1])
    line(off(ankle, 0, -1), off(ankle, 2, -2), B[4 + s])
  }
  function arm({ near, b, e, f }) {
    const s = near ? 0 : -1
    limb(e, f, 2.65, 1.65, C, s)
    limb(b, e, 3.98, 2.7, C, s)
    const cuff = mix(b, e, 0.81)
    limb(cuff, e, 3.55, 3.0, T, s)
    line(off(e, -2, 0), off(e, 2, -1), T[3 + s])
    limb(mix(e, f, 0.71), mix(e, f, 0.9), 2.3, 1.98, B, s)
    limb(f, off(f, 0.7, 2), 2.03, 1.58, S, s)
    px(f[0] + 2, f[1], S[4 + s])
    if (near) {
      line(off(b, -2, -2), off(b, 1, -3), C[5])
      line(off(b, 0, 3), off(b, 2, 2), C[2])
      line(off(cuff, -2, -3), off(cuff, 1, -5), C[2])
    }
  }

  for (const item of arms) if (!item.near) arm(item)
  for (const item of legs.sort((a, b) => a.depth - b.depth)) leg(item)
  const hip = [hx, hy],
    torso = [cx, cy],
    face = R(5 * cos(a)),
    back = sin(a) < -0.1
  const [bagX, bagY] = screen(move(chest, -9, -5, 0))
  const pack = () => {
    const x = bagX,
      y = bagY
    box(x - 5, y - 7, 10, 15, B[0])
    box(x - 4, y - 8, 9, 16, B[1])
    box(x - 5, y - 6, 8, 11, B[2])
    box(x - 4, y - 5, 5, 8, B[3])
    box(x - 4, y + 1, 9, 2, B[2])
    box(x - 5, y - 7, 2, 9, B[4])
    box(x - 6, y - 8, 10, 6, B[0])
    box(x - 5, y - 9, 8, 6, B[3])
    box(x - 4, y - 9, 7, 2, B[5])
    box(x - 4, y - 6, 7, 2, B[2])
    box(x - 2, y - 9, 2, 7, B[2])
    box(x - 2, y - 9, 1, 3, B[5])
    box(x - 3, y - 2, 2, 7, B[3])
    box(x - 3, y + 1, 2, 2, G[2])
    box(x - 3, y + 5, 7, 1, B[3])
  }

  if (backpack && !back) pack()
  limb(hip, torso, 6.6, 7.85, C)
  const hem = hy + 6
  poly(
    [
      [cx - 6, cy - 2],
      [cx + 6, cy - 1],
      [hx + 6, hy - 2],
      [hx + 8, hem - 1],
      [hx + 1, hem],
      [hx - 9, hem + 1],
      [hx - 7, hy - 4],
    ],
    C[2],
  )
  poly(
    [
      [cx - 5, cy - 1],
      [cx + 3, cy],
      [hx + 3, hy - 5],
      [hx - 2, hy],
      [hx - 7, hem],
      [hx - 6, hy - 5],
    ],
    C[3],
  )
  line([hx - 7, hem], [hx + 5, hem - 1], C[4])
  line([hx - 7, hy - 3], [hx + 6, hy - 4], B[1], 1)
  if (!back) {
    line([cx - 6, cy - 3], [hx + 4, hy - 3], B[2], 1)
    line([cx - 6, cy - 4], [hx + 5, hy - 3], B[4])
    box(hx + face - 1, hy - 5, 3, 2, G[2])
    line([hx + face, hy - 1], [hx + face, hem - 1], C[1])
  } else if (backpack) pack()
  for (const item of arms) if (item.near) arm(item)
  limb([nx, ny - 1], [nx, ny + 2], 2.1, 2.2, S, -1)
  head(direction).forEach((row, j) =>
    [...row].forEach((k, i) => {
      if (k !== '.') px(nx + i - 8, ny + j - 14, headInk[k])
    }),
  )
  return { pixels, pivot, points, contacts }
}
