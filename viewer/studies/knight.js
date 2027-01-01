function createKnight(surface, env) {
  const { cos, sin, sqrt, abs, round, max, min, floor, PI } = Math
  const side = 384,
    rows = 480
  const center = side / 2,
    base = 236,
    reflectionBase = 366
  const split = (base + reflectionBase) / 2
  const water = 2.8
  const canvas = surface('', side, rows)
  const frame = canvas.createImageData(side, rows)
  const depth = new Float32Array(side * rows)
  const normals = new Float32Array(side * rows * 3)
  const folds = new Float32Array(side * rows)
  const material = new Uint8Array(side * rows)
  const up = [0, 0, 1]
  const add = (a, b, f = 1) => [a[0] + b[0] * f, a[1] + b[1] * f, a[2] + b[2] * f]
  const sub = (a, b) => add(a, b, -1)
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const unit = (a) => {
    const n = 1 / (sqrt(dot(a, a)) || 1)
    return [a[0] * n, a[1] * n, a[2] * n]
  }
  const cross = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a]
  const mix = (a, b, t) => add(a, sub(b, a), t)
  const clamp = (f) => min(1, max(0, f))
  const ease = (f) => clamp(f) ** 2 * (3 - 2 * clamp(f))
  const view = sqrt(1 - projection ** 2)
  let scale, glint
  const screen = ([x, y, z]) => [
    x * scale + center,
    base + (y * projection - z * view) * scale,
    y * view + z * projection,
  ]
  function triangle(a, b, c, mat, start = 0, end = split) {
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      vx = c[0] - a[0],
      vy = c[1] - a[1]
    const det = ux * vy - uy * vx
    if (abs(det) < 0.001) return
    const l = max(0, Math.ceil(min(a[0], b[0], c[0]))),
      r = min(side - 1, floor(max(a[0], b[0], c[0])))
    const top = max(start, Math.ceil(min(a[1], b[1], c[1]))),
      bottom = min(end - 1, floor(max(a[1], b[1], c[1])))
    for (let y = top; y <= bottom; y++)
      for (let x = l; x <= r; x++) {
        const s = ((x - a[0]) * vy - (y - a[1]) * vx) / det
        const t = ((y - a[1]) * ux - (x - a[0]) * uy) / det,
          w = 1 - s - t
        if (min(s, t, w) < -1e-6) continue
        const i = y * side + x,
          z = w * a[2] + s * b[2] + t * c[2]
        if (z <= depth[i]) continue
        depth[i] = z
        material[i] = mat
        if (mat === cloth) folds[i] = w * a[6] + s * b[6] + t * c[6]
        for (let k = 0; k < 3; k++) normals[3 * i + k] = w * a[3 + k] + s * b[3 + k] + t * c[3 + k]
      }
  }
  const steel = 1,
    seam = 2,
    rim = 3,
    cloth = 4,
    brass = 5,
    blade = 6
  function mesh(rows, mat, loop = true) {
    const n = rows[0].length
    const pts = rows.map((row, j) =>
      row.map((p, i) => {
        const u = sub(
          row[loop ? (i + 1) % n : min(n - 1, i + 1)],
          row[loop ? (i + n - 1) % n : max(0, i - 1)],
        )
        const v = sub(rows[min(rows.length - 1, j + 1)][i], rows[max(0, j - 1)][i])
        const normal = unit(cross(u, v))
        const original = screen(p).concat(normal, p[3] || 0)
        const z = 2 * water - p[2]
        const reflection = [
          original[0],
          reflectionBase + (p[1] * projection - z * view) * scale,
          p[1] * view + z * projection,
          ...normal,
          p[3] || 0,
        ]
        return { original, reflection }
      }),
    )
    for (let j = 1; j < pts.length; j++) {
      const a = pts[j - 1],
        b = pts[j]
      for (let i = 0; i < (loop ? n : n - 1); i++) {
        const next = (i + 1) % n
        const color = typeof mat === 'function' ? mat(i, j) : mat
        triangle(a[i].original, a[next].original, b[i].original, color)
        triangle(b[i].original, a[next].original, b[next].original, color)
        triangle(a[i].reflection, a[next].reflection, b[i].reflection, color, split, frame.height)
        triangle(
          b[i].reflection,
          a[next].reflection,
          b[next].reflection,
          color,
          split,
          frame.height,
        )
      }
    }
  }
  const rings = Array.from({ length: 16 }, (_, i) => [cos((i * PI) / 8), sin((i * PI) / 8)])
  function plate(p, q, front, profile, mat = steel) {
    const axis = unit(sub(q, p))
    const across = unit(cross(axis, front)),
      forward = cross(across, axis)
    mesh(
      profile.map(([f, rx, ry = rx, off = 0]) => {
        const o = add(mix(p, q, f), forward, off)
        return rings.map(([xx, yy]) => add(add(o, forward, rx * xx), across, ry * yy))
      }),
      mat,
    )
  }
  function dome(p, front, rx, ry, h, mat = steel) {
    plate(
      add(p, up, -h),
      add(p, up, h),
      front,
      [
        [0, 0.01],
        [0.13, 0.68 * rx, 0.68 * ry],
        [0.44, rx, ry],
        [0.77, 0.85 * rx, 0.85 * ry],
        [0.94, 0.5 * rx, 0.5 * ry],
        [1, 0.01],
      ],
      mat,
    )
  }
  function paint(x, y, strength) {
    const pixels = frame.data
    pixels.fill(0)
    let peak = 0
    glint = null
    for (let i = 0; i < depth.length; i++) {
      const z = depth[i]
      if (z === -Infinity) continue
      const reflected = i >= split * side
      const origin = reflected ? reflectionBase : base
      const elevation = z * projection + ((origin - floor(i / side)) * view) / scale
      if (reflected ? elevation > water : elevation < water) continue
      const mat = material[i],
        k = 4 * i
      const a = normals[i * 3],
        b = normals[i * 3 + 1],
        c = normals[i * 3 + 2]
      const d = (b * view + c * projection < 0 ? -1 : 1) / sqrt(a * a + b * b + c * c || 1)
      const u = a * d,
        v = (c * view - b * projection) * d,
        face = abs((b * view + c * projection) * d)
      const bevel =
        max(z - depth[i - 1], z - depth[i - side], z - depth[i + 1], z - depth[i + side]) > 3
      const edge = bevel && u + v < 0.44
      const light = clamp(0.58 * u + 0.74 * v + 0.34 * face)
      const shine = clamp(0.39 * u + 0.45 * v + 0.8 * face)
      const sun = shine ** 26
      if (mat === steel && i > side * (base - 90 * scale) && i < side * (base - 62 * scale)) {
        const brightness = sun * (0.85 + ((i % side) - center) / side)
        if (brightness > peak) {
          peak = brightness
          glint = [i % side, floor(i / side)]
        }
      }
      const shadow = clamp((face * 0.57 + v * 0.45 + u * 0.16) * 1.3)
      if (mat === cloth) {
        const f = edge
          ? 0.04
          : clamp(0.13 + light * 0.28 + shadow * 0.12 + sun * 0.09 + folds[i] * 0.32)
        pixels[k] = 70 + floor(f * 24) * 8
        pixels[k + 1] = 8 + f * f * 79
        pixels[k + 2] = 28 + f * f * 32
      } else {
        const col = abs(round((x - 320) * 0.071 + 38 + 66 * u * face)) % 158
        const row = max(0, min(44, round(22 + (y - 290) * 0.1 - 42 * v * face)))
        const j = (row * 80 + (col < 80 ? col : 158 - col)) * 4
        const diffuse = 0.1 + shadow * 0.55 + light * 0.19 + face ** 8 * 0.14
        const gain = edge ? 0.24 : mat === seam ? 0.27 : mat === rim ? 1.23 : 1
        const envMix = mat === seam ? 0 : strength * (0.67 - 0.19 * face)
        const fill = diffuse * 216 * (1 - envMix) + sun * 163 + (mat === blade ? 45 : 0)
        const flicker = 8 * (((i * 7) % 11) / 11 - 0.5)
        for (let l = 0; l < 3; l++) {
          const baseColor =
            fill +
            (l === 0 ? -13 : l === 1 ? -5 : 12) +
            (l === 0 ? 37 : l === 1 ? 20 : 5) * clamp(u + 0.3 * v)
          const ambient = env[j + l] * envMix * (0.59 + 0.81 * shadow)
          const trim = mat === rim ? (l === 0 ? 32 : l === 1 ? 12 : -24) : 0
          const gold = mat === brass ? (l === 0 ? 1.42 : l === 1 ? 0.93 : 0.4) : 1
          pixels[k + l] =
            round(((baseColor + trim + ambient + flicker) * gain * gold) / 8) * 8 +
            (edge ? 12 : 0) +
            (bevel && !edge ? (l === 0 ? 153 : l === 1 ? 112 : 70) : 0)
        }
      }
      pixels[k + 3] = 255
    }
    canvas.putImageData(frame, 0, 0)
  }
  let restLead = -1,
    splitStance = -1,
    facing
  let heading, previousX, previousY
  let phase = 0.36,
    drive = 0,
    sprint = 0,
    billow = 0,
    trailAngle = 0,
    lead = 0,
    weight = 0,
    bladePitch = 0.62
  return (player, t, dt, strength, pace, samplePhase) => {
    const { x, y, vx, vy } = player
    scale = pace
    depth.fill(-Infinity)
    const speed = Math.hypot(vx, vy) / pace
    heading ??= (directions.indexOf(player.direction) * PI) / 4
    const follow = (value, target, rate) => value + (target - value) * (1 - Math.exp(-dt * rate))
    if (speed) facing = Math.atan2(vy, vx)
    const turn = (facing ?? heading) - heading
    const steering = Math.atan2(sin(turn), cos(turn))
    const delta = max(-dt * 11, min(dt * 11, follow(0, steering, 14)))
    heading += delta
    lead = follow(lead, 0.65 * clamp(abs(steering)) * Math.sign(steering), 22)
    trailAngle = max(-1.32, min(1.32, trailAngle - delta)) * Math.exp(-dt * 4.8)
    const moving = clamp(speed / 42)
    if (moving < 0.6 && drive >= 0.6) restLead = cos(phase * PI * 2) > 0 ? 1 : -1
    splitStance = follow(splitStance, restLead, 13)
    drive = follow(drive, moving, moving > drive ? 16 : 9)
    sprint = follow(sprint, ease((speed - 46) / 73), speed > 71 ? 13 : 8)
    weight = follow(weight, speed / 120, 6)
    billow = follow(billow, weight, 7)
    const stride = actions.walk.stride + (1.12 * actions.run.stride - actions.walk.stride) * sprint
    if (previousX !== undefined) {
      const distance = Math.hypot(x - previousX, (y - previousY) / projection)
      phase = (phase + distance / (scale * stride)) % 1
    }
    if (samplePhase !== undefined) phase = samplePhase
    previousX = x
    previousY = y
    const F = [cos(heading), sin(heading), 0],
      R = cross(up, F)
    const at = (p, forward, right, z) => add(add(add(p, F, forward), R, right), up, z)
    const wave = phase * PI * 2
    const breath = sin(t * 2.7) * (1 - drive)
    const stance = 0.605 - 0.245 * sprint
    const swing = cos(wave + 0.12) * drive
    const sway = sin(wave + 0.25 * sprint) * drive
    const load = cos(2 * wave - 0.76 - 0.96 * sprint)
    const rise = -(1.4 + 2.85 * sprint) * load * drive
    const rest = sin(t * 1.12) * (1 - drive)
    const hips = (3.4 - 1.6 * sprint) * sway + 1.5 * rest
    const pitch = drive * 0.095 + sprint * 0.21 + 0.18 * (speed / 120 - weight)
    const hip = at(
      [0, 0, 0],
      -2.2 * sprint - 0.7 * drive * load,
      hips,
      52 - 1.45 * drive - 1.9 * sprint + rise,
    )
    const twist =
      (0.17 + 0.115 * sprint) * cos(wave - 0.24) * drive + 0.06 * breath + 0.08 * rest + lead * 0.28
    const chest = add(F, R, twist)
    const roll = 1.45 * sway - 1.4 * lead + 0.9 * rest
    const neck = at(
      hip,
      1.3 + 34 * sin(pitch) + 0.75 * breath + 0.9 * drive * sin(2 * wave - 1),
      -0.42 * hips + lead * 3,
      34 * cos(pitch) + 0.8 * breath - 0.31 * rise + 0.68 * drive * sin(2 * wave - 0.72),
    )
    const contacts = {}
    for (const sign of [-1, 1]) {
      const f = (phase + (sign === 1 ? 0 : 0.5)) % 1
      const flight = clamp((f - stance) / (1 - stance))
      const recovery = sin(PI * flight)
      const off = ease((f - stance + 0.145) / 0.145) * (1 - ease(flight / 0.64))
      const rollUp = off * (0.56 + 0.41 * sprint)
      const flex = (1 - ease(f / 0.08) + ease((flight - 0.74) / 0.26)) * 0.26
      const angle = (flex - rollUp) * drive
      const reach =
        (stance / 2 - f + ease(flight)) * stride - recovery * (3 + 9 * sprint) * cos(PI * flight)
      const lift = recovery * (6 + 10 * sprint) * (1 + 0.22 * cos(PI * flight)) * drive
      const heel = at(
        [0, 0, 0],
        drive * reach + sign * splitStance * 5.2 * (1 - drive),
        sign * (8.8 - drive * (3.45 + 1.6 * sprint)),
        0,
      )
      const toeRise = 10 * sin(angle)
      const ankle = at(heel, 10 * (1 - cos(angle)), 0, 5 + lift + max(0, -toeRise))
      const toe = at(ankle, 10 * cos(angle), sign * 0.55, -3.6 + toeRise)
      const joint = at(hip, sign * swing * 2.45, sign * 5.7, sign * sway * 1.12)
      const line = sub(ankle, joint),
        axis = unit(line)
      const pole = unit(add(F, axis, -dot(F, axis)))
      const knee = add(mix(joint, ankle, 0.5), pole, sqrt(max(0, 24 ** 2 - dot(line, line) * 0.25)))
      if (lift < 0.7) contacts[sign] = screen(at(heel, rollUp * 8 * drive, 0, water))
      dome(ankle, F, 4.7, 4.5, 4.8)
      plate(
        ankle,
        toe,
        up,
        [
          [0, 4.7, 4.5],
          [0.38, 4, 4.8],
          [0.45, 3.8, 4.5],
          [0.8, 3, 4.3],
          [1, 0.1],
        ],
        steel,
      )
      plate(
        ankle,
        knee,
        F,
        [
          [0, 3.9],
          [0.16, 3.4],
          [0.5, 5.5],
          [0.68, 5.2],
          [0.78, 4.3],
          [0.8, 5.3],
          [0.88, 5.1],
          [0.91, 5.8],
          [1, 4.5],
        ],
        (i, j) => (j === 4 || j === 6 ? rim : j === 5 ? seam : steel),
      )
      plate(
        ankle,
        knee,
        F,
        [
          [0.02, 4.4],
          [0.09, 4.5],
          [0.16, 3.6],
        ],
        (i, j) => (j === 1 ? rim : seam),
      )
      dome(knee, F, 5.1, 5, 5.5, seam)
      dome(at(knee, 3, sign * 1.2, 0), F, 3.6, 5.3, 5.1)
      plate(knee, joint, F, [
        [0.06, 5.5],
        [0.23, 5.2],
        [0.76, 6.6],
        [1, 6.2],
      ])
      for (let i = 0; i < 3; i++) {
        const f = 0.48 + i * 0.18
        plate(
          knee,
          joint,
          F,
          [
            [f, 7.7],
            [f + 0.035, 7.7],
            [f + 0.23, 6.5],
          ],
          (n, j) => (j === 1 ? rim : steel),
        )
      }
    }
    plate(hip, neck, chest, [
      [-0.03, 9, 13],
      [0.16, 8, 11],
      [0.35, 7, 10],
      [0.67, 10, 14, 1],
      [0.84, 10, 13, 1],
      [1, 5, 8],
    ])
    for (const h of [0.11, 0.24, 0.34])
      plate(
        hip,
        neck,
        F,
        [
          [h, 9.3, 12],
          [h + 0.035, 9.3, 12],
          [h + 0.15, 8.4, 11],
        ],
        (i, j) => (j === 1 ? rim : steel),
      )
    const cloak = []
    for (let j = 0; j <= 15; j++) {
      const f = j / 15
      const row = []
      const drift =
        sin(t * 3.4 - 5 * f) +
        0.55 * billow * sin(2 * wave - f * 7) +
        0.28 * billow * sin(t * 13 - f * 5)
      const drag = f * (17 + 26 * billow) + f * f * 4 * drift
      const turn = trailAngle * f
      for (let i = 0; i <= 24; i++) {
        const u = (i - 12) / 12
        const fold = 12 * u + f * 3 + 1.3 * f * drift
        const ripple = sin(fold) + 0.37 * cos(21 * u - 5 * f)
        const trail =
          -11.6 + 4 * u * u - drag * cos(turn) + (0.25 + 4 * f) * ripple - 10 * u * (1 - f) * twist
        const corner = 5 + 5 * u * u + 2.7 * ripple
        const lateral =
          u * (10 + 12 * f) - f * (7 - 4 * billow) + f * 5 * sin(t * 2.2 - 5 * f) - drag * sin(turn)
        const down =
          -0.5 -
          1.8 * (1 - u * u) -
          f * (58 - 17 * billow - corner) +
          f * (3 + 3 * billow) * drift -
          f * rise +
          u * roll * (1 - f)
        const point = at(neck, trail, lateral, down)
        point.push(cos(fold) + 0.28 * ripple)
        row.push(point)
      }
      cloak.push(row)
    }
    mesh(cloak, cloth, false)
    plate(
      neck,
      add(neck, up, 8),
      F,
      [
        [-0.36, 8, 10],
        [0.21, 6, 8],
        [0.45, 6.7, 7],
        [1, 5],
      ],
      (i, j) => (j === 2 ? seam : steel),
    )
    const helm = at(
      neck,
      1 + 2 * sprint + 0.55 * drive * sin(2 * wave - 1.58),
      lead * 2.4,
      6 - 0.17 * rise - 0.48 * drive * sin(2 * wave),
    )
    const gaze = add(F, R, lead + 0.12 * sin(t * 1.45) * (1 - drive) - 0.075 * sway)
    const crown = at(
      helm,
      0.7 * sprint + 0.45 * breath + 0.65 * drive * cos(2 * wave - 1.9),
      -0.52 * roll,
      15.4,
    )
    plate(
      helm,
      crown,
      gaze,
      [
        [-0.06, 9.3, 8.2, -1.7],
        [0.02, 9, 7.9, -1.3],
        [0.23, 7.3, 7, -0.7],
        [0.51, 7.7, 7.1],
        [0.72, 7.1, 6.5],
        [0.88, 5.3, 5.1],
        [0.98, 2.7, 2.5],
        [1, 0.05],
      ],
      (i, j) => (j === 1 ? rim : steel),
    )
    plate(
      helm,
      mix(helm, crown, 0.78),
      gaze,
      [
        [0, 5.7, 5.7, 2],
        [0.47, 6.5, 6.8, 3],
        [0.58, 6.6, 6.9, 3],
        [0.7, 6.6, 6.9, 2.8],
        [0.78, 5, 6, 2],
      ],
      (i, j) => (j === 3 ? seam : j === 4 ? rim : steel),
    )
    for (const sign of [-1, 1]) {
      const sword = sign === 1
      const shoulder = at(neck, -12 * sign * twist, sign * 12, -5 - sign * roll)
      const power = -sign * cos(wave - 0.26) * drive
      const drag = -sign * cos(wave - 0.7) * drive
      const upper =
        -0.25 -
        0.12 * drive -
        0.2 * sprint +
        power * (sword ? 0.28 + 0.06 * sprint : 0.4 + 0.28 * sprint) +
        0.08 * breath
      const elbow = at(
        shoulder,
        16.3 * sin(upper),
        sign * (2.3 + 1.1 * sprint + 0.8 * power),
        -16.3 * cos(upper),
      )
      const lower =
        upper + 0.57 + 0.13 * drive + (sword ? 0.49 : 0.72) * sprint + 0.14 * drag - 0.065 * breath
      const fist = at(
        elbow,
        15.1 * sin(lower),
        sign * (sword ? 1.5 + 0.75 * drive : -0.9 - 3.25 * power),
        -15.1 * cos(lower),
      )
      plate(fist, elbow, F, [
        [0, 3.6],
        [0.17, 4],
        [0.22, 3.7],
        [0.65, 5],
        [0.69, 5.9],
        [0.75, 6.3],
        [0.84, 5.9],
        [1, 5.5],
      ])
      dome(fist, F, 4.2, 3.8, 4.8, seam)
      dome(at(fist, 1.1, sign * 1.5, -1), F, 3.7, 3.1, 3.9)
      dome(elbow, F, 5.8, 5.4, 5.2)
      plate(elbow, shoulder, F, [
        [0, 4],
        [0.52, 5.1],
        [0.6, 5.5],
        [1, 6.4],
      ])
      plate(
        elbow,
        shoulder,
        F,
        [
          [0.38, 6.2],
          [0.44, 6.3],
          [0.63, 5.9],
          [0.67, 7.6],
          [0.76, 7],
          [0.8, 8.5],
          [1.08, 8.7],
          [1.28, 7.8],
          [1.44, 4.6],
          [1.48, 0.05],
        ],
        (i, j) => (j === 1 || j === 4 || j === 6 ? rim : j === 3 || j === 5 ? seam : steel),
      )
      dome(at(helm, 0.5, sign * 7.2, 7.5), F, 1.05, 0.72, 1.05, brass)
      if (sword) {
        const guardAngle =
          0.67 + 0.18 * drive + 0.29 * sprint - 0.17 * drive * cos(wave - 0.55) + 0.04 * breath
        bladePitch = follow(bladePitch, guardAngle, 10)
        const axis = unit(
          at([0, 0, 0], sin(bladePitch), 0.34 + 0.1 * sway - 0.15 * lead, -cos(bladePitch)),
        )
        const edge = unit(cross(axis, add(R, F, 0.35)))
        const guard = add(fist, axis, 7)
        plate(
          add(fist, axis, -8),
          guard,
          R,
          [
            [0, 1.45],
            [1, 1.45],
          ],
          seam,
        )
        dome(add(fist, axis, -8), F, 2.2, 2.2, 2.2, brass)
        plate(
          add(guard, edge, -8),
          add(guard, edge, 8),
          R,
          [
            [0, 1.6],
            [0.49, 1.4],
            [1, 1.6],
          ],
          brass,
        )
        for (const s of [-1, 1]) dome(add(guard, edge, s * 8), F, 1.9, 1.9, 1.9, brass)
        plate(
          guard,
          add(guard, axis, 44),
          edge,
          [
            [0, 3, 0.9],
            [0.11, 2.6, 0.8],
            [0.84, 1.8, 0.56],
            [1, 0.02],
          ],
          blade,
        )
      }
    }
    paint(x, y, strength)
    const line = base - round(water * view * scale)
    return {
      image: canvas.canvas,
      center,
      line,
      reflectionLine: line + reflectionBase - base,
      split,
      contacts,
      glint,
      drive,
    }
  }
}
