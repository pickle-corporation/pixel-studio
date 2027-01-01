import { projection } from '../motion.mjs'
import { mix, mammals } from './brief.mjs'
import { animalPose } from './animal-rig.mjs'
import { cel } from './cel.mjs'
const { cos, sin, PI, hypot, max, min, abs, floor, atan2 } = Math,
  tau = 2 * PI,
  rad = PI / 180
const clamp = (x) => max(0, min(1, x)),
  smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const ramp = (t, a, b) => smooth((t - a) / (b - a)),
  lerp = (a, b, t) => a + (b - a) * t
const mix2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]
export function usesArticulatedRig(spec) {
  return (
    spec.form === 'biped' &&
    (mammals.includes(spec.head) || spec.head === 'human') &&
    !spec.replace.length &&
    !spec.motions.some((m) => m.tracks.wing) &&
    spec.wings === 'none' &&
    spec.crest === 'none' &&
    !spec.parts.some((p) => p.at === 'wing')
  )
}
export function paintAnimal(spec, d, action, t, stride, cell, pivot) {
  const m = animalPose(spec, action, t, d, stride)
  const { c, resolve, path, line, oval, snap } = cel(cell, pivot)
  const { lean, tilt, flight, p: points, joints: P } = m,
    phase = t * tau,
    run = action === 'run',
    walk = action === 'walk',
    speed = run ? 1 : walk ? 0.48 : 0
  const facing = cos((d * PI) / 4) < -0.1 ? -1 : 1,
    side = abs(cos((d * PI) / 4)),
    rear = d >= 5,
    profile = side > 0.98
  const near = facing === 1 ? 'R' : 'L',
    far = near === 'L' ? 'R' : 'L'
  // Match the approved pilot's warm colour ramp, then derive the other
  // materials independently so a scarf cannot recolour fur or eyes.
  const classic = ['#ea7431', '#dc642a'].includes(spec.fur)
  const base = classic ? '#f3671e' : spec.fur
  const outfit = spec.coat
  const cloth = spec.accent
  const iris = spec.eyes
  const outline = '#1b1024',
    plum = '#40162b',
    dark = '#271631',
    wine = classic ? '#822537' : mix(base, plum, 0.67),
    brick = classic ? '#ac3522' : mix(base, plum, 0.49),
    rust = classic ? '#cf4319' : mix(base, plum, 0.24),
    fox = base,
    fire = classic ? '#ff9c32' : mix(base, '#fff5ce', 0.36),
    sun = classic ? '#ffe478' : mix(base, '#fff8cb', 0.72),
    white = '#ffefbc',
    cream = '#ffda96',
    sand = '#e69a6b',
    purple = '#945268'
  const navy = mix(outfit, outline, 0.52),
    blue = outfit,
    denim = mix(outfit, '#d9e3ff', 0.28),
    stitch = mix(outfit, '#fff9e2', 0.57),
    shade = '#121127',
    hide = '#622334',
    tan = '#ab4730',
    light = '#e77c3e',
    metal = '#d68125',
    brass = '#ffb73a',
    glint = '#fff69f',
    spruce = mix(cloth, shade, 0.67),
    sea = mix(cloth, dark, 0.38),
    lagoon = cloth,
    turq = mix(cloth, '#eefcff', 0.22),
    aqua = mix(cloth, '#fcfff2', 0.54)
  function at(x, y, a = 0, sx = 1, sy = 1) {
    c.save()
    c.translate(x, y)
    if (a) c.rotate(a)
    c.scale(sx, sy)
  }
  const done = () => c.restore()
  const dot = (x, y, r, col, edge, w) => oval(x, y, r, r, col, edge, w)
  function rivet(x, y, r) {
    dot(x, y, r, metal, plum, 0.68)
    dot(x + 0.08, y + 0.12, r * 0.67, hide)
    line([x - r * 0.79, y, x - r * 0.62, y - r * 0.6, x + 0.22 * r, y - r * 0.82], glint, 0.51)
    dot(x, y, 0.27 * r, brass)
  }
  const link = (u, v) => {
    const a = P[u],
      b = P[v],
      dx = b[0] - a[0],
      dy = b[1] - a[1]
    at(a[0], a[1], atan2(-dx, dy))
    return hypot(dx, dy)
  }
  const point = (k) => P[k].slice(0, 2)
  const view = profile ? 'side' : rear ? 'rear' : side > 0.1 ? 'diagonal' : 'front'
  const palette = { ink: outline, cream, gold: brass, fur: fox, coat: outfit, accent: cloth, eyes: iris }
  function applique(name, joint, angle = 0) {
    for (const a of spec.parts) {
      if (
        a.at !== name ||
        (a.views && !a.views.includes(view)) ||
        (a.actions && !a.actions.includes(action)) ||
        (a.blink && close > 0.6)
      )
        continue
      at(joint[0], joint[1], angle, facing * 0.67, 0.67)
      c.layer(4)
      c.rotate((a.swing ?? 0) * sin(phase - (a.delay ?? 0)))
      const f = palette[a.fill] ?? a.fill,
        o = palette[a.stroke] ?? a.stroke
      if (a.shape.length === 4) oval(...a.shape, f, o, 2)
      else path(a.shape, f, o, 2)
      done()
    }
  }
  function ear(k) {
    const [x, y] = P['ear' + k],
      tip = P['earTip' + k],
      dx = tip[0] - x,
      dy = tip[1] - y
    const fore = k === near,
      full = side < 0.15,
      away = !fore && !full
    const mirror = full ? (k === 'R' ? 1 : -1) : profile ? facing : fore ? facing : -facing
    const width = full ? 1 : profile ? (fore ? 0.85 : 0.67) : fore ? 1.03 : 0.78
    const lightEdge = away ? fire : sun,
      inner = full ? 1 : profile ? (fore ? 0.49 : 0) : fore ? 1 : 0.64
    at(x, y, atan2(dx, -dy), mirror * width, hypot(dx, dy) / 15)
    if (spec.ears === 'round') {
      oval(0.04, -6.29, 5.4, 7.8, fire, outline, 1.4)
      oval(0.11, -5.97, 4.2, 6.47, dark)
      if (!rear && inner > 0) oval(0.16, -5.49, 3.2 * inner, 4.61, sand)
      done()
      return
    }
    if (spec.ears === 'long') {
      path('M-3.1 2 Q-6.82 -10.71 -.9 -14.8 Q3.95 -16.01 4.1 -9 Q4.7 -3.2 2.25 1.5Z', fox, outline, 1.19)
      path('M-3 -1 Q-4.9 -10.62 -.2 -13.1 Q2.91 -12.64 2.46 -6.11 L.81 -.1Z', rear ? rust : '#c57376')
      if (!rear) line([-0.63, -11.8, -1.35, -8, -0.89, -3.75], '#ffbb9b', 1.72)
      line([-3.39, -1, -3.92, -7, -2.62, -12.1, -0.81, -14.32], white, 0.83)
      done()
      return
    }
    const shell =
      'M-5.74 3.35 Q-7.92 -4.46 -1.14 -14.46 Q-.36 -15.68 .71 -14.57 Q5.41 -9.83 6.38 -2.94 L5.82 3.82 Z'
    path(shell, brick, outline, 1.12)
    path(
      'M-5.69 -.4 Q-6.02 -6.86 -1.01 -14.23 Q-.37 -15.2 .44 -14.25 Q5.25 -8.37 5.94 -2.8 L4.49 -.1 L-3.54 2Z',
      dark,
    )
    path('M-5.33 -2 Q-5.17 -8 -.32 -14.16 Q-2.27 -9.86 -2.49 -5.51 L-1.46 -6.78 L-2.47 -3.1Z', '#503049')
    if (!rear && inner > 0) {
      const open = inner * (1 - 0.055 * sin(phase + (fore ? 1 : -1)))
      at((1 - open) * 4.84, 0, 0, open, 1)
      path('M-5.47 .58 Q-5.32 -6.86 -.22 -12.64 Q4.01 -8.8 5.32 -1.63 L4.58 2.45 Z', rust)
      path('M-4.24 -.27 Q-4.68 -4.73 -.09 -11.58 Q2.83 -8.62 4.77 -2.84 L2.63 1.38 Z', '#692238')
      path(
        'M-3.92 -1.05 Q-4.1 -5.21 -.09 -10.97 L.51 -8.46 L1.19 -8.82 L1.74 -6.46 L3.7 -3.41 L1.58 -4.21 L2.6 -.99 Z',
        away ? '#d07857' : '#ef936c',
      )
      path(
        [-4.48, -0.64, -3.45, -6.66, -3.11, -4.58, -1.45, -8.44, -1.52, -6.39, -0.72, -7.12, 0.15, -4.96, 2.77, -2.61, 1.46, -2.88, 3.98, 0.58, -1.32, 1.71],
        away ? sand : cream,
      )
      path(
        [-3.82, -1.07, -2.48, -4.47, -2.49, -2.91, -1.61, -5.75, -0.53, -3.02, 1.59, -1.27, 0.14, -1.56, 1.62, 0.02, -2.69, 0.75],
        away ? cream : white,
      )
      done()
    } else {
      path(
        [-5.27, -1.91, -3.96, -6.15, -3.68, -4.08, -1.41, -6.89, -1.69, -5.02, 1.48, -7.09, 1, -5.38, 4, -7.41, 5.78, -2.07, 2.9, 1.47, -3.62, 1.18],
        plum,
      )
      path(
        [-5.3, -1.73, -3.83, -4.41, -3.9, -2.87, -1.21, -4.24, -1.27, -2.59, 2.23, -4.9, 1.68, -3.15, 4.52, -5.15, 5.87, -1.16, 4.47, 1.84, -2.79, 1.84],
        rust,
      )
      path(
        [-4, -0.79, -2.83, -2.59, -2.73, -1.17, 0.82, -2.68, 0.22, -0.93, 4.1, -3.13, 5.25, 0.84, -1.82, 1.66],
        fox,
      )
    }
    path(
      [-5.81, 0.94, -5.91, -3.71, -4.89, -2.47, -4.11, -4.02, -4.06, -1.48, -2.19, -2.55, -2.41, -0.89, 0.94, 0.87, -3.99, 2.92],
      fox,
    )
    line(
      [-5.8, -1.04, -5.73, -4.55, -4.28, -8.81, -2.33, -12.43, -0.86, -14.5, -0.21, -14.87, 0.55, -14.36],
      lightEdge,
      0.58,
    )
    line([0.48, -14.3, 2.71, -11.34, 4.29, -8.28], light, 0.48)
    done()
  }
  function lens(x, y, scale, rot = 0) {
    at(x, y, rot, scale, 1)
    oval(-0.45, 0.4, 4.35, 3.18, hide, outline, 1.12)
    oval(-0.16, 0.5, 3.98, 2.92, metal, plum, 0.58)
    oval(0.18, 0.37, 3.7, 2.4, brass)
    path([-3.4, 0.9, -2.1, 2.2, 0.25, 2.55, 2.6, 1.65, 1.3, 2.68, -1, 2.88, -2.7, 2.36], metal)
    oval(0.16, -0.51, 3.55, 2.45, brass, hide, 0.52)
    oval(0.38, -0.55, 2.98, 1.94, spruce, plum, 0.52)
    oval(0.68, -0.58, 2.39, 1.52, '#008899')
    path([-0.78, 0.73, -1.64, 0.15, -0.2, -1.53, 1.48, -1.61, 0.14, -0.38, 1.18, -0.34, 0.4, 0.44], turq)
    path([1.13, -1.86, 2.25, -1.2, 1.57, -0.1, 0.64, -0.51], aqua)
    line([-0.94, -1.21, 0.38, -1.39, 0.11, -0.68], white, 0.67)
    line([-3.6, 0.37, -3.28, -1.4, -2, -2.47, -0.17, -2.91, 1.41, -2.6], glint, 0.57)
    line([-2.03, 1.68, -0.53, 1.9, 0.94, 1.71], sun, 0.39)
    done()
  }
  function fringe(x, y, k) {
    at(x, y, 0.048 * sin(phase - 0.8) + speed * 0.04, k, k)
    path(
      'M-1 -1 Q3 -3.2 4.2 -6 L4.6 -3.9 L6.9 -5.3 Q6.4 -3.3 4.6 -2.5 Q9.5 -2.9 11.1 .65 L9 -.1 Q11.9 3.9 15.1 1.65 Q13.2 5.2 9.6 4.1 L10.2 5.5 L8.6 4.9 Q9.1 6.9 7.8 7.9 Q7.6 4 3.9 2.4 L1.5 1 Z',
      wine,
      outline,
      0.9,
    )
    path(
      'M0 -1.5 L3.7 -4.1 L2.9 -2.9 L6.1 -4.2 L4.3 -2 L8.6 -1.8 L10.4 .1 L8.1 -.9 Q11.6 3.9 14.8 1.8 Q12.8 4.1 10.1 3.1 L7.8 1.1 L8.7 2.9 L4.5 .4 L2.6 .8 Z',
      fox,
    )
    path([0, -1.7, 2.6, -2.8, 4.27, -5.74, 4.3, -3.8, 6.65, -5.15, 5.25, -3.02, 2.38, -1.66], sun)
    path([4.3, -2.2, 7, -2.42, 9.3, -1.26, 6.33, -1.62, 8, -0.6], fire)
    line([10.5, 2.38, 12.7, 2.93, 15, 1.7], sun, 0.45)
    path([4.8, 0.83, 7, 1.58, 8.7, 4.3, 6.3, 2.42], rust)
    done()
  }
  // Pupil direction is in head space. Only the lid shape is mirrored.
  const close =
    action === 'bow' ? ramp(t, 0.2, 0.3) * ramp(t, 0.8, 0.7) : action === 'idle' && t === 0.625 ? 1 : 0
  const look = profile ? 0.96 : side * 0.97
  const aimY = 0.16 + 0.18 * flight + 0.14 * m.crouch + 0.08 * speed
  function eye(x, y, sx, flip = 1) {
    c.save()
    c.layer(4)
    const u = -0.13 + look * flip + 0.095 * (1 - side),
      v = aimY + 0.27 * close
    const brow = 0.25 * speed + close * 0.14
    at(x, y, 0, sx * flip, 1)
    path(
      [
        -2.8,
        -2.98,
        -1.28,
        -3.69,
        0.06,
        -3.55,
        2.38,
        -2.87 + brow,
        2.14,
        -2.41 + brow,
        -0.55,
        -3.03,
        -1.43,
        -3.09,
      ],
      plum,
    )
    const lid = 0.95 + 0.26 * close
    const top = (x) => lerp(x, lid, close)
    const edge = [-2.67, top(-0.99), -1.42, top(-1.85), 0.43, top(-1.95), 1.6, top(-1.64), 2.27, top(-0.75)]
    if (close < 0.84) {
      const b = 1.98 - 0.6 * close
      path([...edge, 2.08, b - 0.61, 1.35, b + 0.19, -0.19, b + 0.14, -1.69, b - 0.45, -2.39, b - 1.39], plum)
      const aperture = [
        -2.33,
        top(-0.64),
        -1.35,
        top(-1.23),
        0.24,
        top(-1.33),
        1.4,
        top(-1.12),
        1.93,
        top(-0.53),
        1.86,
        b - 0.68,
        1.25,
        b - 0.17,
        -0.16,
        b - 0.13,
        -1.52,
        b - 0.69,
      ]
      c.save()
      path(aperture, '#fff2cd')
      c.clip(aperture)
      path([-3, -2.03, 2.44, -1.84, 2.11, -0.19, 0.25, -0.68, -2.61, -0.23], '#d6b7a3')
      oval(u, v, 1.45, 1.91, mix(iris, shade, 0.55), shade, 0.34)
      oval(u, v + 0.6, 1.23, 1.14, iris)
      oval(u, v + 0.96, 0.98, 0.71, mix(iris, '#feffdf', 0.39))
      oval(u, v - 0.3, 0.93, 1.34, shade)
      const sunX = flip * facing
      if (close < 0.23) {
        // A crisp catchlight survives reduction to a four-pixel iris.
        const [lx, ly] = snap(u - 0.43 * sunX, v - 0.47)
        dot(lx, ly, 0.55, '#fffef2')
      }
      dot(u + 0.59 * sunX, v + 0.83, 0.24, '#95fff4')
      c.restore()
      path(
        [
          -3.95,
          top(-1.25) - 0.25,
          -2.51,
          top(-1.38),
          -1.52,
          top(-2.01),
          0.31,
          top(-2.13),
          1.73,
          top(-1.82),
          2.37,
          top(-0.86),
          2.17,
          top(-0.16),
          1.3,
          top(-1.03),
          0.05,
          top(-1.21),
          -1.19,
          top(-1.11),
          -2.18,
          top(-0.42),
          -1.7,
          0.98,
          -2.89,
          top(-0.37),
        ],
        outline,
      )
    } else {
      path(
        [-3.75, -0.09, -2.52, 0.04, -1.45, 0.78, -0.29, 1.06, 1.19, 0.87, 2.19, 0.41, 1.58, 1.28, 0.14, 1.77, -1.42, 1.54, -2.54, 0.87],
        outline,
      )
    }
    done()
    c.restore()
  }
  function markings(x, y, scale) {
    at(x, y, 0, scale, 1)
    if (spec.head === 'panda') {
      path([-6, -1, -5, -4, -1, -5, 2, -3, 3, 2, 2, 4, -3, 3, -5, 4, -4, 1], white)
      path([-4, -2, 1, -1, 1, 1, -2, 4, -2, 1], wine)
    } else if (spec.head === 'raccoon') {
      path('M-6 -1 Q-1 -4.8 3.2 -1 L3.7 2 Q-.5 5.2 -4.2 2.8 L-6 3.6 L-5 1Z', dark)
      line([-5, -1.37, -2, -2.62, 0.28, -2.73, 2.52, -2.03], white, 1.3)
    } else if (spec.head === 'cat') {
      path([-7, -1.8, -3, 0.5, -6.8, -0.4, -5.7, 1.2, -3.3, 1.7, -6.75, 2.2], wine)
      line([-3.5, 3.8, -8, 3.2], cream, 0.57)
      line([-3, 4.6, -7.7, 5.3], white, 0.6)
    } else if (spec.head === 'wolf') {
      path([-6, -2.8, -2, -2, 2, -1.24, 2.8, 2.54, -1.3, 3.01, -4, 2.15, -3, 1.39], cream)
      path([-5, -3.45, 2, -2.12, -0.1, -0.66, -4.8, -2.1], wine)
    }
    done()
  }
  function compactHead() {
    const bunny = spec.head === 'rabbit'
    oval(0.3, -0.17, 12.6, 9.82, brick, outline, 1.4)
    oval(1, -1.29, 11.44, 8.6, fox)
    path([-11, -2, -8, -7, 0, -9, 4, -8, -2, -6, -5, -3, -5, -5], fire)
    if (!bunny) path([-8, -2, -14, 1, -11, 2, -13, 4, -6, 6, -3, 3], rust, outline, 0.84)
    path('M-8 3 Q-3 3 2 4 L9 3 L13 3 Q15.5 6 11 8 Q4 11 -3 8 Z', sand, outline, 0.85)
    path('M-6 4 Q3 5 7 3.45 Q12 1 14 4 Q15 7 10 7.24 Q4 10 -6 4Z', white)
    markings(6.7, 0.74, 1)
    eye(6.7, 0.74, 1)
    path([10.88, 2.83, 14.18, 2.69, 13.63, 4.56, 12.4, 4.9], bunny ? '#e26f79' : outline, plum, 0.64)
    line([12.59, 4.51, 11.93, 5.94, 10.05, 6.18, 8.4, 5.44], plum, 0.56)
    fringe(-1.85, -8, 0.77)
  }
  function humanHead() {
    const hair = spec.hair,
      low = mix(hair, outline, 0.47),
      high = mix(hair, cream, 0.33)
    const turn = side * (profile ? 7 : 4.7),
      wind = sin(phase - 0.61) * 1.5 + speed * 3
    const flow = -13 - wind
    path(
      [-10, -7, 4, -9, 10, -4, 11, 6, 9, 10, -3, 8, flow, 10, flow + 2, 5, flow - 2, 6, -13, 1],
      low,
      outline,
      1.25,
    )
    oval(-1, -1.7, 12.76, 11.44, hair, outline, 1.38)
    path([-12, -2, -11, -7, -6, -12, 1, -13, 6, -11, -2, -10, -6, -6, -6, -9], high)
    if (!rear) {
      const edge = profile ? 12.4 : 10.91
      path(
        [
          -10,
          -5,
          9,
          -7,
          edge,
          -1,
          edge,
          2,
          edge + 0.88,
          3.8,
          edge,
          4.27,
          edge - 1.42,
          8,
          turn,
          10.33,
          -7,
          7,
          -10,
          3,
        ],
        rust,
        outline,
        0.95,
      )
      path(
        [
          -7,
          -5,
          8,
          -6,
          edge - 0.21,
          0.95,
          edge + 0.33,
          3.61,
          edge - 0.47,
          4.12,
          edge - 1.66,
          7.44,
          turn,
          9.43,
          -4,
          6,
        ],
        fox,
      )
      path([turn, 0.4, turn + 2, 3.32, turn, 4.46, turn - 1.36, 3.34], fire)
      line([turn - 1.64, 6.18, turn + 0.23, 6.76, turn + 1.98, 6.08], plum, 0.52)
      for (const s of profile ? [-1] : [-1, 1]) {
        const x = profile ? 7.31 : turn + s * (4.97 - 1.75 * side)
        eye(x, 1.15, 1.02 - (s > 0 ? side * 0.36 : 0), -s)
        line([x + s, 4.33, x + s * 2.82, 3.85], mix(fox, '#fb5448', 0.53), 1)
      }
      c.layer(3)
      const part = turn - 1.91
      path(
        [
          -11,
          -5,
          -6,
          -10,
          3,
          -11,
          11,
          -7,
          13,
          -1,
          7,
          -4,
          part + 3,
          -6,
          part + 3,
          -3,
          part,
          -5,
          -4,
          -1,
          -5,
          -3,
          -9,
          1,
          -10,
          6,
          -13,
          4,
        ],
        hair,
        outline,
        0.88,
      )
      path([-12, -4, -7, -9, 0, -10, -6, -6, -6, -4, -9, -3, -11, 2], high)
      if (profile) {
        oval(-0.6, 2.1, 2.38, 3, fox, brick, 0.91)
        path([-11, -5, 2, -9, 4, -6, -1, -3, -4, 3, -3, 6, -8, 3, -8, 5, -12, 4], hair)
        line([-9, -3, -4, -5, 0, -8], high, 0.88)
        rivet(-0.44, 4.42, 1.08)
      }
    } else {
      path([-11, -3, -6, -8, -7, -5, 1, -8, 9, -5, 3, -5, -2, 0, -2, -3, -10, 0], high)
      line([-9, 2, -5, 5, 1, 6, 7, 3], low, 1.05)
    }
    if (spec.goggles) {
      line([-12, -5, 0, -6, 11, -5], hide, 2.87)
      if (!rear) {
        lens(turn - 4.1, -6, 0.96, -0.09)
        lens(turn + 4, -5.7, 1 - side * 0.4, 0.26)
      } else rivet(0, -6, 1.58)
    }
  }
  function boots(k) {
    const front = k === near
    const L = link('hip' + k, 'knee' + k)
    c.scale(facing, max(0.32, L / 16.5))
    path('M-4 -1 Q-6 7 -3.7 16 L3.7 17 Q5.6 6 4 -1Z', navy, outline, 1.22)
    path([-3.96, 1, 0.53, 1, 1.2, 9, -2.36, 15, -3.87, 10], front ? blue : shade)
    line([-3.46, 1, -4, 7, -3.17, 11], denim, 0.87)
    done()
    const h = link('knee' + k, 'toe' + k)
    c.scale(facing, max(0.28, h / 23))
    path('M-4 -1 Q-5 5 -3 13 L-2.69 22 L2.37 23 L2.43 16 L4 4 L3 -1Z', hide, outline, 1.2)
    path([-3.8, 1, 2.1, 1, 0.3, 13, -2, 20, -2.9, 8], front ? tan : plum)
    path([-4.4, -1, 4.36, -1, 4.46, 4, 0, 6, -4.21, 4.61], navy, outline, 0.9)
    line([-4, 0.02, -0.64, 1.05, 3.7, 0.1], brass, 0.84)
    line([-3.1, 8, -2.18, 16, -2.1, 20], light, 0.73)
    line([-2.3, 18.3, 2.31, 17], dark, 1.37)
    rivet(-0.23, 17.74, 1.14)
    done()
    const [x, y] = P['toe' + k],
      [u, v] = P['tip' + k]
    at(x, y, 0, facing, 1)
    const w = 3.67 + side * 4.25,
      e = v - y
    path([-3, -3, 1, -3, w - 0.5, e - 2, w, e + 0.7, w - 1, e + 2, -2.89, 1.93], hide, outline, 1.08)
    path([-0.8, -2, w - 0.98, e - 1.73, w - 0.19, e, w - 2, e + 0.2], tan)
    line([-3, 1, 0, 1.3, w - 1, e + 1.19], dark, 1.33)
    line([w - 3, e - 1.36, w - 1, e - 0.95], light, 0.63)
    done()
  }
  function headdress() {
    c.layer(4)
    const dir = rear ? -1 : 1,
      sway = sin(phase - 0.4) * 1.24
    if (spec.hat === 'cap') {
      path('M-12 -6 Q-9 -16 -3 -15 L6 -15 Q12 -13 12 -6 L5 -4 L-6 -4Z', navy, outline, 1.22)
      path([-11, -6, -7, -13, 1, -14, 5, -12, 1, -10, 5, -7, -3, -6], blue)
      line([-10, -8, -7, -13, -1, -14], stitch, 0.92)
      at(0, 0, 0, dir, 1)
      path([-9, -7, 9, -7, 13 + side * 5, -5, 13 + side * 4, -3, 5, -4, -9, -5], hide, outline, 0.84)
      line([-8, -6, 7, -6, 13 + side * 4, -4], tan, 0.88)
      rivet(4, -9, 1.64)
      done()
    } else if (spec.hat === 'wizard') {
      const tip = -17 - 4 * speed + sway
      path([-12, -8, -5, -18, -9, -21, tip, -18, -9, -25, 0.5, -24, 8, -14, 11, -6], navy, outline, 1.35)
      path([-11, -8, -4, -18, -7, -22, tip + 3, -19, -7, -24, 0, -23, 2, -18, -0.3, -17, 4, -11], blue)
      line([tip, -18, -9, -25, 0.5, -24, 5, -18], stitch, 0.79)
      dot(tip, -17, 1.46, brass, plum)
      path([-11, -11, 9, -13, 11, -8, -11, -7], cloth, outline, 0.86)
      path('M-22 -5 Q-17 -10 3 -10 Q18 -10 19 -6 Q4 -3 -6 -5 L-15 -4Z', blue, outline, 1.13)
      line([-21, -5, -13, -8, 1, -9.6, 13, -8.6], denim, 0.84)
      rivet(5, -11, 2)
    } else if (spec.hat === 'hood') {
      path('M-14 3 Q-18 -9 -6 -14 L0 -17 Q16 -13 13 -1 L8 -6 L0 -9 L-9 -4 L-11 5Z', blue, outline, 1.02)
      line([-13, 1, -13, -6, -9, -11, -1, -15], denim, 1.17)
      if (rear) path([-13, -4, 0, -12, 12, -5, 11, 4, 0, 9, -12, 5], navy)
    }
  }
  function panels() {
    const [x, y] = P.pelvis
    const drift = sin(phase - 0.67) * 2
    at(x, y, 0, facing, 1)
    if (spec.outfit === 'coat') {
      const hem = -10 - 16 * speed * side - 6 * flight + drift
      path(
        [-7, -11, 6, -10, 11, 6, 7, 10, -4, 12, hem, 14, hem + 1, 10, hem - 4, 9, -9, -3],
        navy,
        outline,
        1.26,
      )
      path([-6, -8, 1, -8, -2, 6, hem + 2, 11, hem + 4, 7, hem - 1, 8], blue)
      line([hem + 3, 11, -4, 9, 5, 8, 9, 6], brass, 0.94)
      line([hem + 4, 9, -6, -3, -5, -6], denim, 0.84)
    } else if (spec.outfit === 'tunic') {
      path([-7, -5, 7, -6, 11, 5, 2, 9, -3, 6, -12, 8], blue, outline, 1.1)
      line([-10, 6, -4, 4, 3, 7, 9, 4], stitch, 0.95)
    }
    done()
  }
  function plate() {
    const [x, y] = P.shoulders
    at(x, y, -lean * rad * facing * side, facing, 1)
    path([-10, -2, 0, 1, 9, -1, 8, 7, 1, 12, -6, 9], denim, outline, 1.1)
    path([-9, 0, 0, 4, 7, 1, 6, 6, 1, 10, -6, 7], navy)
    line([-9, -1, 0, 3, 8, 0], brass, 1.45)
    path([0, 2, 4, 4, 1, 9, -3, 4], metal, plum, 0.6)
    dot(0, 4, 1, glint)
    done()
  }

  function profileHead() {
    if (spec.head === 'cat' || spec.head === 'rabbit' || spec.head === 'raccoon' || spec.head === 'panda')
      compactHead()
    else {
      path(
        'M-8 -4.58 Q-2 -9 6 -6.4 Q11 -5 12.5 -.8 L13 1.8 L17.9 3.1 L17.6 4.93 L16 6.65 L12.6 7.92 L7 8.6 L5.8 9.27 L3.6 8.4 L-3.1 8.38 L-2.31 7.83 L-7.9 8.86 L-7.2 7.39 L-10.5 7.63 L-8.51 5.72 L-12.4 4.38 L-9.78 3.75 L-11.81 2.48 L-8.54 1.95 L-11.43 .56 L-7.52 .18 L-9.98 -2.45 L-6.21 -2.2 Z',
        wine,
        outline,
        1.03,
      )
      path(
        'M-7 -4 L3 -7 L9 -4 L11.8 -1.47 L12.7 2.55 L16.74 3.27 L11.2 6.8 L2 7.63 L-5.8 5.91 L-9.94 7.27 L-7 4.96 L-11.86 4.5 L-9 3 L-11.29 2.6 L-8.3 2.02 L-10.67 .89 L-6.42 .3 L-9.7 -2.16 L-6.2 -1.69 Z',
        rust,
      )
      path(
        [-5, 1.6, -1.29, -3.9, 6.6, -5.4, 10.48, -2.4, 11.46, 0.52, 11.9, 2.91, 12.9, 3.1, 10.1, 4.51, 3, 4.67, -4.9, 3],
        fox,
      )
      path([-6.5, 3.45, -2.8, 1.73, 1.59, 2.42, -0.33, 2.54, 4.9, 4.11, 1, 5.94, -4, 4.54], fire)
      path([-9.7, -2.2, -7.14, -1.65, -5.52, -2, -7.6, -0.89, -9.2, -1.33, -8.91, -0.6], sun)
      path([-11.2, 0.57, -7.3, 0.14, -9.83, 1.27], sun)
      path([-12.29, 4.37, -9.6, 3.43, -7.01, 3.64, -9.7, 4.28, -8.13, 4.42, -10.7, 4.99], sun)
      path(
        [-5, 3.27, -2.6, 2.5, 2.4, 3.11, 6, 4.04, 12.2, 2.75, 16.3, 3.06, 17.94, 4.7, 16.27, 6.56, 13.7, 7.37, 8.01, 8.29, 5.9, 8.9, 3.32, 8.11, -1.2, 8.1, -0.51, 7.51, -4.5, 7.38, -2.7, 6.34, -5.67, 6.4, -4.28, 5.41, -6.66, 4.21],
        sand,
      )
      path(
        [-6.62, 3.84, -2.47, 2.94, 2.52, 3.14, 3.8, 3.92, 8, 4, 12.47, 2.81, 17.02, 3.73, 17.26, 5.14, 15.95, 6.88, 12.05, 7.63, 7.32, 7.89, 5, 8.54, 2.1, 7.66, -0.3, 7.68, 0.74, 7.08, -3.56, 7.23, -1.85, 6.23, -5, 6.29, -3.42, 5.53, -5.47, 4.83, -2.74, 4.68],
        white,
      )
      path([-4.88, 4.48, -1.4, 4.16, 0.21, 4.48, -2.1, 4.82, 0.83, 5.43, -2.66, 5.4], cream)
      path([16.01, 3.19, 18.48, 2.83, 18.32, 4.11, 17.2, 5.22, 15.62, 4.33], outline, outline, 0.5)
      line([16.27, 3.5, 17.83, 3.29], purple, 0.43)
      line([16.8, 5.96, 15.7, 6.54, 11.38, 6.44, 9.47, 5.53], plum, 0.49)
      markings(8.86, 0.89, 1)
      eye(8.86, 0.89, 0.97)
      fringe(spec.goggles ? 4 : 1, -6.43, 0.86)
    }
    if (!spec.goggles) return
    c.layer(4)
    path([-7, -4, -1.62, -6.8, 5.1, -6.6, -4.5, -1.72, -9, -0.6], rust)
    path(
      [-7.42, 1.83, -6, -1.36, -1.58, -4.7, 3.3, -6.96, 5.97, -4.45, 1.89, -3.19, -3, -0.68, -6.92, 2.58],
      hide,
      outline,
      0.8,
    )
    line([-6.07, 0.53, -3.34, -1.83, -0.27, -3.37, 2.47, -4.5], tan, 1)
    line([-6.1, 0.02, -4.7, -1.47, -1.88, -3.36], light, 0.45)
    rivet(-1.22, -2.42, 1.02)
    lens(11, -5.97, 0.43, -0.65)
    lens(5.43, -5.82, 0.98, 0.063)
  }
  function turnedHead() {
    const bias = side * 5.25
    const turn = rear ? side * 2.7 : bias
    path(
      'M-12 -1 Q-11 -9 -4 -9.1 Q5 -11.2 10 -6 L12 -1 L13.65 1 L11.78 .78 L13.8 3.78 L11.77 3.57 L13 5.85 L8.3 7 L8.94 7.59 Q0 12 -8.67 7.6 L-8.1 7.19 L-12.77 6 L-11.53 4 L-14 3.95 L-11.4 1.53 L-13.41 .26 Z',
      wine,
      outline,
      1.08,
    )
    path(
      'M-11.6 -1 Q-10.23 -9 -2.5 -8.9 Q7.86 -10 11.83 -1 L12.55 1 L10.7 .77 L12.9 3.58 L10.55 3.08 L11.83 5.17 L7.22 6.14 L8.26 6.88 L3.7 8.19 L-4 8.34 L-7.9 6.4 L-11.44 5.8 L-10.1 3.41 L-13.52 3.55 L-10.15 1.27 L-12.86 .55 Z',
      rust,
    )
    oval(-0.6, -1.2, 10.64, 6.62, fox)
    path([-10, -3, -5, -8, 3, -8, 7, -4, -1, -5, -7, -2, -11, 1], fire)
    line([-12.9, 0.45, -10.65, 0.13, -11.2, -1.2], sun, 0.56)
    if (rear) {
      for (const s of [-1, 1]) {
        at(0, 0, 0, s, 1)
        path([0, 5.73, 5, 3.8, 4, 5.18, 11, 2, 7.58, 5.13, 10.3, 4.52, 5.1, 7.1, 4, 6.6, 0, 8.48], brick)
        path([1, 1.18, 4, 2.77, 3, 1.38, 6.5, 2.23, 1.4, 3.88], fire)
        done()
      }
      if (spec.goggles) {
        c.layer(4)
        path([-11.85, -5.7, -1, -4.36, 11.8, -5.3, 12, -2.36, 0, -1.38, -11.57, -2.4], hide, outline, 0.87)
        line([-11.28, -4.91, -2, -3.82, 10.7, -4.63], tan, 0.68)
        path([-3.7 - turn, -4.92, 1 - turn, -4.61, 0.87 - turn, -1.06, -3.8 - turn, -1.7], metal, plum, 0.61)
        line([-3.21 - turn, -3.05, 0.21 - turn, -2.86], hide, 1.28)
      }
      path([-5, -8, -7.42, -10.65, -3.34, -9.6, -1, -12, 1, -9.3, 5.8, -9.6, 3, -6.46], rust, plum, 0.56)
      line([-7.42, -10.65, -3.34, -9.6, -1, -12, 1, -9.3], sun, 0.55)
      if (spec.goggles && side > 0.5) {
        rivet(8.7, -4.18, 1.2)
        lens(11, -5.78, 0.53, 0.26)
      }
      return
    }
    path(
      [
        -12.94,
        3.4,
        -8.84,
        3.39,
        -9.5,
        2.37,
        turn,
        4.83,
        10.75,
        2.63,
        10.26,
        3.27,
        13.07,
        3.59,
        10.35,
        5.25,
        11.62,
        5.83,
        6,
        7.44,
        turn + 1.4,
        9.5,
        -4,
        8,
        -9.37,
        6.55,
        -8.34,
        6.04,
        -11.95,
        5.71,
        -10.85,
        4.97,
      ],
      cream,
    )
    path(
      [
        -11,
        3.6,
        -6.8,
        4,
        turn,
        5.4,
        11.18,
        3.73,
        8.8,
        5.45,
        10,
        5.23,
        turn + 1.05,
        9,
        -4,
        7.17,
        -7,
        6.04,
        -5.4,
        6.41,
      ],
      white,
    )
    for (const s of [-1, 1]) {
      const gap = 5.3 - side * 1.35
      markings(turn + s * gap, 0.92 + s * side * 0.13, -s * (s > 0 ? 1 - side * 0.38 : 1))
      eye(turn + s * gap, 0.92 + s * side * 0.13, 1.02 - (s > 0 ? side * 0.29 : 0), -s)
    }
    at(turn + side * 4, 5.8, -0.1 * side)
    oval(-0.22, 0.67, 4.7, 2.36, white)
    path([-1.89, -1.45, 1.51, -1.26, 2, -0.55, 0.09, 1, -2, -0.33], outline)
    line([-1.28, -0.85, 0.5, -0.87], purple, 0.42)
    line([-2.36, 0.98, -1.67, 1.56, 0, 1.34, 0.12, 0.17], plum, 0.42)
    line([-0.07, 1.29, 1.2, 1.66, 1.92, 1.33], plum, 0.37)
    done()
    if (!spec.goggles) {
      fringe(turn - 4.1, -8.12, 0.76)
      return
    }
    c.layer(4)
    line([-11.81, -2.7, -6, -5.86, 7.78, -6.8, 11.51, -3.4], outline, 3.5)
    line([-11.81, -2.7, -6, -5.86, 7.78, -6.8, 11.51, -3.4], hide, 2.13)
    rivet(-10.51, -3.58, 1.07)
    fringe(turn - 1.6, -8.12, 0.84)
    lens(turn + 4.49, -5.44, 1 - side * 0.38, 0.24)
    lens(turn - 4.54, -5.53, 1.05, -0.13)
  }
  function face() {
    if (spec.head !== 'human' && spec.ears !== 'none') {
      ear(far)
      ear(near)
    }
    const [x, y] = P.skull
    const a = -tilt * rad * side * facing + m.roll
    at(x, y, a, facing * 1.03, 1.05)
    if (spec.head === 'human') humanHead()
    else if (profile) profileHead()
    else turnedHead()
    const [dx, dy, turn] = m.crown
    at(dx * 0.67, dy * 0.67, turn)
    headdress()
    done()
    done()
    applique('head', P.skull, a)
    if (!rear) applique('face', [x + side * facing * 8, y + 1], a)
    applique('crown', [x + dx * facing * 0.67, y - 13.4 + dy * 0.67], a + turn * facing)
    for (const k of ['L', 'R']) applique('ear', P['ear' + k], a)
  }
  function brush() {
    if (spec.tail === 'bob') {
      const [x, y] = P.tail0
      c.layer(0)
      oval(x - facing * 5 * side, y, 5.6, 5.6, cream, outline, 1)
      oval(x - facing * 5 * side - 0.2, y - 1.6, 4.51, 3.77, white)
      return
    }
    if (spec.tail === 'none') return
    c.layer(0)
    const pts = Array.from({ length: 7 }, (_, i) => point('tail' + i))
    const radii =
      spec.tail === 'thin'
        ? [2.2, 2.1, 2.36, 2.26, 2.38, 2.36, 0.74]
        : [2.8, 6.55, 9.25, 10.23, 9.83, 7.72, 0.19]
    const lineOf = (arr, u) => {
      const i = min(floor(u), 5),
        f = u - i
      const a = arr[max(i - 1, 0)],
        b = arr[i],
        cc = arr[i + 1],
        e = arr[min(i + 2, 6)]
      return b + 0.5 * f * (cc - a + f * (2 * a - 5 * b + 4 * cc - e + f * (-a + 3 * b - 3 * cc + e)))
    }
    const xc = pts.map((n) => n[0]),
      yc = pts.map((n) => n[1])
    function map(u, v) {
      const b = min(6, u + 0.055),
        a = max(0, u - 0.055)
      const dx = lineOf(xc, b) - lineOf(xc, a),
        dy = lineOf(yc, b) - lineOf(yc, a)
      const n =
        ((rear && side < 0.15 ? -1 : facing) * (side < 0.15 ? 0.87 : 1) * lineOf(radii, u) * v) /
        max(hypot(dx, dy), 0.06)
      return [lineOf(xc, u) - dy * n, lineOf(yc, u) + dx * n]
    }
    function B(a, b, v) {
      const out = []
      for (let j = 0; j <= 32; j++) out.push(...map(lerp(a, b, j / 32), v))
      return out
    }
    const contour = [...B(0, 6, 1), ...B(6, 0, -1)]
    c.save()
    path(contour, wine, outline, 1.4)
    c.clip(contour)
    path([...B(0, 6, 1.02), ...B(6, 0, -0.8)], brick)
    path([...B(0, 6, 1), ...B(6, 0, -0.61)], rust)
    path([...B(0.14, 6, 1), ...B(6, 0.1, -0.38)], fox)
    path([...B(0, 5.83, 1), ...B(5.5, 0.4, 0.7)], fire)
    const coords = (v) => v.flatMap(([u, w]) => map(u, w))
    // The colored markings wrap around the brush as it flexes.
    path(
      coords([
        [1.66, 1.04],
        [1.76, 0.81],
        [1.59, 0.66],
        [1.76, 0.67],
        [1.58, 0.5],
        [1.09, 0.31],
        [0.59, 0.29],
        [0.15, 0.42],
        [0.55, 0.14],
        [1.12, -0.07],
        [1.58, 0.04],
        [2.12, 0.35],
        [2.27, 0.64],
        [2.19, 0.56],
        [2.23, 0.99],
      ]),
      brick,
    )
    path(
      coords([
        [3.17, 1.08],
        [3.14, 0.86],
        [3.24, 0.94],
        [3.09, 0.48],
        [3.14, 0.55],
        [2.97, 0.25],
        [2.65, -0.01],
        [2.25, -0.28],
        [1.81, -0.43],
        [1.22, -0.4],
        [0.65, -0.25],
        [0.02, -0.27],
        [0.51, -0.61],
        [1.37, -0.75],
        [2.19, -0.7],
        [2.75, -0.53],
        [3.22, -0.23],
        [3.56, 0.16],
        [3.48, 0.13],
        [3.59, 0.36],
        [3.68, 0.64],
        [3.57, 0.62],
        [3.76, 1.08],
      ]),
      brick,
    )
    path(
      coords([
        [2.07, -0.63],
        [2.78, -0.46],
        [3.07, -0.26],
        [3.52, -0.08],
        [3.34, -0.24],
        [3, -0.48],
        [2.52, -0.69],
      ]),
      rust,
    )
    if (spec.tail === 'striped') {
      for (const u of [1.32, 2.55, 3.8, 5.04]) {
        path([...B(u, u + 0.63, 1), ...B(u + 0.63, u, -1)], spec.head === 'panda' ? cream : dark)
        path([...B(u, u + 0.59, 1), ...B(u + 0.59, u, 0.54)], mix(fox, dark, 0.65))
      }
    }
    const split = [
      [3.89, 1],
      [4.12, 0.78],
      [4.02, 0.58],
      [4.38, 0.29],
      [4.13, 0.37],
      [4.42, 0.16],
      [4.33, 0.16],
      [4.42, -0.19],
      [4.25, -0.11],
      [4.54, -0.58],
      [4.68, -0.94],
      [4.84, -1],
    ]
    if (spec.tail !== 'striped' && spec.tail !== 'thin') {
      path([...coords(split), ...B(4.84, 6, -1), ...B(6, 3.89, 1)], sand)
      path(
        [
          ...coords(split.slice(0, 9)),
          ...map(4.94, -0.4),
          ...map(4.79, -0.08),
          ...map(5.34, -0.67),
          ...B(5.34, 6, -0.67),
          ...B(6, 3.89, 1),
        ],
        cream,
      )
      path(
        [
          ...coords([
            [3.89, 1],
            [4.24, 0.68],
            [4.36, 0.5],
            [4.48, 0.23],
            [4.32, 0.49],
            [4.61, 0.24],
            [4.86, -0.16],
            [4.74, 0.23],
            [5.47, -0.28],
            [5.4, 0.15],
            [5.87, -0.37],
          ]),
          ...B(5.87, 6, -0.39),
          ...B(6, 3.89, 1),
        ],
        white,
      )
    }
    line(B(0.45, 5.86, 0.95), sun, 0.8)
    line(B(3.55, 4.57, 0.79), cream, 0.48)
    line(B(2.23, 4.49, -0.9), brick, 1.22)
    done()
  }
  function silk() {
    if (!spec.scarf) return
    c.layer(2)
    const [cx, cy] = mix2(P.shoulders, P.skull, 0.28),
      x = cx - 3.52 * facing,
      y = cy
    const wind = phase * (speed === 1 ? 2 : 1)
    function ribbon(z, col, top) {
      function strip(f) {
        const path = []
        for (let i = 0; i < 34; i++) {
          const u = i / 33,
            l = side < 0.05 ? 18 : side > 0.9 ? 27 : 23
          const w = 4.15 + 1.33 * sin(u * 3.2) - (i > 26 ? (i - 26) * 0.51 : 0)
          const wave = sin(u * 7.76 - wind + 0.11 + z * 0.63) * (2.35 + 1.15 * speed + u) * min(1, u * 2.7)
          const rise =
            (3.21 - 8 * speed - 6 * flight + z * 4.46 + 1.6 * sin(phase)) * u + 1.8 * max(0, sin(u * 5.3))
          path.push(x - facing * (l + 2.9 * speed + z * 2 + 1.35 * sin(phase)) * u, y + wave + rise + f * w)
        }
        return path
      }
      const reverse = (v) =>
        Array.from({ length: v.length / 2 }, (_, i) => v.slice(v.length - i * 2 - 2, v.length - i * 2)).flat()
      path([...strip(-0.46), ...reverse(strip(0.52))], col, outline, 1)
      path([...strip(-0.48), ...reverse(strip(0.27))], top)
      line(strip(-0.34), z ? turq : aqua, 0.54)
      line(strip(0.17).slice(0, 22), z ? sea : lagoon, 0.65)
      line(strip(-0.37).slice(-16), glint, 0.5)
      if (!z) line(strip(-0.42).slice(18, 34), white, 0.39)
    }
    ribbon(1, spruce, lagoon)
    ribbon(0, sea, turq)
  }
  function leg(k) {
    if (spec.head === 'human') return boots(k)
    const front = k === near
    const hip = 'hip' + k,
      knee = 'knee' + k,
      heel = 'heel' + k,
      toe = 'toe' + k
    const L = link(hip, knee)
    c.scale(facing, max(0.46, L / 16.5))
    path(
      'M-4.9 -2 Q-6.3 1 -4.5 9.1 L-3.13 14.8 L-4 15.62 L-3.35 18.14 L2.91 18.7 L4.18 15.89 L3.34 14.67 Q5.6 6.7 4.3 -2 Z',
      shade,
      outline,
      1.04,
    )
    path(
      'M-4 -1 L-4.14 4 L-2.44 12 L.13 15.37 L-2.99 16.4 L-2.59 17.45 L1.88 18 L3.53 16 L2.51 14.46 Q4.01 6 3.64 1 Z',
      front ? blue : navy,
    )
    path([-4.9, 1, -1.23, 1, -0.77, 9, 0.89, 14.4, -1.64, 16.3, -1.01, 14.63, -3.15, 10.22], navy)
    line([-0.8, 1.5, -0.4, 6.6, 1.37, 14.78, 0.11, 15.91], front ? denim : blue, 0.56)
    line([-2.01, 16.42, -0.19, 15.03, 1.52, 14.63], front ? denim : blue, 0.69)
    done()
    // Continuous calf, raised hock and metatarsal. Connect rounded
    // cross-sections before adding light, fur markings and the leather cuff.
    const furLight = front ? fire : fox,
      furMain = front ? fox : rust,
      furDeep = front ? brick : wine
    const sockLight = front ? '#78464b' : '#51273b',
      sockMid = front ? '#48283a' : '#342038',
      sockDark = front ? '#261425' : '#1a1025'
    const [kx, ky] = P[knee],
      [hx, hy] = P[heel],
      [x, y] = P[toe]
    const S = (a, b, f) => [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]
    function sweep(a, b, ra, rb, color, extra = 0) {
      const ang = atan2(b[1] - a[1], b[0] - a[0])
      const nx = sin(ang),
        ny = -cos(ang)
      ra += extra
      rb += extra
      path(
        [
          a[0] + nx * ra,
          a[1] + ny * ra,
          b[0] + nx * rb,
          b[1] + ny * rb,
          b[0] - nx * rb,
          b[1] - ny * rb,
          a[0] - nx * ra,
          a[1] - ny * ra,
        ],
        color,
      )
      dot(a[0], a[1], ra, color)
      dot(b[0], b[1], rb, color)
    }
    const kn = [kx, ky],
      ho = [hx, hy],
      ts = [x, y],
      calf = S(kn, ho, 0.33),
      taper = S(kn, ho, 0.79),
      ank = S(ho, ts, 0.43)
    calf[0] -= 0.36 * facing
    ank[0] -= 0.22 * facing
    for (const [color, padding] of [
      [outline, 0.51],
      [furDeep, 0],
    ]) {
      sweep(S(kn, ho, 0.15), calf, 2.86, 3.03, color, padding)
      sweep(calf, taper, 3.03, 1.98, color, padding)
      sweep(taper, ho, 1.98, 2.18, color, padding)
      sweep(ho, ank, 2.18, 1.74, color, padding)
      sweep(ank, ts, 1.74, 2.07, color, padding)
    }
    const h = link(knee, heel)
    c.scale(facing, max(0.32, h / 16))
    path(
      'M-2.85 1.33 Q-3.85 5.3 -2.02 11.6 L-2.02 15.92 Q-.44 14.42 .47 11.8 L.31 12.5 Q2.45 6.31 2.71 1.61 Z',
      furMain,
    )
    path('M-2.65 2.27 Q-3.59 5.66 -2.06 11.87 L-.68 7.65 L-1.11 8.04 L-.12 4.7 L.53 3.35 Z', furLight)
    line([-2.63, 2.2, -2.96, 4.7, -2.78, 7.1, -2.19, 10.05], front ? sun : light, 0.51)
    path(
      [-2.54, 10.11, -1.7, 11.02, -0.88, 10.35, -1.26, 12.41, 0.84, 10.37, 0.52, 13.43, 1.89, 12.63, 1.87, 15.65, -1.91, 17.04],
      front ? rust : brick,
    )
    path('M-3.59 .15 Q-2.22 -3.32 .55 -3.02 Q3.02 -2.37 3.28 -.1 L3.42 1.07 L-3.34 .93Z', front ? blue : navy)
    path([-3.04, -0.73, -0.28, -1.34, 2.74, -0.03, -0.42, -0.45], front ? denim : blue)
    path([-2.87, 1.76, -0.77, 3.55, 0.14, 2.88, 1.64, 4.66, 2.91, 1.27], furDeep)
    path('M-3.72 -1.13 Q-.12 -.29 3.44 -1 L3.48 1.38 Q.35 2.73 -3.55 1.53Z', navy, outline, 0.77)
    path([-3.65, -0.99, -1.45, -0.58, -0.15, 1.73, -3.39, 1.34], front ? blue : navy)
    line([-3.3, -0.67, -2.6, 0.65, -1.73, 1.14], front ? denim : blue, 0.45)
    done()
    const hock = link(heel, toe)
    c.scale(facing, max(0.35, hock / 10))
    path(
      'M-2.12 .36 Q-1.43 3.91 -1.95 6.25 L1.61 7.42 L1.63 2.62 Q1.81 .38 .41 -.63 L-.33 -.75 L-.19 -1.87 L-1.4 -1.13 Z',
      furMain,
    )
    path([-2.05, 0.51, -1.62, -0.52, -1.42, 0.97, -0.45, 0.32, -1.05, 2.97, -1.69, 3.66], furLight)
    path(
      [0.27, 0.62, 1.71, 2.12, 1.47, 5.22, 0.44, 5.72, 0.69, 4.14, -0.28, 4.82, 0.26, 2.78, -0.31, 2.92],
      front ? cream : sand,
    )
    path(
      [-1.94, 0.04, -2.69, 0.75, -2.17, -1.31, -2.66, -1.27, -1.48, -2.75, 0.65, -1.22, -0.9, 0.04, -0.86, -0.72],
      furMain,
    )
    path([-2.25, -0.11, -1.8, -1.72, -0.98, -1.94, -1.34, -0.6], furLight)
    line([-2.08, 0.12, -1.89, 1.61, -1.78, 2.27], front ? sun : light, 0.43)
    path(
      [-1.96, 3.54, -1.32, 4.63, -0.56, 3.3, 0.15, 4.98, 1.37, 3.68, 1.73, 4.28, 1.92, 9.69, -2, 10.32],
      sockMid,
    )
    path([-0.74, 4.44, 0.38, 5.9, 1.62, 5.38, 1.63, 8.61, -0.94, 8.67], sockDark)
    done()

    const pitch = atan2(points[toe][1] - points['tip' + k][1], points['tip' + k][0] - points[toe][0])
    const phaseOfLeg = (t + (k === 'R' ? 0.5 : 0)) % 1
    const planted = m.feet.includes(toe)
    const load = planted ? (run || walk ? sin((PI * phaseOfLeg) / (run ? 0.34 : 0.59)) : m.crouch) : 0
    const yaw = sin((d * PI) / 4)
    // Flex in local sagittal space. In frontal views the paw foreshortens.
    const reach = side * cos(pitch),
      drop = sin(pitch) + projection * yaw * cos(pitch)
    const pawAngle = atan2(drop, reach + (0.98 - side) * 0.36)
    const brim = front ? '#ae6349' : '#7f3941',
      warm = front ? '#fdaa54' : '#bf5f32'
    const spread = 1 + 0.088 * load,
      flat = 1 - 0.12 * load
    if (side > 0.15) {
      const len = clamp(hypot(reach, drop)) * 0.75 + 0.25
      at(x, y + load * 0.16, 0, facing, 1)
      c.rotate(pawAngle)
      c.scale(len * spread, flat)
      path(
        'M-2.16 -1.95 Q-.61 -3.38 1.19 -3.18 Q2.55 -2.99 3.83 -2.53 L5.3 -2.36 Q6.78 -2.15 7.01 -.87 L7.22 .63 L6.19 1.44 L4.82 1.74 L.03 1.74 Q-2.04 1.64 -2.29 .08 Z',
        sockDark,
        outline,
        1.1,
      )
      path(
        'M-2.09 -1.66 Q-.6 -3.08 1.31 -2.89 Q3.86 -2.01 5.04 -2.14 Q6.9 -1.88 6.29 -.4 L4.43 -.55 L2.86 .71 L-.18 1.16 Q-1.83 .95 -2.09 -1.66Z',
        sockMid,
      )
      path(
        'M-1.92 -1.19 L-.57 -2.98 L1.96 -2.89 L4.29 -2.14 L5.64 -2.06 L4.42 -1.5 L4.92 -1.37 L3.26 -.9 L2.08 -.01 L2.37 -.77 L1.49 -.22 Q.65 .68 -.87 .41 Z',
        sockLight,
      )
      path(
        [-1.05, -1.68, -0.54, -2.86, 1.23, -3.1, 3.41, -2.16, 4.21, -2.26, 3.32, -1.76, 1.59, -1.38, 1.89, -1.76, 0.46, -1.02],
        brim,
      )
      line([0.22, -2.89, 1.42, -2.78, 3.08, -2.19, 4.38, -2.18], warm, 0.47)
      // Two overlapping toe arcs and a short outer toe keep the foot readable.
      path('M4.49 -.36 Q4.56 -2.34 6.07 -1.77 Q7.25 -1.33 7.21 .06 L6.8 .83 L5.12 1.17 Z', sockMid)
      line([5.72, -1.71, 6.51, -1.29, 6.99, -0.48], brim, 0.49)
      path('M2.92 .79 Q2.93 -1.64 4.62 -1.69 Q6.02 -1.51 6.17 .2 L5.78 1.12 L3.56 1.22Z', sockMid)
      line([4.29, -1.61, 5.16, -1.46, 5.96, -0.54, 6.01, 0.26], sockDark, 0.52)
      line([3.56, -0.92, 4.27, -1.19, 4.96, -0.87], brim, 0.48)
      line([2.11, -0.26, 2.97, -0.73, 3.86, 0.24, 3.97, 0.94], sockDark, 0.5)
      line([2.05, -0.28, 2.85, -0.56, 3.51, 0.18], sockLight, 0.55)
      path('M1.14 .84 Q1.12 -.78 2.26 -.9 Q3.52 -.82 3.62 .39 L3.39 1.42 L1.31 1.42Z', sockMid)
      line([1.37, -0.1, 2.12, -0.67, 2.89, -0.52], brim, 0.48)
      line([3.38, -0.1, 3.67, 0.67, 3.45, 1.36], outline, 0.52)
      line([5.81, -0.43, 6.19, 0.47, 5.86, 1.23], outline, 0.48)
      line([-0.4, 1.34, 1.75, 1.56, 3.41, 1.47, 5.47, 1.45, 6.41, 1.06], outline, 0.65)
      line([-0.81, -2.61, 1.18, -2.69, 2.12, -2.42], front ? sand : tan, 0.46)
      done()
    } else {
      const height = 4.4 * drop
      at(x, y, 0, spread, 1)
      sweep([0, 0], [0, height], 2.2, 1.5, sockDark, 0.43)
      sweep([0, 0], [0, height], 2.05, 1.21, sockMid)
      if (!rear || height > 0) {
        at(0, height + 0.18 * load, 0, 1.05, flat)
        path(
          'M-3.42 -.37 Q-3.33 -2.82 -.23 -3.29 Q3.27 -3.14 3.45 -.52 L3.12 .92 L1.7 1.51 L-1.77 1.53 L-3.26 .87 Z',
          sockMid,
          outline,
          0.81,
        )
        path(
          [-3, -0.32, -2.32, -2.19, -0.13, -2.81, 2.4, -1.89, 3.12, -0.64, 1, -1.11, 0.04, -0.48, -1.31, -0.85],
          sockLight,
        )
        line([-2.21, -1.74, -1.23, -2.48, 0.31, -2.48], warm, 0.52)
        for (const i of [-1, 0, 1]) {
          const z = i * 2.03
          line([z - 0.88, -0.25, z - 0.11, -0.64, z + 0.54, -0.27], brim, 0.55)
          line([z + 0.64, -0.42, z + 0.92, 0.19, z + 0.81, 1.01], outline, 0.41)
        }
        done()
      } else {
        oval(0, 0, 2.95, 1.87, sockMid, outline, 0.76)
        line([-2.5, -0.4, -1.33, 0.36, 1.23, 0.62], sockLight, 0.46)
      }
      done()
    }
    // Fasten the short leather gaiter to the metatarsal after the toes.
    link(heel, toe)
    c.scale(facing, max(0.35, hock / 10))
    path(
      'M-2.5 4.2 Q.05 3.4 2.43 4.27 L2.39 7.2 L2.88 8.43 L1.19 8.34 L-1.01 9.16 L-2.55 9.67 L-2.72 7.79 L-2.36 6.94 Z',
      hide,
      outline,
      0.8,
    )
    path([-2.41, 7.57, -1.25, 7.13, 1.8, 7.24, 2.56, 8.03, 0.22, 8.1, -2.17, 9.11], tan)
    line([-2.45, 7.71, -0.25, 7.28, 2.12, 7.36], plum, 0.68)
    line([-2.32, 8.3, -1.2, 7.89, 0.12, 7.79], front ? light : tan, 0.48)
    path([-2.5, 4.19, -0.88, 3.81, 2.26, 4.2, 2.33, 6.25, 0.04, 5.86, -2.34, 6.55], tan)
    line([-2.22, 4.38, -1.29, 4.1, 0.64, 4.13], front ? fire : light, 0.44)
    if (!rear || side > 0.55) {
      rivet(-0.44, 5.27, 1.34)
      line([-0.99, 4.22, -0.31, 4.06, 0.3, 4.39], front ? glint : brass, 0.5)
    } else line([-0.28, 4.32, -0.24, 6.16], plum, 0.58)
    done()
  }
  function torso() {
    const h = link('shoulders', 'pelvis')
    c.scale(
      facing * (1 + 0.29 * (1 - side)) * (spec.build === 'round' ? 1.31 : spec.build === 'tall' ? 0.92 : 1),
      h / 18,
    )
    path(
      'M-6.89 -1.45 Q-3.31 -4 5.57 -2.13 Q9 4.26 5.61 10.3 L5.81 15.72 L6.71 18.28 L4.17 19.56 L-6.11 19.48 L-7.02 18.29 L-6.02 12.02 Q-7.83 7.9 -6.89 -1.45Z',
      navy,
      outline,
      1.12,
    )
    path(
      [-5.9, -1, 5.52, -1, 6.95, 3.88, 4.9, 10.15, 5.59, 16.77, 1.7, 18.3, -1.37, 15.61, 1.71, 13.42, -2.6, 11.09, -2.64, 4.39],
      blue,
    )
    path([-5.7, 4.85, 0.29, 5.22, 5.07, 9.12, -1, 7.34, 2, 9.88, -4.75, 8.31], navy)
    if (!rear) {
      line([5.11 * side, -0.16, 6.21 * side, 5.31, 4.72 * side, 11.81, 5.17 * side, 17.41], sand, 1.48)
      line([4.99 * side, -0.13, 6.09 * side, 4.56, 5.14 * side, 8.3], white, 0.68)
      for (let j = 0; j < 2; j++) rivet(side * 4 - 1.6, 2.98 + j * 4.81, 0.92)
    } else {
      line([-5.21, 3.74, -0.45, 5.43, 5.76, 3.12], denim, 0.61)
      path([-4.1, 5.5, 0.2, 6.8, 4.57, 5, 1.11, 8.35], navy)
    }
    path(
      [-7.01, 10.67, -3.27, 9.13, 3.41, 4.28, 5.62, 0.35, 7.37, 2.71, 6.32, 5.25, 0.78, 9.33, -5.51, 13.2],
      hide,
      outline,
      0.83,
    )
    line([-5.73, 11.07, -1.42, 9.3, 4.61, 4.58, 6.1, 2.07], tan, 1.54)
    at(0.77, 7.45, -0.66)
    path([-1.44, -1.35, 1.43, -1.35, 1.43, 1.32, -1.53, 1.32], metal, plum, 0.61)
    path([-0.97, -0.8, 1, -0.83, 1, 0.81, -0.97, 0.81], hide)
    line([-1.28, 0.61, -1.28, -1.27, 0.91, -1.27], sun, 0.36)
    done()
    path([-6.52, 11.87, 6.22, 11.98, 6.61, 14.41, 4.44, 15.29, -4.01, 15.09, -6.76, 14.23], hide, outline, 0.81)
    line([-5.96, 12.38, 1.14, 12.97, 5.63, 12.66], tan, 0.74)
    line([-2.6, 12.3, -2.61, 14.61], light, 0.64)
    line([0.64, 12.62, 0.77, 14.92], light, 0.66)
    if (!rear) {
      at(3.71 * side, 13.53)
      path([-1.71, -1.74, 1.48, -1.51, 1.58, 1.71, -1.61, 1.66], metal, plum, 0.61)
      path([-0.99, -0.8, 0.85, -0.8, 0.84, 0.96, -1, 0.88], hide)
      line([-1.43, 1.14, -1.43, -1.45, 1.17, -1.29], sun, 0.46)
      line([-0.78, 0.16, -0.05, 0.17], brass, 0.55)
      done()
    }
    path(
      [-6.9, 16.7, -2.81, 17.07, -1.3, 16.76, 3.92, 17, 5.81, 16.49, 6.21, 18.76, 3.41, 19.5, -5.94, 19.17, -7, 18.7],
      sand,
      outline,
      0.69,
    )
    line([-6.2, 17.44, -2.47, 17.86, 1.93, 17.77, 5.49, 17.63], cream, 1.12)
    line([-5.71, 17.35, -2.36, 17.52, -1.3, 17.27, 3, 17.46], white, 0.6)
    done()
  }
  function sleeve(k) {
    const f = k === near
    const a = link('shoulder' + k, 'elbow' + k)
    c.scale(facing * (spec.outfit === 'armor' ? 1.43 : 1), Math.max(0.38, a / 12))
    path(
      'M-3.73 2 Q-3 -3.27 .09 -3.03 Q4.68 -2.28 3.91 2.61 L3.53 6.03 L3.95 7.2 L3.2 8.19 L3.54 10.75 L-3.48 11.74 L-3.82 9.1 L-4.27 8.31 L-3.91 7.04 L-4.3 5.72 Z',
      shade,
      outline,
      0.99,
    )
    path(
      'M-3.13 .05 Q-1 -2.64 1.28 -1.74 L2.84 .53 L2.53 4 L1.25 6.9 L-1.27 6.31 L.55 7.51 L-2.87 7.35 L-3.74 6.31 Z',
      f ? blue : navy,
    )
    path([-3.13, 0.87, -0.59, -1.21, -1.37, 2.11, -3.43, 5.22], f ? denim : blue)
    line([-2.47, 6.82, -0.7, 6.42, 1.51, 7.16], f ? denim : blue, 0.45)
    line([-3.53, 8.74, -1.2, 8.18, 1.66, 8.78], blue, 1.18)
    line([-3.5, 1.21, -3.66, 4.31, -4.28, 6.22], f ? stitch : denim, 0.52)
    line([-3.9, 6.64, -3.64, 5.7], f ? sun : tan, 0.47)
    done()
  }
  function armArt(k) {
    const f = k === near
    sleeve(k)
    const l = link('elbow' + k, 'wrist' + k)
    c.scale(facing, max(0.29, l / 11))
    path([-2.51, -1, 2.67, -1, 2.35, 2.8, 1.42, 11, -1.45, 11.22, -2.32, 4.59], f ? rust : brick, outline, 1)
    path([-1.79, -0.67, 1.96, 0.21, 0.97, 2.19, 0.41, 9.73, -1.26, 10.32, -2.16, 4.22], f ? fox : rust)
    line([-2, 1.36, -1.89, 5.32, -1.28, 8.94], f ? sun : light, 0.55)
    path(
      [-3.9, -1.44, -3.12, -2.3, -0.88, -2.77, 0.48, -2.3, 1.6, -2.62, 3.74, -1.54, 3.33, 1.33, 1.84, 0.85, -2.42, 0.84, -3.9, 1.45],
      f ? sand : purple,
      outline,
      0.87,
    )
    path(
      [-3.78, -1.55, -3.09, -2.21, -0.83, -2.65, 2.08, -2.35, 3.55, -1.23, 2.65, 0.23, 0.7, -0.5, -1.1, -0.21, -2, -0.44, -3.79, 0.73],
      f ? white : cream,
    )
    path([-2.27, 8.53, 2.33, 8.64, 2.43, 11.43, -2.49, 11.51], hide, outline, 0.77)
    line([-1.65, 8.99, -0.3, 8.83, 1.8, 8.93], tan, 0.58)
    if (f) rivet(-1.01, 9.95, 0.89)
    done()
    const palm = link('wrist' + k, 'paw' + k)
    c.scale(facing, max(0.41, palm / 4))
    path(
      [-2.18, 0.16, 2.1, 0.24, 2.37, 1.47, 3, 3.33, 2.4, 4.31, 1.88, 3.46, 1.62, 4.68, 0.37, 5.67, -1.63, 4.87, -2.44, 3.05],
      hide,
      outline,
      0.91,
    )
    path([-1.65, 0.4, 0.42, 0.24, 1.08, 1.19, 0.7, 2.68, -1.49, 2.92, -2, 1.83], f ? '#88383b' : plum)
    for (let i = 0; i < 3; i++) {
      const u = -1.87 + i * 1.14,
        v = 3.17 + 0.59 * sin(i * 1.51)
      line([u, v, u + 0.27, v + 1.22, u + 0.96, v + 1.77], outline, 1.38)
      line([u, v, u + 0.27, v + 1.22, u + 0.96, v + 1.77], f ? fox : rust, 0.77)
    }
    line([2.4, 2.63, 2.57, 3.5], f ? fire : rust, 1)
    done()
  }
  function collar() {
    const a = mix2(P.shoulders, P.skull, 0.28)
    at(...a, lean * 0.36 * rad * facing * side, facing)
    path(
      'M-7 5 L-7.55 2.56 Q-4.51 -.86 .17 .45 Q6.37 1.18 8.58 5.3 L8.31 7.36 Q3.22 3.55 -.66 3.06 L-4.21 3.65 L-6.9 6.2 Z',
      sand,
      outline,
      1,
    )
    line([-6.77, 4.16, -5.43, 2.5, -2, 1.64, 1.23, 2.16, 4.84, 3.51, 7.82, 5.59], white, 1.45)
    if (!spec.scarf) {
      done()
      return
    }
    path(
      'M-7 2 L-8.8 1.2 L-8.4 -1.1 L-6.71 -2.91 L5.28 -3.78 L7.2 -1.92 L6.91 .31 L7.51 1.59 L6.54 3.33 Q.74 -.87 -7 2Z',
      spruce,
      outline,
      1,
    )
    path(
      'M-7.6 .64 Q-7.5 -4.53 .67 -3.3 L5.21 -2.73 L6.74 -1.44 L5.69 -.56 L7.02 1.56 L4.23 .91 Q-1.52 -1.17 -7.6 .64',
      lagoon,
    )
    line([-6.26, -0.57, -3.96, -1.9, -1.51, -2.16, 2.11, -1.75, 5.83, -0.71], turq, 1.1)
    line([-7.26, -0.35, -6.31, -2.15, -3.19, -2.98], aqua, 0.51)
    line([-0.86, 0.09, 2.22, 0.47, 6.28, 2.14], sea, 0.75)
    done()
  }

  function back() {
    brush()
    applique('tail', P.tail0)
    applique('back', P.shoulders)
  }
  function limb(k) {
    armArt(k)
    applique('arm', P['elbow' + k])
    applique('hand', P['paw' + k])
  }
  if (!rear) {
    back()
    silk()
  }
  c.layer(0)
  leg(far)
  applique('leg', P['knee' + far])
  c.layer(2)
  panels()
  c.layer(1)
  limb(far)
  c.layer(0)
  leg(near)
  applique('leg', P['knee' + near])
  c.layer(1)
  torso()
  if (spec.outfit === 'armor') {
    c.layer(2)
    plate()
  }
  applique('body', mix2(P.shoulders, P.pelvis, 0.6))
  if (rear) back()
  c.layer(1)
  limb(near)
  c.layer(2)
  collar()
  applique('collar', mix2(P.shoulders, P.skull, 0.28))
  if (rear) silk()
  c.layer(3)
  face()
  const sockets = {}
  for (const [name, [x, y]] of Object.entries(P)) {
    if (name.startsWith('ear') && (spec.head === 'human' || spec.ears === 'none')) continue
    if (name.startsWith('tail') && (spec.tail === 'none' || (spec.tail === 'bob' && name !== 'tail0'))) continue
    if (spec.head === 'human' && name.startsWith('heel')) continue
    sockets[name] = [x + pivot[0], y + pivot[1]].map(Math.round)
  }
  for (const k of ['L', 'R']) {
    const [x, y] = P['toe' + k]
    sockets['foot' + k] = [Math.round(x + pivot[0]), Math.round(y + 1.9 + pivot[1])]
  }
  Object.assign(sockets, {
    hips: sockets.pelvis,
    chest: sockets.shoulders,
    head: sockets.skull,
    left: sockets.pawL,
    right: sockets.pawR,
  })
  return { ...resolve(), points: sockets, contacts: m.feet.map((k) => 'foot' + k.slice(-1)) }
}
