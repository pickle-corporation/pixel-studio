// Local space: X to screen right, Y up, Z towards the viewer. Units are
// native sprite pixels. The renderer samples these joints for each frame.
const { sin, cos, atan2, asin, hypot, sqrt, max, min, PI } = Math
const TAU = 2 * PI
const clip = (x, l = 0, h = 1) => max(l, min(x, h))
const smooth = (x) => clip(x) ** 2 * (3 - 2 * clip(x))
const ramp = (x, a, b) => smooth((x - a) / (b - a))
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k)
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0)
const unit = (v) => v.map((x) => x / hypot(...v))
const across = (a) => [cos(a), 0, sin(a)]
const back = (a) => [-sin(a), 0, cos(a)]
export const project = ([x, y, z], pitch) => [40 + x, 81 - y * cos(pitch) + z * sin(pitch)]

// Two equal rigid links. Project the bend direction into the plane normal
// to the hip-to-ankle axis, then solve the triangle for the knee.
function bend(a, b, pole, len) {
  const delta = add(b, a, -1),
    axis = unit(delta)
  const normal = unit(add(pole, axis, -dot(pole, axis)))
  return add(add(a, delta, 0.5), normal, sqrt(max(0, len * len - dot(delta, delta) / 4)))
}
function root(route, u) {
  const factor = 1 / (1 + route.depth * u)
  const q = (1 - factor) / (1 - 1 / (1 + route.depth))
  return [
    route.start[0] + route.shift * q - route.bend * sin(q * PI * 1.15),
    route.horizon + (route.start[1] - route.horizon) * factor,
    route.scale * factor,
  ]
}
function stance(route, u, side) {
  const [x, y, s] = root(route, u)
  const pitch = asin(clip((0.405 * s) / route.scale, 0.17, 0.42))
  const [x1, y1] = root(route, u + 0.001)
  const angle = clip(atan2((x1 - x) * sin(pitch), y - y1), -0.55, 0.55)
  // Leave room for the trailing heel as the trail turns across the frame.
  const width = 4.35 + 1.55 * smooth((Math.abs(angle) - 0.19) / 0.19)
  return {
    angle,
    pitch,
    anchor: [x + side * width * s * cos(angle), y + side * width * s * sin(angle) * sin(pitch)],
  }
}

function pose(route, u, cycles) {
  const time = u * cycles,
    t = TAU * time
  const [x, y, s] = root(route, u)
  const { pitch, angle } = stance(route, u, 0)
  const direction = back(angle)
  const twist = cos(t - 0.18)
  const pelvis = angle + 0.13 * twist,
    chest = angle - 0.17 * twist
  const sway = -1.85 * sin(t - 0.13)
  const bob = -1.14 * cos(2 * t - 0.82)
  const hips = [sway, 37.5 + bob, 0]
  const trunk = [sway * 0.8, 55.4 + bob * 0.86, -1.45]
  const limbs = []
  for (const side of [-1, 1]) {
    const phase = (time + 2 + (side === 1 ? 0.5 : 0)) % 1
    const support = 0.595
    const step = u - phase / cycles
    const a = stance(route, step + 0.258 / cycles, side).anchor
    const b = stance(route, step + 1.258 / cycles, side).anchor
    const swing = clip((phase - support) / (1 - support))
    const target = add(a, add(b, a, -1), smooth(swing))
    const lift = 4.9 * sin(PI * (swing + 0.06 * sin(PI * swing))) ** 2
    // Heel contact, flat sole, toe support and recovery. The supporting end
    // of the boot stays planted as the other end rises.
    const roll =
      -0.16 * (1 - ramp(phase, 0, 0.105)) +
      0.88 * ramp(phase, 0.405, 0.68) -
      1.04 * ramp(phase, 0.68, 0.982)
    const base = [(target[0] - x) / s, 0, (target[1] - y) / s / sin(pitch)]
    const along = add([0, sin(roll), 0], direction, cos(roll))
    const center = add(base, add(along, direction, -1), roll > 0 ? 4 : -4)
    center[1] += lift
    const heel = add(center, along, 4),
      toe = add(center, along, -4)
    const ankle = add(add(center, along, 1.4), [0, 3.55, 0])
    const hip = add(hips, across(pelvis), side * 4.65)
    hip[1] += side * 0.5 * sin(t)
    const knee = bend(hip, ankle, add([0, 0, 0], direction, -1), 18.3)
    // Arm swing opposes the ipsilateral leg. The loaded arm travels in a
    // shorter arc; the free elbow folds as the wrist passes the belt.
    const shoulder = add(trunk, across(chest), side * 10)
    shoulder[1] -= side * 0.86 * sin(t - 0.22)
    const drive = -side * cos(t - 0.26)
    const upper = drive * (side < 0 ? 0.52 : 0.22) + 0.14
    const lower = upper - (side < 0 ? 0.46 : 0.39) - 0.06 * (1 - drive)
    const arm = (joint, theta, out, len) => {
      const d = sqrt(len * len - out * out)
      return add(add(add(joint, across(angle), side * out), direction, d * sin(theta)), [
        0,
        -d * cos(theta),
        0,
      ])
    }
    const elbow = arm(shoulder, upper, side < 0 ? 3.55 : 2.55, 11.4)
    const hand = arm(elbow, lower, side < 0 ? 0.25 : 2.7, 10.8)
    limbs.push({
      side,
      phase,
      contact: phase < support,
      roll,
      hip,
      knee,
      ankle,
      heel,
      toe,
      shoulder,
      elbow,
      hand,
      drive,
    })
  }
  return { t, pitch, angle, hips, trunk, pelvis, chest, limbs }
}

export function locomotion(route) {
  const count = route.cycles * 32,
    cycles = Math.round((route.cycles * 13) / 11)
  const motion = []
  // Integrate an independent damped pendulum from the wrist acceleration.
  // A warmup cycle removes the start-up transient at frame zero.
  const dt = 0.035,
    pend = [0, 0],
    speed = [0, 0]
  let last, velocity
  for (let i = -Math.ceil(count / cycles); i < count; i++) {
    const m = pose(route, i / count, cycles)
    const time = m.t
    const hand = m.limbs[1].hand

    const delta = last ? add(hand, last, -1) : [0, 0, 0]
    for (let j = 0; j < 2; j++) {
      const axis = j === 0 ? 0 : 2
      const force = velocity ? (delta[axis] - velocity[axis]) / (dt * dt) : 0
      speed[j] += (-0.62 * force - 57 * pend[j] - 7.5 * speed[j]) * dt
      pend[j] = clip(pend[j] + speed[j] * dt, -2.8, 2.8)
    }
    last = hand
    velocity = delta
    if (i < 0) continue
    const dx = 1.15 + pend[0],
      dz = pend[1]
    m.lamp = add(hand, [dx, -sqrt(100 - dx * dx - dz * dz), dz])
    m.scarf = 1.75 * sin(time * 2 - 0.92) + 0.95 * sin(time - 1.6)
    m.hem = 1.35 * sin(time - 0.85)
    motion.push(m)
  }
  return motion
}
