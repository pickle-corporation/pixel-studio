import { offset } from './tracks.mjs'
import { projection } from '../motion.mjs'
const { cos, sin, PI, hypot, sqrt, min, max, abs } = Math,
  tau = 2 * PI,
  rad = PI / 180
const clamp = (x) => max(0, min(1, x)),
  smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const ramp = (t, a, b) => smooth((t - a) / (b - a)),
  lerp = (a, b, t) => a + (b - a) * t
const add = (a, x = 0, y = 0, z = 0) => [a[0] + x, a[1] + y, a[2] + z]
const up = (a, len, deg, z = 0) => add(a, len * sin(deg * rad), len * cos(deg * rad), z)
const arm = (a, len, deg, spread = 0) =>
  add(
    a,
    len * sin(deg * rad) * cos(spread * rad),
    -len * cos(deg * rad) * cos(spread * rad),
    len * sin(spread * rad),
  )
const metrics = {
  thigh: 16.5,
  shin: 16,
  hock: 10,
  upperArm: 12,
  forearm: 11,
  palm: 4,
  spine: 18,
  neck: 14,
  tail: 8.6,
  ear: 15,
}
function curve(keys, u) {
  let i = 1
  while (i < keys.length - 1 && u > keys[i][0]) i++
  const a = keys[i - 1],
    b = keys[i],
    dt = b[0] - a[0],
    t = clamp((u - a[0]) / dt)
  return lerp(a[1], b[1], smooth(t)) + dt * t * (1 - t) * ((1 - t) * a[2] - t * b[2])
}
function legs(p, h, k, sign, action, t, lean, flight, crouch, stride) {
  const u = (t + (sign > 0 ? 0.5 : 0)) % 1,
    r = action === 'run',
    w = action === 'walk'
  const duty = r ? 0.34 : 0.59,
    v = (u - duty) / (1 - duty)
  const hip = add(h, 0, 0, sign * 5.2)
  let x = -sign * 6 + 3.1,
    y = 0,
    ankle = 28 + sign * 5,
    ground = true
  if (r || w) {
    const front = (stride * duty) / 2
    x = front - stride * u
    if (v > 0) {
      const rate = -stride * (1 - duty)
      x = curve(
        [
          [0, -front, rate],
          [0.2, -front - (r ? 6 : 1.55), 0],
          [0.85, front + (r ? 3 : 0.9), 0],
          [1, front, rate],
        ],
        v,
      )
      y = sin(PI * v) ** 1.25 * (r ? 14 + 3.4 * sin(tau * v) : 6.5)
      ground = false
    }
    ankle = r
      ? curve(
          [
            [0, 37, 0],
            [0.15, 27, -120],
            [0.373, 1, 0],
            [0.68, 41, 0],
            [1, 37, 0],
          ],
          u,
        )
      : 25 + 8 * sin(tau * u - 1.6)
    ankle += v > 0 ? (r ? 6 : 5) * sin(PI * v) : 0
  } else if (action === 'jump') {
    x += flight * (sign > 0 ? -14 : 9)
    y += flight * (sign > 0 ? 22 : 29)
    ankle += flight * 18 - crouch * 9
    ground = flight < 1e-6
  } else if (action === 'bow') ankle -= lean * 0.28
  const toe = add([x, y, hip[2]], 0, 1.9)
  const heel = up(toe, metrics.hock, -ankle)
  const dx = heel[0] - hip[0],
    dy = heel[1] - hip[1],
    d = hypot(dx, dy)
  if (d > metrics.thigh + metrics.shin) throw Error('reach ' + [action, t, sign, d])
  const a = (metrics.thigh ** 2 - metrics.shin ** 2 + d * d) / (2 * d),
    b = sqrt(metrics.thigh ** 2 - a * a)
  const knee = add(hip, (a * dx - b * dy) / d, (a * dy + b * dx) / d)
  // Only the free end of the last segment bends. Support points,
  // leg lengths and planted toes are independent of the swing angle.
  const clearance = max(0, y),
    j = action === 'jump'
  let pitch = 0
  if (!ground) {
    if (j) {
      pitch = (sign > 0 ? 59 : 35) + 15 * cos(tau * (t - 0.28))
    } else {
      const v = (u - duty) / (1 - duty)
      pitch = curve(
        r
          ? [
              [0, 0, 0],
              [0.22, 71, 0],
              [0.41, 54, -140],
              [0.65, 19, -180],
              [0.861, -13, 0],
              [1, 0, 0],
            ]
          : [
              [0, 0, 0],
              [0.31, 46, 0],
              [0.55, 24, -155],
              [0.84, -10, 0],
              [1, 0, 0],
            ],
        v,
      )
    }
    // The toe arc flattens at ground level.
    pitch = min(pitch, Math.asin(clamp(clearance / 6.88)) / rad)
  }
  const tip = add(toe, 5.5 * cos(pitch * rad), -5.5 * sin(pitch * rad))
  Object.assign(p, {
    ['hip' + k]: hip,
    ['knee' + k]: knee,
    ['heel' + k]: heel,
    ['toe' + k]: toe,
    ['tip' + k]: tip,
  })
  return ground
}
export function animalPose(spec, action, t, direction, stride) {
  const long = spec.ears === 'long',
    short = spec.head === 'cat'
  const earLength =
    spec.ears === 'round'
      ? 9
      : long
        ? 20.7
        : short
          ? 11.2
          : spec.head === 'wolf'
            ? 12.6
            : metrics.ear
  const attitude = spec.mood === 'bold' ? 3.5 : spec.mood === 'shy' ? -4.5 : 0
  // Keep the same proportions for a whole clip. Leave clearance for long
  // ears and high crowns even at the apex of a jump.
  const clearance = spec.hat === 'wizard' ? 6 : long ? 4 : 0
  const heightBias = (spec.build === 'tall' ? 2.45 : spec.build === 'round' ? -3.2 : 0) - clearance
  const p = {},
    q = t * tau,
    r = action === 'run',
    w = action === 'walk',
    j = action === 'jump'
  const walking = r || w,
    speed = r ? 1 : w ? 0.45 : 0
  const salute = action === 'wave' ? ramp(t, 0, 0.26) * ramp(t, 1, 0.75) : 0
  const bow = action === 'bow' ? ramp(t, 0.04, 0.41) * ramp(t, 0.97, 0.56) : 0
  const u = clamp((t - 0.18) / 0.59),
    flight = j ? 4 * u * (1 - u) : 0
  const crouch = j
    ? curve(
        [
          [0, 0, 0],
          [0.13, 1, 0],
          [0.22, 0, 0],
          [0.726, 0, 0],
          [0.82, 1, 0],
          [1, 0, 0],
        ],
        t,
      )
    : 0
  const breath = sin(q) * (long ? 1.13 : 0.7)
  const height = r
    ? 34 - 3.1 * cos(2 * q - 0.61 * PI)
    : w
      ? 34.4 - 1.25 * cos(2 * q - 0.37 * PI)
      : 37.1 + breath
  const h = (p.pelvis = [-bow * 4.7 - crouch * 2.7, height + flight * 14 - crouch * 9 - bow * 3, 0])
  const drive =
    spec.head === 'wolf'
      ? 1.19
      : spec.head === 'rabbit'
        ? 0.74
        : spec.head === 'raccoon'
          ? 0.69
          : spec.head === 'cat'
            ? 1.11
            : 1
  const lean =
    8 +
    bow * 49 +
    drive * (r ? 23 : w ? 6 : 0) +
    crouch * 24 +
    flight * 7 -
    salute * 8 +
    1.6 * sin(q * (walking ? 2 : 1) - 0.5)
  const spine = (p.shoulders = up(h, metrics.spine + heightBias, lean))
  const head = (p.skull = up(spine, metrics.neck, lean * 0.57 + 10))
  const tilt =
    attitude + 2.3 * sin(q - 0.74) - 4 * speed - bow * 34 - crouch * 13 + flight * 9 + salute * 7
  const local = (x, y, z = 0) =>
    add(
      head,
      x * cos(tilt * rad) - y * sin(tilt * rad),
      x * sin(tilt * rad) + y * cos(tilt * rad),
      z,
    )
  p.nose = local(spec.head === 'fox' || spec.head === 'wolf' ? 18 : 13, -3)
  const feet = []
  for (const sign of [-1, 1]) {
    const k = sign === 1 ? 'R' : 'L'
    if (legs(p, h, k, sign, action, t, lean, flight, crouch, stride)) feet.push('toe' + k)
    // Paired attachments in skull coordinates. The pinnae trail the head on impact.
    const base = (p['ear' + k] = local(-2.75, 7.2, sign * 7.65))
    const listen = action === 'idle' ? Math.pow(max(0, cos(q - sign * 1.52)), 5) : 0
    const settle = walking
      ? sin(q * 2 - 1.42 + sign * 0.17) * speed * 5.2
      : 1.55 * sin(q - 0.9 + sign * 0.15)
    const earTilt =
      (long ? -15 - 11 * speed + 7 * sin(q - 1.6 * sign) : short ? 1 : -6) -
      tilt * 0.81 -
      22 * speed -
      15 * crouch -
      7 * flight +
      settle -
      9 * listen +
      salute * 4.2 * sin(2 * q + sign)
    const spread =
      sign *
      ((long ? 3.5 : 4.75) + 0.62 * speed + 1.6 * listen + 0.36 * sin(q - 0.39) + crouch * 0.85)
    p['earTip' + k] = up(base, sqrt(earLength ** 2 - spread ** 2), earTilt, spread)
    const shoulder = (p['shoulder' + k] = add(spine, 0, 0, sign * 8.4))
    const pump = cos(q + 0.08) * sign * drive
    let upper = -9 - 19 * sign + sin(q - 0.6) * 3 - crouch * 47 + flight * sign * 43 - bow * 24
    let lower = upper + 32 + crouch * 21 + flight * 48 + bow * 46
    if (walking) {
      upper = (r ? -39 : -12) + (r ? 54 : 28) * pump
      lower = upper + (r ? 88 : 33) + (r ? 16 : 10) * sign * sin(q + 0.25)
    }
    const hi = sign > 0 ? salute : 0
    upper = lerp(upper, 105, hi)
    lower = lerp(lower, 173 + 14 * sin(q * 3.4), hi)
    const elbow = (p['elbow' + k] = arm(shoulder, metrics.upperArm, upper, sign * (10 + hi * 41)))
    const wrist = (p['wrist' + k] = arm(
      elbow,
      metrics.forearm,
      lower,
      sign * (2 + hi * (3 + 22 * sin(q * 3.4))),
    ))
    p['paw' + k] = arm(
      wrist,
      metrics.palm,
      lower - 7 + hi * 19 * sin(q * 3.4),
      sign * (3 + hi * 36 * sin(q * 3.4)),
    )
  }
  p.tail0 = add(h, -4, 1)
  for (let i = 1; i <= 6; i++) {
    const a = (i - 1) / 5,
      phase = q - i * 0.45,
      sweep = 14 + 19 * a + 9 * sin(phase)
    const angle =
      (spec.tail === 'thin' ? 17 * a : 0) +
      lerp([-35, -29, -10, 20, 47, 71][i - 1], [-20, -9, 4, 10, 14, 30][i - 1], speed) +
      sin(phase) * (6 + 5 * a) +
      bow * (33 - 23 * a) +
      flight * (-8 + 17 * sin(phase)) +
      crouch * 17
    const segment =
        metrics.tail * (spec.tail === 'thin' ? 0.85 : spec.head === 'raccoon' ? 0.79 : 1),
      d = segment * cos(sweep * rad),
      fan = direction === 1 || direction === 5 ? -1 : 1
    p['tail' + i] = add(
      p['tail' + (i - 1)],
      -d * cos(angle * rad),
      d * sin(angle * rad),
      -fan * segment * sin(sweep * rad),
    )
  }
  const joints = screenJoints(p, direction)
  const tracks = spec.motions.find((v) => v.id === action)?.tracks
  let roll = 0
  if (tracks) {
    const facing = cos((direction * PI) / 4) < -0.1 ? -1 : 1
    // Apply local motion to the projected chain. Keep the soles locked when
    // animating an upper-body gesture, and release them for root motion.
    function move(name, origin, accept) {
      if (!tracks[name]) return 0
      const [dx, dy, angle] = offset(tracks[name], t)
      const [cx, cy] = origin,
        a = angle * facing
      for (const [key, v] of Object.entries(joints)) {
        if (!accept.test(key)) continue
        const x = v[0] - cx,
          y = v[1] - cy
        v[0] = cx + x * cos(a) - y * sin(a) + dx * facing * 0.67
        v[1] = cy + x * sin(a) + y * cos(a) + dy * 0.67
      }
      return a
    }
    if (tracks.root) feet.length = 0
    roll += move('root', [0, 0], /.*/)
    roll += move('torso', joints.pelvis, /^(shoulder|skull|ear|nose|elbow|wrist|paw)/)
    roll += move('head', joints.skull, /^(skull|ear|nose)/)
    move('left', joints.wristL, /^(wristL|pawL)$/)
    move('right', joints.wristR, /^(wristR|pawR)$/)
    move('tail', joints.tail0, /^tail/)
  }
  return {
    p,
    feet,
    tilt,
    lean,
    flight,
    crouch,
    action,
    t,
    joints,
    roll,
    crown: offset(tracks?.crown, t),
  }
}
function screenJoints(points, d) {
  const out = Object.fromEntries(Object.entries(points).map(([k, v]) => [k, project(v, d)]))
  // Match the shallower perspective of the head drawing. Separate overlapping
  // profile silhouettes with the same foreshortening in the rig and skin.
  const a = (d * PI) / 4,
    profileWeight = cos(a) ** 4
  for (const sign of [-1, 1])
    for (const end of [false, true]) {
      const v = out[(end ? 'earTip' : 'ear') + (sign === 1 ? 'R' : 'L')]
      const delta = v[2] - out.skull[2]
      v[1] -= delta * (projection - 0.083)
      v[0] -= sign * profileWeight * (end ? 3.9 : 2.05)
    }
  return out
}
function project(point, index) {
  const [x, y, z] = point,
    a = (index * PI) / 4
  return [
    x * cos(a) - z * sin(a),
    -y + projection * (x * sin(a) + z * cos(a)),
    x * sin(a) + z * cos(a),
  ]
}
