// Scout • y up, x forward, z right. One unit = one Pixel Studio world pixel.
// Phases are cycles. Use the same phase in all 8 views. Foot contacts at 0 and 1/2.
export const { sin, cos, hypot, sqrt, PI, abs, min, max } = Math
export const tau = PI * 2,
  rad = PI / 180
export const add = (a, b) => a.map((v, i) => v + b[i]),
  sub = (a, b) => a.map((v, i) => v - b[i]),
  mul = (a, n) => a.map((v) => v * n)
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = ([x, y, z], [i, j, k]) => [y * k - z * j, z * i - x * k, x * j - y * i]
export const unit = (a) => mul(a, 1 / hypot(...a)),
  lerp = (a, b, u) => a + (b - a) * u
export const mix = (a, b, u) => a.map((v, i) => lerp(v, b[i], u))
export const sat = (x) => min(1, max(0, x)),
  smooth = (x) => sat(x) ** 2 * (3 - 2 * sat(x))
export const curve = (u, k) => {
  let j = 1
  while (j < k.length - 1 && u > k[j][0]) j++
  const [a, y, m = 0] = k[j - 1],
    [b, z, n = 0] = k[j],
    s = sat((u - a) / (b - a))
  return lerp(y, z, smooth(s)) + (b - a) * s * (1 - s) * ((1 - s) * m - s * n)
}
export const along = (pitch, yaw = 0) => [cos(yaw) * sin(pitch), cos(pitch), sin(yaw) * sin(pitch)]
export const lateral = (yaw) => [-sin(yaw), 0, cos(yaw)]
const move = (a, b, n) => add(a, mul(b, n))
export const lengths = {
  thigh: 21.3,
  shin: 20.4,
  upperArm: 13,
  forearm: 11.4,
  palm: 4.2,
  spine: 21.5,
  neck: 11.7,
}
export const clips = { idle: [48, 50, 0], walk: [32, 35, 52], run: [20, 32, 78], jump: [36, 30, 0] }
export function project([x, y, z], yaw, slope = 0.405) {
  const d = x * sin(yaw) + z * cos(yaw)
  return [x * cos(yaw) - z * sin(yaw), -y + d * slope, d + y * slope]
}
// Natural foot roll pivots at the heel on strike and the ball on departure.
function foot(u, run, stride) {
  const duration = run ? 0.315 : 0.596,
    start = run ? 10.4 : 14.7,
    end = start - duration * stride
  const lift = curve(
    u / duration,
    run
      ? [
          [0, 8],
          [0.22, 0],
          [0.5, 0],
          [1, 46, 22],
        ]
      : [
          [0, -11],
          [0.19, 0],
          [0.7, 0],
          [1, 39, 28],
        ],
  )
  const pitch = lift * rad
  const lever = lift < 0 ? -2.65 : 6.25
  if (u <= duration) return [start - u * stride + lever * (1 - cos(pitch)), 3.45 + lever * sin(pitch), lift]
  const k = (u - duration) / (1 - duration),
    speed = -stride * (1 - duration),
    takeoff = run ? 46 : 39
  const x0 = end + 6.25 * (1 - cos(takeoff * rad)),
    y0 = 3.45 + 6.25 * sin(takeoff * rad)
  const x1 = start + (run ? 6.25 : -2.65) * (1 - cos((run ? 8 : -11) * rad))
  const x = curve(
    k,
    run
      ? [
          [0, x0, speed],
          [0.178, -29.65],
          [0.4, -19, 79],
          [0.65, 4, 94],
          [0.859, 18.75],
          [1, x1, speed],
        ]
      : [
          [0, x0, speed],
          [0.15, -15.8],
          [0.57, 1, 55],
          [0.884, 15.6],
          [1, x1, speed],
        ],
  )
  const y = curve(
    k,
    run
      ? [
          [0, y0, 39],
          [0.163, 16, 64],
          [0.383, 27],
          [0.62, 19, -37],
          [0.85, 9, -41],
          [1, 3.45 + 6.25 * sin(8 * rad), -7],
        ]
      : [
          [0, y0, 14],
          [0.35, 10.7],
          [0.78, 6.1, -13],
          [1, 3.45 + 2.65 * sin(11 * rad), -8],
        ],
  )
  const rot = curve(
    k,
    run
      ? [
          [0, 46, 45],
          [0.28, 71],
          [0.67, 28, -96],
          [0.91, 3],
          [1, 8],
        ]
      : [
          [0, 39, 25],
          [0.24, 48],
          [0.5, 24, -100],
          [0.86, -10],
          [1, -11],
        ],
  )
  return [x, y, rot]
}
export function pose(action, t, weights, customStride) {
  const moving = action === 'walk' || action === 'run',
    jump = action === 'jump'
  const [w, r, j] = weights ?? [moving ? 1 : 0, action === 'run' ? 1 : 0, jump ? 1 : 0]
  const q = tau * t,
    c = cos(q),
    s = sin(q),
    h = cos(2 * q - 0.36 * PI)
  const f = sat((t - 0.206) / 0.52),
    air = j * 4 * f * (1 - f)
  const bend =
    j *
    curve(t, [
      [0, 0],
      [0.139, 1],
      [0.226, 0],
      [0.705, 0],
      [0.816, 1],
      [1, 0],
    ])
  const load =
    j *
    curve(t, [
      [0, 0],
      [0.144, 1],
      [0.25, 0],
      [0.69, 0],
      [0.825, 0.89],
      [1, 0],
    ])
  const settle = 1 - w,
    drift = settle * sin(q - 0.3) * (1 - j * sin(PI * t) ** 2)
  const p = {},
    feet = []
  const height =
    lerp(42.85 + 0.22 * drift, lerp(42.38 - 0.97 * h, 39.48 - 2.88 * cos(2 * q - 1.6), r), w) +
    air * 15 -
    9.3 * bend
  const hipTwist = rad * (settle * (-7 + drift * 2) + w * (7 + 5 * r) * cos(q + 0.08))
  const lean = rad * (lerp(7.5 + drift * 1.6, 10.3 + 11.7 * r + 1.6 * h, w) + 24 * load + 9 * air)
  const yaw = rad * (settle * (10 + drift * 4) - w * (10 + 11 * r) * cos(q - 0.28) - air * 17)
  const width = 5.1
  const hipAxis = add(lateral(hipTwist), [0, w * 0.074 * sin(q + 0.9) - settle * 0.055, 0])
  const root = (p.pelvis = [
    -3.85 * load - 1.6 * settle,
    height,
    lerp(1.3 + 0.38 * drift, -(1.45 - 0.67 * r) * sin(q + 0.83), w),
  ])
  const spine = unit([sin(lean), cos(lean), -0.038 * w * sin(q + 0.3) + settle * 0.014])
  const shoulderAxis = unit(add(lateral(yaw), [0, -w * 0.082 * sin(q + 0.49) + settle * 0.066, 0]))
  const chest = (p.shoulders = move(root, spine, lengths.spine))
  p.waist = move(root, spine, 7.3)
  p.sternum = move(root, spine, 16)
  p.neck = move(chest, along(lean * 0.53 + 0.21, yaw * 0.25), 3.7)
  p.skull = move(chest, along(0.26 + lean * 0.49, yaw * 0.12), lengths.neck)
  const look =
    rad * ((-9 + 17 * sin(q - 1.1)) * settle * (1 - j * sin(PI * t) ** 2) - 3.4 * w * cos(q - 0.12))
  const nod = rad * (3.6 + 2 * w * sin(2 * q - 0.23) + 1.4 * drift + 13 * load - 9 * air)
  p.nose = move(p.skull, along(PI / 2 + nod + 0.153, look), 6.9)
  const step = customStride ?? lerp(52, 78, r)
  for (const side of [-1, 1]) {
    const k = side > 0 ? 'R' : 'L',
      u = (t + (side > 0 ? 0.5 : 0)) % 1
    const hip = (p['hip' + k] = move(root, unit(hipAxis), side * width))
    const base = [-side * 5.45, 3.45, 0]
    let [x, y, rot] = mix(
      base,
      mix(foot(u, false, customStride ?? 52), foot(u, true, customStride ?? 78), r),
      w,
    )
    x += air * (side < 0 ? 6.2 : -14)
    y += air * (side < 0 ? 29 : 23)
    rot += air * (side < 0 ? 18 : 53)
    const z = side * lerp(5.85, 3.65, w) + w * side * 1.25 * sin(PI * sat((u - 0.6) / 0.4)) ** 2
    const ankle = (p['heel' + k] = [x, y, z])
    const pitch = rot * rad,
      toe = along(PI / 2 + pitch, side * (1 - w) * 0.088)
    const ball = (p['toe' + k] = move(ankle, toe, 6.25))
    // The distal segment follows the instep on heel strike, then stays on
    // the ground during push-off. Release it smoothly once the ball rises.
    const clearance = max(0, ball[1] - 3.45)
    const tipPitch = pitch <= 0 ? pitch : pitch * smooth(clearance / 5.6)
    p['tip' + k] = move(ball, along(PI / 2 + tipPitch, side * (1 - w) * 0.088), 2.65)
    const ground = !w ? !air : u <= (r > 0.5 ? 0.315 : 0.596)
    if (ground) feet.push((rot < 0 ? 'rearfoot' : 'toe') + k)
    p['rearfoot' + k] = move(ankle, toe, -2.65)
    const v = sub(ankle, hip),
      dist = hypot(...v),
      axis = unit(v)
    const mid = (lengths.thigh ** 2 - lengths.shin ** 2 + dist ** 2) / (2 * dist)
    const lateralTilt = side * (0.06 + (1 - w) * 0.11 + 0.17 * load)
    const pole = unit(cross([-lateralTilt, 0, 1], axis))
    if (dist > 41.7 + 1e-5) throw Error('reach ' + JSON.stringify([action, t, k, dist, w, r]))
    p['knee' + k] = move(move(hip, axis, mid), pole, sqrt(max(0, lengths.thigh ** 2 - mid ** 2)))
    const shoulder = (p['shoulder' + k] = move(chest, shoulderAxis, side * 7.78))
    const pump = side * cos(q + 0.05)
    const upper =
      rad *
      (lerp(side < 0 ? 6 : -24 + drift * 2, lerp(-8 + 27 * pump, -25 + 52 * pump, r), w) -
        53 * load +
        air * (side > 0 ? 77 : -55))
    const flex =
      rad *
      (lerp(side < 0 ? 37 : 30, lerp(24 + 7 * pump, 88 + 17 * pump + 11 * side * sin(q - 0.42), r), w) +
        air * (side > 0 ? 39 : 28) -
        13 * load)
    const arm = (joint, deg, len, splay) =>
      move(joint, [sin(deg) * cos(splay), -cos(deg) * cos(splay), side * sin(splay)], len)
    const elbow = (p['elbow' + k] = arm(shoulder, upper, 13, 0.143 + 0.073 * r + 0.19 * load))
    const wrist = (p['wrist' + k] = arm(elbow, upper + flex, 11.4, -0.14 - 0.21 * r - 0.15 * pump * w))
    p['paw' + k] = arm(wrist, upper + flex - 0.094, 4.2, -0.12)
  }
  return { action, t, p, feet, lean, yaw, hipTwist, look, nod, air, bend, stride: step * w }
}
export function scoutPose(spec, action, t, d, stride) {
  const frame = pose(action, t, undefined, stride || undefined)
  const joints = Object.fromEntries(Object.entries(frame.p).map(([k, v]) => [k, project(v, (d * PI) / 4)]))
  return {
    ...frame,
    joints,
    lean: frame.lean / rad,
    tilt: -frame.nod / rad,
    flight: frame.air,
    crouch: frame.bend,
    roll: 0,
    crown: [0, 0, 0],
  }
}
