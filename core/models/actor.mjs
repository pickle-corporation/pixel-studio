import { portrait } from './portrait.mjs'
import { inkFrame } from './ink.mjs'
import { mix } from './brief.mjs'
import { courier } from './courier.mjs'
import { directions, projection } from '../motion.mjs'

const { sin, cos, PI, max, min, abs, round, hypot } = Math,
  tau = 2 * PI
export const cell = 128,
  pivot = [64, 112]
export const layers = ['Locomotion', 'Body', 'Fabric', 'Head', 'Details']
const ink = '#170f23',
  cream = '#fff0c7',
  gold = '#ffc356',
  leather = '#794239',
  dark = '#382338',
  peach = '#ff966c'
const clamp = (x) => max(0, min(1, x))
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
function motion(i, action, phase, stride, spec) {
  const q = phase * tau,
    speed = action === 'run' ? 1 : action === 'walk' ? 0.57 : 0
  const jump = action === 'jump',
    u = clamp((phase - 0.16) / 0.65)
  const lift = jump ? 4 * u * (1 - u) : 0
  const land =
    action === 'bow'
      ? smooth(phase * 3) * smooth((1 - phase) * 3)
      : jump
        ? max(0, 1 - abs(phase - 0.125) * 9, 1 - abs(phase - 0.8125) * 10)
        : 0
  const wave =
    action === 'wave' ? smooth(phase * 4) * smooth((1 - phase) * 4) * (0.92 + 0.08 * sin(q * 3)) : 0
  const blink = action === 'idle' ? max(0, 1 - abs(phase - 0.625) * 10) : 0
  const bow = action === 'bow' ? smooth(phase * 3) * smooth((1 - phase) * 3) : 0
  const look =
    bow * 0.86 +
    (spec.mood === 'shy' ? 0.35 : spec.mood === 'bold' ? -0.32 : 0) +
    sin(q) * 0.17 -
    wave * 0.43
  const face = i >= 3 && i <= 5 ? -1 : 1,
    back = i > 4,
    side = i % 4 === 0 ? 1 : i % 2 ? 0.707 : 0
  return { side, face, back, phase, speed, lift, land, blink, wave, look, stride, q, action }
}

// A motion track stores phase, local x, local y and angle in radians.
function offset(track, phase) {
  if (!track) return [0, 0, 0]
  const j = track.findIndex((key, i) => i > 0 && key[0] >= phase)
  const a = track[j - 1],
    b = track[j],
    u = smooth((phase - a[0]) / (b[0] - a[0]))
  return [1, 2, 3].map((i) => a[i] + (b[i] - a[i]) * u)
}
export function paintPose(spec, direction, action, phase, stride) {
  const g = inkFrame(cell, pivot),
    points = {},
    contacts = []
  const idx = directions.indexOf(direction)
  const m = motion(idx, action, phase, stride, spec)
  const { side, face, back, q, speed, lift, land, blink, wave, look } = m
  const { joint: at, restore: end, poly: p, line: l, ellipse: e } = g
  const { coat, fur, accent, eyes } = spec
  const shadow = mix(coat, ink, 0.56),
    shine = mix(coat, cream, 0.38),
    deep = mix(fur, ink, 0.47),
    light = mix(fur, cream, 0.46),
    fold = mix(accent, ink, 0.49)
  const palette = { ink, cream, gold, coat, fur, accent, eyes }
  const view = side === 1 ? 'side' : back ? 'rear' : side ? 'diagonal' : 'front'
  const hovering = spec.form === 'hover',
    wheeled = spec.form === 'wheel',
    wheelBot = wheeled && spec.head === 'robot'
  // Leave headroom for the apex of a jump, including the hover offset.
  // Keep the scale fixed across actions so the character never pops.
  const tallHead =
    spec.ears === 'long' || ['wizard', 'hood'].includes(spec.hat) || spec.crest !== 'none'
  const scale = wheelBot ? 0.67 : hovering && spec.build === 'tall' ? 0.58 : tallHead ? 0.625 : 0.68
  const tracks = spec.motions.find((v) => v.id === action)?.tracks
  function move(name) {
    if (!tracks?.[name]) return
    const [x, y, a] = offset(tracks[name], phase)
    g.translate(x, y)
    g.rotate(a)
  }
  const mark = (key, x, y) => {
    points[key] = g.point(x, y).map(round)
  }
  function part(at) {
    for (const a of spec.parts) {
      if (a.actions && !a.actions.includes(action)) continue
      if (a.at !== at || (a.views && !a.views.includes(view))) continue
      g.joint(0, 0, (a.swing ?? 0) * sin(q - (a.delay ?? 0)))
      const fill = palette[a.fill] ?? a.fill,
        edge = palette[a.stroke] ?? a.stroke
      if (a.blink && blink > 0.6) {
        end()
        continue
      }
      if (a.shape.length === 4) {
        const [x, y, w, h] = a.shape
        if (edge) e(x, y, w + 2, h + 2, edge)
        e(x, y, w, h, fill)
      } else p(a.shape, fill, edge, 3)
      end()
    }
  }
  const show = (k) => !spec.replace.includes(k)
  const dot = (x, y, r, c) => e(x, y, r, r, c)
  function bead(x, y, r, c) {
    dot(x, y, r + 1.6, ink)
    dot(x, y, r, c)
    dot(x - r * 0.28, y - r * 0.35, r * 0.39, cream)
  }
  function rod(x, y, u, v, r, c) {
    l([x, y, u, v], ink, r + 3.4)
    l([x, y, u, v], c, r)
  }
  g.scale(face * scale, scale)
  g.translate(0, -lift * 19)
  move('root')
  if (wheeled && lift === 0 && !tracks?.root) {
    contacts.push('wheel')
    mark('wheel', 0, 0)
  }
  if (wheelBot) {
    courier(g, spec, m, part, mark, move)
    return { pixels: g.pixels, owners: g.owners, points, contacts }
  }
  const mage = spec.hat === 'wizard',
    spirit = spec.head === 'mask',
    bird = spec.head === 'owl'
  const aviator = spec.goggles,
    hood = spec.hat === 'hood'
  const runner = spec.head === 'fox',
    strideBeat = cos(2 * q)
  const sideZ = sin((idx * PI) / 4)
  const bob = sin(q) * 1.5 + (1 - strideBeat) * speed * (runner ? 4 : mage ? 1.7 : 2.7) + land * 6
  const height =
    spec.build === 'tall' ? 49 : spec.build === 'round' ? 32 : spec.head === 'rabbit' ? 34 : 38
  const rootY = -height + bob - (hovering ? 11 + sin(q) * 5 : 0)
  const lean =
    side *
    (speed * (runner ? 0.39 : mage ? 0.095 : 0.17) +
      look * 0.07 +
      0.055 * sin(q) * wave +
      lift * (runner ? 0.27 : 0.1))
  const width = spec.build === 'round' ? 1.21 : spec.build === 'tall' ? 0.88 : 1
  const near = back ? 1 : -1
  // Screen projection of a periodic stride. A planted foot retreats exactly as
  // far as the world advances. Only the returning foot follows the swing arc.
  function leg(sign) {
    const u = (phase + (sign > 0 ? 0.5 : 0)) % 1
    const planted = u < 0.5
    const advance = ((planted ? 0.25 - u : smooth((u - 0.5) * 2) * 0.5 - 0.25) * stride) / scale
    const arc = (planted ? 0 : sin(tau * (u - 0.5))) * speed
    const dx = sign * (runner ? 14 : 10) * (1 - 0.65 * side),
      x = dx + side * advance + sign * lift * (runner ? 19 : 9) - arc * side * (runner ? 10 : 4)
    const y =
      projection * (sideZ * advance - sign * side * 6) -
      arc * (runner ? 22 : 16) -
      lift * (sign > 0 ? 19 : 7)
    const name = sign < 0 ? 'footL' : 'footR'
    mark(name, x, y)
    if (!lift && !tracks?.root && (planted || !speed)) contacts.push(name)
    const hx = dx * 0.68,
      hy = rootY + 3
    const ux = x - hx,
      uy = y - 8 - hy,
      len = hypot(ux, uy) || 1
    const bend = Math.sqrt(max(0, (height * 0.5) ** 2 - len * len * 0.25))
    const kx = (hx + x) / 2 + (uy / len) * bend * side + (1 - side) * sign * 3
    const ky = (hy + y - 8) / 2 - (ux / len) * bend * side
    const c = sign === near ? leather : dark
    at(hx, hy)
    if (show('leg')) {
      rod(0, 0, kx - hx, ky - hy, 16, shadow)
      rod(kx - hx, ky - hy, x - hx, y - hy - 7, 14, c)
      at(x - hx, y - hy - 6, arc * (runner ? 0.91 : 0.36) + lift * sign * 0.42)
      if (runner) {
        p([-10, -17, 9, -14, 8, -7, 15, -5, 18, 0, 17, 5, -11, 5], dark, ink, 3)
        p([-8, -14, 6, -13, 4, -6, 10, -4, 14, 0, 8, 2, -7, 1], c)
        l([-10, -14, 5, -12], leather, 5)
        l([-8, -15, 6, -13], gold, 2)
        l([-5, -8, 3, -7], peach, 2)
        l([-5, -5, 3, -4], peach, 2)
        l([-8, 2, 12, 2, 16, 0], sign === near ? cream : leather, 2)
      } else {
        p([-10, -12, 7, -12, 9, -6, 12 + side * 5, -3, 12 + side * 5, 5, -10, 5], dark, ink, 3)
        p([-8, -11, 6, -11, 7, -5, 11 + side * 5, -2, 11 + side * 5, 2, -6, 2], c)
        l([-7, -11, 5, -11], peach, 2)
        l([-7, -9, 6, -9], gold, 2.4)
        l([-7, 4, 8 + side * 5, 4], ink, 2)
        l([1, -3, 6 + side * 4, 0], peach, 2)
      }
      end()
    }
    part('leg')
    end()
  }
  function limb(sign) {
    const front = sign === near
    const swing = cos(q - 0.18) * speed * sign * (hovering ? 0.16 : mage ? 0.57 : 1)
    const w = front ? wave : 0
    const u = sign * 18 * (1 - side * 0.44) * width,
      v = -18 + sign * side * 3
    const flare = spirit ? 11 + sin(q + sign) * 6 : mage ? 6 : 0
    const elbowX = sign * (6 + 10 * w) + side * (swing * 15 - 7) - (runner ? side * speed * 9 : 0)
    const elbowY = 13 - 9 * w - 4 * lift - 6 * abs(swing)
    const [extraX, extraY, angle] = offset(tracks?.[front ? 'left' : 'right'], phase)
    const handX =
      extraX +
      sign * (9 + 14 * w + flare) +
      side * (swing * (runner ? 35 : 29) + 4) +
      w * sin(q * 4) * 8
    const handY =
      extraY +
      25 -
      flare -
      15 * abs(swing) -
      max(0, swing) * (runner ? 26 : 10) -
      41 * w -
      16 * lift +
      2 * sin(q + sign) +
      3 * sideZ * swing
    at(u, v)
    if (show('arm') && mage) {
      p(
        [
          -9,
          -4,
          8,
          -8,
          handX + sign * 15,
          handY + 10,
          handX,
          handY + 15,
          handX - sign * 14,
          handY + 4,
        ],
        shadow,
        ink,
        3,
      )
      p(
        [
          -8,
          -3,
          8,
          -6,
          handX + sign * 10,
          handY + 6,
          handX + sign * 4,
          handY + 8,
          handX - sign * 7,
          handY,
        ],
        coat,
      )
      l([handX - sign * 11, handY + 3, handX, handY + 11, handX + sign * 13, handY + 7], gold, 3)
      l([-5, -2, handX - sign * 5, handY - 9], shine, 3)
    } else if (show('arm') && (bird || spirit)) {
      const r = sign * 9
      p(
        [-r, -4, r, -4, handX + r, handY + 6, handX, handY + 2, handX - r, handY + 4],
        shadow,
        ink,
        3,
      )
      p([-r * 0.5, -4, r * 0.6, -4, handX + r * 0.5, handY - 2, handX - r * 0.6, handY], coat)
      l([handX - r, handY - 3, handX + r, handY - 5], gold, 2.6)
    } else if (show('arm')) {
      rod(0, 0, elbowX, elbowY, 17, front ? coat : shadow)
      rod(elbowX, elbowY, handX, handY, 12, front ? leather : dark)
      e(0, 1, 8, 7, front ? coat : shadow)
      l([-5, -2, 1, -5, 5, -3], shine, 2)
      l([elbowX - 4, elbowY, elbowX + 4, elbowY - 1], gold, 3)
    }
    part('arm')
    at(handX, handY, angle + sign * 0.15 + w * sin(q * 4) * 0.5)
    mark(sign < 0 ? 'left' : 'right', 0, 0)
    if (show('hand') && (bird || spirit)) {
      if (spirit) bead(0, 4, 4, eyes)
      else for (const i of [-1, 0, 1]) e(i * 4, 4, 2, 5, gold)
    } else if (show('hand') && mage) {
      e(0, 0, 7, 8, ink)
      e(0, 0, 5, 6, fur)
      if (w > 0.45)
        for (let j = -1; j < 2; j++) rod(j * 3, -3, j * 5, -8 - (1 - abs(j)) * 3, 2.3, fur)
    } else if (show('hand')) {
      e(0, 0, 9, 9, ink)
      e(0, 0, 7, 7, front ? leather : dark)
      e(2, -3, 5, 3, front ? peach : leather)
      dot(-sign * 5, -1, 3.8, front ? leather : dark)
      dot(3 * sign, -2, 2.4, peach)
      if (w > 0.45)
        for (let j = -1; j < 2; j++) rod(j * 3, -3, j * 5, -8 - (1 - abs(j)) * 3, 2.3, leather)
    }
    part('hand')
    end()
    end()
  }
  function tail() {
    at(-7 * side, 0, 0.13 * sin(q - 0.7) - lean * 0.97 + speed * 0.19 * side)
    move('tail')
    if (show('tail') && spec.tail !== 'none') {
      const fluffy = spec.tail !== 'thin'
      const trail = []
      for (let i = 0; i < 19; i++) {
        const u = i / 18,
          x = -(39 + side * 23) * sin(u * 1.92) + 7 * u * sin(q - u * 3)
        const y = 11 * sin(u * 4) - u * u * 43 + u * 11 * sin(q - u * 3 + 1) + u * speed * 18
        const r = fluffy ? 3 + 13 * sin(PI * u) ** 0.9 : 4.7
        trail.push({
          x,
          y,
          r,
          c: i > 13 ? cream : spec.tail === 'striped' && i % 6 < 3 ? deep : fur,
        })
      }
      for (const { x, y, r } of trail) dot(x, y, r + 2, ink)
      for (const { x, y, r, c } of trail) dot(x, y, r, mix(c, ink, 0.31))
      for (const { x, y, r, c } of trail) dot(x - 1, y - r * 0.21, r * 0.79, c)
      for (const { x, y, r, c } of trail.slice(4, 14))
        dot(x - 2, y - r * 0.57, r * 0.2, mix(c, cream, 0.48))
      if (fluffy) {
        const { x, y } = trail[14]
        p(
          [
            x - 9,
            y + 1,
            x - 5,
            y + 10,
            x - 3,
            y + 6,
            x + 1,
            y + 12,
            x + 3,
            y + 4,
            x + 7,
            y + 6,
            x + 6,
            y - 2,
          ],
          cream,
        )
      }
    }
    part('tail')
    end()
  }
  function wing(sign) {
    const extent = (1 - side * 0.25) * sign * (0.85 + 0.26 * sin(q * 2))
    at(0, -18, sign * (0.21 * sin(q * 2 + 0.6) + 0.035))
    g.scale(extent, spirit ? 1.2 : 1)
    move('wing')
    if (show('wing') && spec.wings !== 'none') {
      const moth = spec.wings === 'moth'
      const outline = moth
        ? [0, 3, 18, -23, 54, -50, 71, -49, 77, -41, 74, -22, 64, -6, 39, 4, 19, 6]
        : [0, 2, 18, -18, 66, -54, 61, -34, 73, -36, 53, -15, 66, -19, 45, 2, 20, 10]
      p([4, 3, 43, -5, 62, 12, 56, 28, 44, 32, 28, 24], shadow, ink, 3)
      p([14, 5, 46, 2, 56, 16, 42, 25], coat)
      p(outline, shadow, ink, 4)
      p([7, 0, 28, -24, 57, -43, 68, -39, 65, -21, 56, -10, 34, 0], coat)
      for (let j = 0; j < 4; j++) l([8, 1, 35, -6 - j * 4, 63 + j * 2, -9 - j * 9], shine, 2)
      if (moth) {
        p([9, -2, 32, -26, 60, -45, 72, -44, 55, -40, 32, -21], gold)
        p([36, -1, 62, -8, 71, -20, 66, -9, 58, -4], gold)
        p([25, 11, 39, 24, 52, 21, 57, 15, 51, 26, 40, 28], shine)
        for (const i of [0, 1, 2]) l([24 + i * 6, -10 - i * 5, 31 + i * 5, -14 - i * 6], cream, 2.4)
        for (const [x, y, r] of [
          [51, -25, 11],
          [43, 14, 7],
        ]) {
          bead(x, y, r, gold)
          dot(x + 1, y, r * 0.72, ink)
          dot(x + 1, y, r * 0.43, accent)
          dot(x - 2, y - 2, 2, cream)
        }
        for (let i = 0; i < 5; i++) dot(70 - i * 2, -35 + i * 6, 1.8, cream)
      }
    }
    part('wing')
    end()
  }
  function cloth() {
    if (!spec.scarf || !show('collar')) return
    const top = [],
      bottom = [],
      lit = [],
      shade = []
    for (let i = 0; i <= 26; i++) {
      const u = i / 26,
        amp = sin(9 * u - q) * u * (5 + speed * 3)
      const x = -6 * side - (side * 43 + 17) * u + 4 * u * sin(q + u * 4)
      const y = -24 + (24 - 19 * side - 16 * speed) * u + amp + 2 * cos(5 * u - q)
      const w = (13 - 4 * u) * (i === 26 ? 0.24 : 1)
      top.push(x, y)
      bottom.unshift(x + w * (1 - side), y + w)
      lit.push(x, y + 1)
      shade.push(x + w * 0.6 * (1 - side), y + w * 0.67)
    }
    p(top.concat(bottom), accent, ink, 3)
    p(shade.concat(bottom), fold)
    l(lit, mix(accent, cream, 0.37), 2.3)
  }
  function mantle() {
    if (!show('body')) return
    const trail = side * (16 + speed * 23) + sin(q - 0.6) * 6
    if (mage || hood) {
      at(0, -24, 0.06 * sin(q))
      p(
        [
          -14,
          0,
          -28 - trail,
          29,
          -32 - trail,
          43,
          -14 - trail,
          39,
          -6 - trail,
          46,
          16 - trail,
          37,
          25,
          32,
          14,
          0,
        ],
        shadow,
        ink,
        3,
      )
      p(
        [-11, 1, -22 - trail, 25, -25 - trail, 36, -9 - trail, 31, 2 - trail, 36, 13, 28, 8, 1],
        coat,
      )
      l([-27 - trail, 38, -14 - trail, 34, -5 - trail, 41, 12 - trail, 34], gold, 2)
      l([-18 - trail, 28, -7, 7, -4, 26], shine, 3)
      if (back && mage) {
        dot(-trail * 0.5, 20, 8, gold)
        dot(-trail * 0.5 + 4, 17, 7, coat)
      }
      end()
    }
  }
  function torso() {
    g.scale(width, 1)
    if (show('body')) {
      if (hovering && bird) {
        e(0, -5, 25, 28, ink)
        e(0, -5, 23, 26, deep)
        e(0, 0, 18, 21, back ? fur : cream)
        for (const i of [-1, 0, 1])
          for (const j of [0, 1])
            l([i * 9 - 3, j * 7, i * 9, j * 7 + 3, i * 9 + 3, j * 7], back ? deep : fur, 2)
        for (const i of [-1, 1]) for (const j of [-1, 0, 1]) e(i * 11 + j * 4, 20, 2.5, 4, gold)
      } else if (hovering) {
        for (const i of [-1, 1]) {
          const x = 25 * i + sin(q - 0.7) * 7
          p([i * 7, -18, x, 10, x + i * 7, 30, x - i * 10, 20, 0, -5], shadow, ink, 3)
          l([i * 11, -10, x, 16, x + i * 3, 23], gold, 2)
        }
        p(
          [-13, -26, -22, -3, -30, 18, -17, 13, -8, 23, 2, 16, 13, 24, 27, 13, 19, -9, 13, -26],
          shadow,
          ink,
          3,
        )
        p([-9, -25, -14, -2, -23, 10, -10, 8, -3, 17, 5, 10, 14, 16, 18, 8, 8, -23], coat)
        l([-23, 10, -11, 6, -4, 13, 4, 6, 13, 12, 20, 8], gold, 2)
        if (spirit) {
          p([-14, -20, 0, -8, 15, -20, 10, 1, 0, 10, -10, 1], shadow)
          l([-18, -19, 0, -3, 18, -19], gold, 3)
          for (const i of [-1, 1]) l([i * 8, -7, i * 13, 6], shine, 3)
          bead(0, 0, 4, eyes)
        }
      } else if (aviator) {
        p([-16, -24, -23, -10, -20, 6, -6, 9, 15, 7, 21, 0, 17, -22], dark, ink, 4)
        p([-14, -24, -19, -10, -16, 1, 13, 2, 19, -9, 16, -24], coat)
        l([-18, 3, -4, 6, 16, 3], cream, 5)
        l([-16, -21, 6 * side, -5, 16, -21], shadow, 8)
        l([-16, -22, 5 * side, -9, 16, -22], shine, 4)
        l([-17, -14, 14, 2], dark, 6)
        l([-17, -14, 14, 2], leather, 3)
        bead(-6, -9, 3, gold)
        p([-22, -6, -12, -6, -10, 4, -21, 5], leather, ink, 3)
        l([-21, -4, -12, -4], peach, 2)
      } else if (mage || hood) {
        p([-14, -26, -25, 11, -8, 15, 3, 11, 22, 12, 16, -23], shadow, ink, 3)
        p([-12, -20, -18, 6, -2, 11, 12, 5, 16, -22], coat)
        l([-21, 8, -8, 11, 4, 7, 18, 9], gold, 2)
        l([-14, -19, 6, 10], shine, 4)
        l([-17, -5, 0, -3, 16, -6], accent, 6)
        bead(3, -4, 4, gold)
      } else {
        p(
          [-13, -28, -19, -16, -16, -3, -21, 9, -7, 11, 1, 6, 8, 11, 20, 7, 16, -14, 10, -27],
          shadow,
          ink,
          3,
        )
        p([-11, -23, -16, -15, -12, 4, 1, 1, 15, 5, 13, -17], coat)
        l([-13, -16, -9, -22, 0, -23], shine, 3)
        l([-16, -3, -4, -1, 16, -4], dark, 6)
        l([-15, -4, 0, -3, 14, -5], leather, 3)
        bead(5 * side, -3, 3, gold)
      }
      if (!back) {
        l([4 * side, -18, 8 * side, -6], shine, 2)
        bead(6 * side, -12, 3, accent)
      } else l([-10, -19, 0, -11, 10, -19], shine, 2)
    }
    part('body')
  }
  function crown() {
    at(0, -20)
    move('crown')
    if (show('crown')) {
      if (spec.crest === 'horns' || spec.crest === 'antenna')
        for (const s of [-1, 1]) {
          const path = [10 * s, 4, 16 * s, -8, 27 * s, -14, 30 * s, -27]
          l(path, ink, 7)
          l(path, gold, 4)
          if (spec.crest === 'horns') {
            l([17 * s, -9, 13 * s, -20, 17 * s, -26], gold, 4)
            l([26 * s, -13, 34 * s, -15, 38 * s, -20], gold, 3)
            l([16 * s, -9, 26 * s, -15], cream, 2)
          } else bead(30 * s, -27, 4, eyes)
        }
      if (spec.crest === 'sprout') {
        l([0, 5, 2, -15], ink, 4)
        p([2, -8, 4, -18, 21, -24, 18, -14, 9, -9], '#7cca65', ink, 3)
        p([1, -11, -8, -21, -21, -22, -14, -12], '#42aa72', ink, 3)
      }
      if (spec.hat === 'wizard') {
        const a = sin(q - 1) * 0.08
        at(0, 0, a)
        l([-36, -27, -37, -16], gold, 2)
        bead(-37, -14, 4, gold)
        p(
          [-25, 0, -15, -24, -24, -32, -39, -25, -30, -41, -13, -43, 6, -35, 21, -1],
          shadow,
          ink,
          3,
        )
        p([-15, -38, 3, -32, 17, -2, -2, -3], coat)
        l([-18, -8, 12, -10], accent, 6)
        bead(7, -10, 4, gold)
        l([-28, -38, -14, -40, -3, -35], shine, 3)
        dot(0, -23, 6, gold)
        dot(3, -26, 5, coat)
        end()
        e(0, 2, 43, 10, ink)
        e(0, 0, 41, 8, shadow)
        e(-1, -3, 39, 6, coat)
        l([-36, -2, -12, -7, 8, -7], shine, 3)
        l([-28, 3, 0, 6, 35, 3], gold, 2)
        bead(15, -7, 6, gold)
        dot(15, -7, 4, accent)
        dot(14, -9, 1.8, cream)
      }
      if (hood) {
        p(
          [
            -30, -1, -31, -15, -18, -28, -2, -32, 19, -27, 31, -16, 33, 6, 17, -1, 0, -7, -19, 0,
            -31, 17,
          ],
          shadow,
          ink,
          3,
        )
        p([-29, -3, -25, -17, -14, -27, 2, -29, 21, -21, 28, -7, 6, -13, -10, -10], coat)
        l([-22, -13, -13, -21, 0, -24], shine, 3)
        bead(2, -11, 5, gold)
        if (back) {
          e(0, 15, 32, 26, shadow)
          e(-3, 10, 28, 21, coat)
          l([-19, 13, -4, 24, 12, 15], shine, 3)
        }
      }
      if (spec.hat === 'cap') {
        e(0, -1, 29, 12, ink)
        e(0, -2, 27, 10, coat)
        l([-20, -6, -11, -10, -4, -10], shine, 3)
        e(9 * side, 4, 27, 4, shadow)
        bead(4, -3, 5, gold)
      }
      if (spec.goggles) {
        l([-28, 2, 27, 2], ink, 10)
        l([-28, 2, 27, 2], leather, 7)
        l([-26, -1, 26, -1], peach, 1.5)
        if (!back)
          for (const s of [-1, 1]) {
            const x = s * 12 + side * 7
            bead(x, 1, 11, leather)
            dot(x, 1, 9.5, gold)
            dot(x, 1, 8, ink)
            dot(x, 1, 6.6, '#245677')
            e(x + 1, 3, 5, 3, '#40b8b1')
            l([x - 4, 1, x, -3], cream, 3)
            dot(x + 3, 1, 1.5, cream)
          }
      }
    }
    part('crown')
    end()
  }
  function head() {
    portrait(g, spec, m, { ink, dark, cream, gold, peach, deep, light, shadow, shine }, part, show)
    g.layer(4)
    crown()
  }
  g.layer(0)
  if (!hovering && !wheeled) {
    leg(-near)
    leg(near)
  }
  if (wheeled) {
    e(0, -18, 18, 19, ink)
    e(0, -18, 14, 15, shadow)
    bead(0, -18, 9, gold)
    at(0, -18, q)
    l([-6, 0, 6, 0], ink, 3)
    end()
  }
  at(0, rootY, lean + (action === 'bow' ? look * side * 0.24 : 0))
  mark('hips', 0, 0)
  move('torso')
  mark('chest', 0, -18)
  if (!back) {
    mantle()
    tail()
    for (const s of [-1, 1]) wing(s)
    part('back')
  }
  g.layer(2)
  if (!back) cloth()
  g.layer(1)
  limb(-near)
  at(0, 0)
  torso()
  end()
  if (back) {
    g.layer(0)
    mantle()
    tail()
    for (const s of [-1, 1]) wing(s)
    part('back')
  }
  g.layer(1)
  limb(near)
  g.layer(2)
  at(0, -24)
  if (spec.scarf && show('collar')) {
    e(0, 0, 23, 10, ink)
    e(0, -1, 22, 9, fold)
    p([-21, -6, -8, -9, 15, -9, 21, -4, 16, 1, 6, 6, -15, 2], accent)
    l([-17, -4, 0, 0, 12, -2], mix(accent, cream, 0.38), 2)
  }
  part('collar')
  end()
  if (back) cloth()
  g.layer(3)
  at(
    5 * side,
    -47 + sin(q - 0.5) * 1.7 + 0.9 * speed * cos(q * 2),
    look * 0.21 - 0.06 * sin(q) - lean * (runner ? 0.82 : 0.55),
  )
  move('head')
  mark('head', 0, 0)
  head()
  end()
  end()
  g.finish()
  return { pixels: g.pixels, owners: g.owners, points, contacts }
}
