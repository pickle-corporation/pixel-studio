// Articulated wheel, visor and scarf from the original Coursier study.
import { mix } from './brief.mjs'
export function courier(g, spec, motion, part, mark, move) {
  const { PI, sin, cos, min, max, round } = Math,
    tau = 2 * PI
  const { joint: tx, restore: end, ellipse: circle, poly: shape, line } = g
  const dot = (x, y, r, c) => circle(x, y, r, r, c)
  const b = (x, y, w, h, c) => shape([x, y, x + w, y, x + w, y + h, x, y + h], c)
  const ink = '#170f23',
    dark = '#292138',
    tire = '#453841',
    rub = '#665054',
    brass = '#a3572c',
    copper = '#dc8546',
    gold = '#ffbc55',
    honey = '#ffe798',
    pearl = '#fff6d8',
    mint = spec.coat,
    patina = mix(mint, ink, 0.35),
    moss = mix(mint, ink, 0.62),
    glint = mix(mint, pearl, 0.52),
    iron = '#615566',
    tin = '#b49a7e',
    red = spec.accent,
    coral = mix(red, pearl, 0.33),
    wine = mix(red, ink, 0.44)
  const { phase: pose, back, side, face, blink, wave, speed, look, land: take } = motion
  const jolt = sin(pose * tau * 2) * speed * 2
  const wheelDistance = (round((motion.stride / (tau * 26 * 0.67)) * 3) * tau * 26 * pose) / 3
  function details() {
    mark('head', 0, 0)
    part('head')
    if (!back) part('face')
    tx(0, -21, sin(tau * pose) * 0.13)
    if (spec.crest === 'antenna') {
      line([-3, 2, -7, -13], ink, 4)
      line([-3, 2, -7, -13], tin, 1.3)
      dot(-7, -14, 5, ink)
      dot(-7, -14, 4, red)
      dot(-8, -15, 2, honey)
    }
    move('crown')
    part('crown')
    end()
  }
  function pivot(x, y, r = 4) {
    dot(x, y, r + 1, ink)
    dot(x, y, r, brass)
    dot(x - 0.5, y - 0.7, r * 0.72, tin)
    dot(x, y, r * 0.45, dark)
    b(x - r * 0.5, y - r * 0.8, 2, 1, pearl)
  }
  function wheel(angle) {
    tx(1, -26)
    circle(1, 0, 25.5, 26.8, ink)
    circle(1, 0, 24, 25, tire)
    for (let i = 0; i < 15; i++) {
      const a = angle + (i * tau) / 15
      if (cos(a) < 0) continue
      let L = 19 * cos(a),
        R = 19 * cos(a + 0.26),
        T = 24 * sin(a),
        B = 24 * sin(a + 0.26)
      shape(
        [L - 5, T - 1, L + 6, T, L + 8, B - 1, R - 1, B, R - 4, B - 1],
        T < 2 ? rub : dark,
        ink,
        1.3,
      )
      line([L - 4, T, L + 3, T + 1], T < 2 ? '#937364' : rub, 1.4)
    }
    circle(-5, 0, 19.5, 26, ink)
    circle(-5, 0, 17.7, 23.4, tire)
    circle(-5, 0, 15, 20, dark)
    circle(-5, 0, 13, 17, patina)
    circle(-5, 0, 11.8, 15.4, ink)
    tx(-5, 0)
    g.scale(0.76, 1)
    g.rotate(angle)
    for (let i = 0; i < 9; i++) {
      g.rotate(tau / 9)
      shape([-2, -5, -4, -16, 1, -17, 2, -6], mint)
      line([-2, -6, -3, -14], glint, 1.2)
    }
    b(-2, -22, 4, 3, copper)
    end()
    circle(-5, 0, 7.5, 9, ink)
    circle(-5, 0, 6, 7.4, brass)
    circle(-5, 0, 4.6, 6, gold)
    end()
  }
  function bar(x, y, u, v, r, c) {
    line([x, y, u, v], ink, r + 3)
    line([x, y, u, v], c, r)
    line([x - 1, y - 1, u - 1, v - 1], tin, r * 0.32)
  }
  function suspension(j) {
    const a = -18 - j * 0.18,
      y = -54 + j
    bar(a, y, -18, -32, 7, iron)
    for (let i = 0; i < 4; i++) {
      let k = y + 2 + (i * (18 - j)) / 4
      line([a - 5, k + 2, a + 3, k], ink, 4)
      line([a - 4, k + 1, a + 3, k - 0.5], i > 1 ? copper : gold, 2.4)
    }
    bar(-18, -31, -4, -26, 7, patina)
    pivot(-18, -31, 3)
    pivot(-4, -26, 4)
  }
  function shell() {
    shape(
      [
        -30, 0, -28, -10, -20, -22, -9, -28, 3, -30, 18, -27, 28, -19, 35, -6, 36, 6, 33, 12, 10, 5,
        -11, 0,
      ],
      ink,
      ink,
      3,
    )
    shape(
      [-29, -3, -24, -17, -10, -26, 2, -29, 18, -26, 28, -19, 34, -8, 35, 7, 16, 1, -8, -4],
      moss,
    )
    shape(
      [-27, -7, -22, -17, -7, -26, 5, -28, 19, -24, 29, -17, 33, -7, 31, 2, 15, -3, -10, -7],
      mint,
    )
    shape([-27, -7, -24, -16, -15, -23, 0, -28, -10, -22, -18, -11], glint)
    shape([3, -28, 11, -27, 17, -20, 23, -2, 16, -3, 10, -20], pearl)
    shape([16, -3, 23, -2, 24, 4, 17, 2], tin)
    line([-28, -4, -12, -6, 15, 0, 31, 5], ink, 1.4)
    line([-26, -13, -20, -20, -12, -24], honey, 2)
    for (let i = 0; i < 3; i++) line([-3 - i, -18 + i * 4, 5 - i, -17 + i * 4], ink, 2.4)
    for (let [x, y] of [
      [-21, -9],
      [11, -13],
      [28, -11],
      [-16, -16],
      [2, -22],
      [31, -3],
    ]) {
      b(x, y, 3, 2, brass)
      b(x + 1, y - 1, 2, 1, copper)
    }
    pivot(25, -6, 2.6)
    pivot(-15, -12, 2.5)
  }
  function scarf(t, v, dip) {
    for (let layer = 1; layer >= 0; layer--) {
      const n = layer ? 63 : 78,
        top = [],
        lo = [],
        shade = [],
        hi = []
      for (let i = 0; i <= n; i += 2) {
        let u = i / n,
          k = i * 0.119 - t * tau * (1 + layer) + layer * 2.7
        let y =
          -25 +
          layer * 6 +
          u * (8 - 17 * v + layer * 4 + dip * 6) +
          sin(k) * (3 + 5 * u) +
          sin(k + i * 0.12) * 3.2 * u +
          4 * u * sin(tau * t)
        let x = -6 - i * (0.83 + v * 0.17),
          w = (layer ? 7 : 10) * (1 - 0.19 * cos(k)) * (1 - 0.32 * u) + 3
        if (u > 0.84) w *= min(1, (1.02 - u) * 6)
        top.push(x, y)
        hi.unshift(x, y + max(1, w * 0.15))
        shade.push(x, y + w * 0.65)
        lo.unshift(x, y + w)
      }
      shape(top.concat(lo), layer ? wine : red, ink, 2)
      shape(shade.concat(lo), wine)
      shape(top.concat(hi), layer ? red : coral)
    }
  }
  function wrap() {
    shape(
      [-21, -32, -14, -39, 8, -39, 28, -31, 26, -23, 20, -18, 8, -19, -7, -24, -19, -22],
      wine,
      ink,
      2.5,
    )
    shape(
      [-19, -32, -12, -37, 0, -37, 20, -29, 28, -30, 24, -25, 16, -23, 7, -24, -10, -29, -17, -27],
      red,
    )
    shape([-16, -33, -9, -36, 0, -35, 19, -28, 10, -29, -5, -33], coral)
    line([-12, -26, 9, -21, 18, -20, 22, -21], red, 2.5)
    shape([-25, -25, -22, -34, -16, -34, -11, -30, -15, -23, -22, -22], red, wine)
    line([-23, -31, -18, -33, -15, -31], coral, 2)
  }
  function lens(x, y, r, blink, look) {
    tx(x, y)
    g.scale(r / 16, r / 16)
    circle(0, 0, 17, 19, ink)
    circle(0, 0, 15.5, 17.3, brass)
    circle(-0.4, -1, 14.7, 16, tin)
    circle(0, 1.5, 14.3, 15.7, iron)
    circle(0, 0, 13, 15, ink)
    circle(0, 0, 11, 13, '#231323')
    line([-12, -10, -7, -15, 2, -17], honey, 2.3)
    line([8, 13, 12, 10], copper, 2)
    circle(-6, -6, 3, 5, '#4c3844', 0.5)
    const u = 3 + 1.6 * look,
      v = look * 4
    circle(u, v, 8, 10 * (1 - blink), brass)
    g.save()
    g.translate(u, v)
    g.scale(1, max(0.08, 1 - blink))
    circle(0, 0, 5.3, 8.6, spec.eyes)
    circle(0.5, -1, 4.4, 7, mix(spec.eyes, pearl, 0.4))
    b(-2, -6, 6, 9, pearl)
    b(1, -7, 4, 4, '#ffffff')
    g.restore()
    b(-8, -9, 3, 2, '#b3c2b9')
    end()
  }
  function head(t, look, blink) {
    // Twin optical pods. Upper steel visors follow the gaze.
    shape([-26, -3, -22, -13, 4, -21, 24, -17, 33, -9, 30, 8, 7, 16, -20, 11], moss, ink, 3)
    shape([-25, -5, -20, -14, 5, -21, 28, -16, 7, -12, -6, 8, -22, 8], mint)
    shape([-22, -10, -15, -16, 4, -21, 14, -20, 0, -16, -17, -10], glint)
    shape([-10, -19, -5, -20, -12, -12, -15, 5, -19, 6, -17, -10], pearl)
    b(-21, -3, 3, 4, copper)
    b(-17, 5, 4, 2, brass)
    pivot(-20, 5, 3.8)
    lens(23, 1, 12, blink, look)
    lens(0, -2, 16, blink, look)
    for (let k = 0; k < 2; k++) {
      tx(k ? 24 : 0, k ? -10 : -16, (k ? 0.27 : -0.18) + look * 0.15)
      if (k) g.scale(0.72, 0.72)
      shape([-16, 3, -11, -3, 0, -6, 14, -5, 20, -1, 17, 2, 5, 0, -6, 2, -13, 6], moss, ink, 2)
      shape([-13, 1, -9, -3, 1, -5, 13, -4, 18, -2, 1, -2], mint)
      line([-11, -2, -1, -5, 10, -5], honey, 1.8)
      b(11, -4, 4, 2, copper)
      end()
    }
    pivot(-14, 7, 2.5)
  }
  function arm(root, elbow, hand, near, ang) {
    const [x, y] = root,
      [u, v] = elbow
    tx(...hand)
    move(near ? 'left' : 'right')
    const dest = g.point(0, 0)
    end()
    const [a, c] = g.localPoint(...dest)
    bar(x, y, u, v, 5, iron)
    pivot(x, y, 5)
    pivot(u, v, 3.4)
    bar(u, v, a, c, 6, near ? patina : brass)
    line([u - 1, v - 2, a - 1, c - 2], near ? glint : gold, 1.8)

    tx(...hand)
    move(near ? 'left' : 'right')
    g.rotate(near ? 0.34 : ang)
    mark(near ? 'left' : 'right', 0, 0)
    part('hand')
    dot(0, 0, 6, ink)
    dot(-1, -1, 4.4, brass)
    {
      line([-4, 0, -7, 5, -5, 9], ink, 5)
      line([-4, 0, -7, 5, -5, 9], tin, 2.6)
      line([3, 1, 5, 5, 3, 9], ink, 5)
      line([3, 1, 5, 5, 3, 9], copper, 2.6)
    }
    end()
  }
  function drawCourier(x, y, t, dist, speed, jolt, look, take, brake, launch) {
    const j = round(sin(t * tau * 2) * 0.8 + jolt + take * 5 + brake * 4 + launch * 4)
    const lean = 0.08 * speed + 0.11 * look + 0.08 * take - 0.14 * brake + 0.15 * launch
    tx(round(x), round(y))
    g.layer(0)
    wheel(dist / 26)
    g.layer(1)
    suspension(j)
    tx(-2, -45 + j, lean)
    move('torso')
    mark('chest', 0, -18)
    mark('hips', 0, 0)
    part('back')
    g.layer(2)
    if (spec.scarf) scarf(t, speed, look)
    g.layer(1)
    arm(
      [27, -12],
      [39, -3 + take * 2],
      [49 + speed * 2, -12 + take * 12 + sin(t * tau) * 1.8 + look * 6],
      false,
      -1.62 + take * 1.1 - 0.41 * launch,
    )
    shell()
    part('body')
    const hx = 9 + look * 7,
      hy = -55 + look * 6 + sin(t * tau) * 1.4
    bar(0, -27, hx, hy, 8, iron)
    pivot(4, -39, 5)
    if (spec.scarf) {
      g.layer(2)
      wrap()
      g.layer(1)
    }
    arm(
      [-13, -20],
      [-29, -8 + sin(t * tau * 2) * 2],
      [-31 - speed * 10 + look * 7, 4 + 4 * cos(t * tau) - speed * 4 - wave * 34],
      true,
    )
    tx(hx, hy, 0.05 + 0.34 * look - 0.16 * launch + 0.035 * sin(t * tau))
    g.layer(3)
    move('head')
    head(t, look, blink)
    details()
    end()
    end()
    end()
  }
  function crossing(front, side) {
    const t = pose,
      osc = sin(t * tau * 2) + jolt + take * 4,
      ax = side * 12

    const spin = (front ? -1 : 1) * wheelDistance
    // The tread moves vertically while the sidewall narrows in perspective.
    tx(0, -26)
    if (side > 0.16) {
      tx(-side * 8, 0)
      g.scale(0.28 + 0.7 * side, 1)
      wheel(wheelDistance / 26)
      end()
    }
    tx(5 * side, 0)
    circle(0, 0, 15, 26, ink)
    for (let i = 0; i < 17; i++) {
      const a = (i * tau) / 17 + spin / 26
      if (cos(a) < 0) continue
      const v = sin(a) * 24,
        h = max(1, cos(a) * 7),
        w = 10 + cos(a) * 4
      shape(
        [
          -w,
          v - h / 2,
          0,
          v - h / 2 + 2,
          w,
          v - h / 2,
          w,
          v + h / 2,
          0,
          v + h / 2 + 2,
          -w,
          v + h / 2,
        ],
        v < -3 ? rub : tire,
        ink,
        1.3,
      )
      line(
        [-w + 2, v - h / 2 + 1, 0, v - h / 2 + 3, w - 2, v - h / 2 + 1],
        v < -3 ? tin : iron,
        1.2,
      )
    }
    end()
    end()
    g.layer(1)
    for (const sign of [-1, 1]) {
      const u = sign * 17
      bar(u, -25, u * 1.14, -54 + osc, 6, iron)
      for (let i = 0; i < 4; i++)
        line([u - 4, -35 - i * 4, u + 4, -33 - i * 4], i % 2 ? gold : copper, 2.4)
      pivot(u, -26, 3)
    }
    tx(ax * 0.32, -45 + osc, side * 0.06)
    move('torso')
    mark('chest', 0, -18)
    mark('hips', 0, 0)
    part('back')
    function tails() {
      if (!spec.scarf) return
      g.layer(2)
      for (const k of [-1, 1]) {
        let top = [],
          lo = [],
          shade = []
        for (let i = 0; i <= 24; i++) {
          const v = i / 24,
            p = t * tau * (k === 1 ? 2 : 1) - v * 6
          const u =
            -8 * side -
            v * (side * 47 + k * 8) +
            face * v * (14 * (1 - side) + 6 * sin(p) + 3 * cos(2 * p))
          const y = -29 + v * (39 + 6 * k - 24 * side - 7 * speed) + 3 * v * cos(p)
          const w = (k === 1 ? 7 : 5) * (1 - 0.55 * v ** 4)
          top.push(u - w, y)
          lo.unshift(u + w, y + 2)
          shade.push(u - w * 0.52, y)
        }
        shape(top.concat(lo), wine, '#661525', 2)
        shape(shade.concat(lo), k === 1 ? red : wine)
        line(shade, coral, 1.6)
      }
    }
    if (front) tails()
    g.layer(1)
    for (const sign of [1, -1]) {
      const u = sign * (26 - side * 5),
        v = sign * (39 - side * 10),
        h = sign * (41 - side * 4) + side * 6
      arm(
        [u, -14],
        [v, -4 + sign * sin(t * tau) * 2],
        [h, 8 + sign * 3 * cos(t * tau) + osc - (sign < 0 ? wave * 35 : 0)],
        sign < 0,
        0.12,
      )
    }
    shape(
      [-33, 5, -30, -12, -20, -24, -8, -30, 10, -30, 23, -22, 31, -10, 33, 5, 21, 10, -20, 10],
      moss,
      ink,
      3,
    )
    shape([-29, 0, -26, -13, -13, -25, 12, -26, 26, -13, 30, 1, 16, 5, -17, 5], patina)
    shape([-28, -8, -23, -18, -12, -26, 15, -26, 23, -15, 4, -16, -12, -13], mint)
    line([-27, -8, -21, -19, -12, -24], glint, 2)
    const stripe = (front ? 1 : -1) * side * 21
    shape([stripe - 4, -25, stripe + 4, -25, stripe + 5, 4, stripe - 5, 4], pearl)
    for (let k of [-1, 1]) pivot(k * 23, -4, 3.8)
    if (!front) {
      tx(stripe, -9)
      shape([-13, -6, 10, -6, 13, -3, 13, 9, -12, 9], iron, ink, 2)
      for (let i = 0; i < 3; i++) line([-9, -3 + i * 4, 9, -3 + i * 4], ink, 2)
      end()
    }
    part('body')
    bar(0, -22, ax, -53, 8, iron)
    if (spec.scarf) {
      g.layer(2)
      tx(0, -27)
      shape([-26, -6, -10, -11, 19, -9, 26, -3, 23, 6, 3, 10, -22, 6], wine, ink, 2.5)
      shape([-24, -6, 3, -4, 24, -7, 22, 1, 2, 6, -23, 2], red)
      line([-21, -5, 0, -2, 20, -5], coral, 2.5)
      end()
    }
    if (!front) tails()
    g.layer(1)
    g.layer(3)
    tx(ax, -55 + sin(t * tau) * 1.4, 0.034 * sin(t * tau) + 0.085 * side)
    move('head')
    if (!front && side > 0.18) lens(20 + side * 17, 1, 8 + 5 * side, blink, 0)
    shape(
      [-32, -6, -26, -16, -11, -22, 13, -22, 27, -16, 33, -6, 31, 9, 20, 17, -20, 17, -31, 10],
      moss,
      ink,
      3,
    )
    shape([-30, -6, -24, -15, -9, -20, 12, -20, 26, -14, 29, -5, 23, 9, -22, 9], patina)
    shape([-29, -7, -22, -16, -9, -20, 10, -20, 25, -14, 27, -7, 6, -9, -12, -7], mint)
    line([-25, -12, -14, -18, 5, -19], glint, 3)
    if (front) {
      lens(15 + side * 6, 0, 15 - 4 * side, blink, look)
      lens(-15 + side * 16, 0, 15, blink, look)
      for (const sign of [-1, 1]) line([sign * 28, -11, sign * 19, -18, sign * 4, -18], mint, 4)
    } else {
      tx(-side * 12, 0)
      shape([-6, -20, 5, -20, 6, -9, 5, 14, -5, 14, -7, -9], pearl)
      line([-22, -5, 21, -5], moss, 2)
      for (let i = 0; i < 3; i++) line([-14, -1 + i * 4, -8, -1 + i * 4], ink, 2.3)
      pivot(17, 2, 4)
      end()
      line([-23, -14, -9, -20, 6, -20], honey, 1.7)
      pivot(-25, 3, 3.5)
    }
    details()
    end()
    end()
  }

  if (side === 1) drawCourier(0, 0, pose, wheelDistance, speed, jolt, look, take, 0, 0)
  else crossing(!back, side)
}
