import { mix, fabricResponse } from './brief.mjs'
const { sin, PI, max } = Math
const TAU = 2 * PI
export function paintHuman({
  spec,
  m,
  c,
  path: p,
  line: l,
  oval: o,
  at,
  done,
  link,
  applique,
  facing: F,
  near,
  far,
  side: S,
  rear,
  profile,
  snap,
  headdress,
  lens,
  plate,
  back,
}) {
  const { action: a, t, joints: P, flight } = m,
    q = TAU * t,
    v = a === 'run' ? 1 : a === 'walk' ? 0.45 : 0
  const [x, y] = P.skull,
    [bx, by] = P.pelvis,
    [sx, sy] = P.shoulders
  const tilt = ((-m.tilt * PI) / 180) * S * F + m.roll
  const response = fabricResponse(spec)
  const beat = sin(q * (v ? 2 : 1) - 0.67),
    wind = sin(q - 1.42)
  const ink = '#160f2b',
    deep = '#241539',
    plum = '#4e1838',
    cocoa = '#69213a',
    gold = '#ffb734',
    pale = '#fff4a1',
    ochre = '#bf532a'
  const cloth = spec.coat,
    night = mix(cloth, '#120d32', 0.79),
    shadow = mix(cloth, '#160c50', 0.58),
    violet = mix(cloth, '#241091', 0.27),
    lilac = mix(cloth, '#fecfff', 0.51),
    glint = '#fff5ef',
    lining = '#bf2c62',
    rose = '#ff6992'
  // Preserve the approved copper, emerald and gold ramps. Other hues
  // keep separate shadows, midtones and highlights through every pose.
  const ginger = spec.hair === '#ea7431',
    fair = spec.fur === '#e89764',
    emerald = spec.eyes === '#509e56'
  const copper = ginger ? mix(spec.hair, '#ff440e', 0.38) : spec.hair,
    red = mix(copper, ginger ? '#990727' : '#261538', ginger ? 0.57 : 0.36),
    wine = mix(red, ginger ? '#430b34' : ink, 0.63),
    tangerine = mix(copper, ginger ? '#ffb83c' : '#fff3df', 0.48),
    peach = mix(spec.fur, '#fff0cc', fair ? 0.72 : 0.19),
    blush = fair ? '#ec856f' : mix(spec.fur, '#a32a4e', 0.39),
    warm = mix(spec.fur, '#ffb898', fair ? 0.72 : 0.09)
  const gem = emerald ? mix(spec.eyes, '#04eaac', 0.67) : mix(spec.eyes, glint, 0.18),
    green = mix(spec.eyes, emerald ? '#005250' : ink, 0.66)
  const trim =
    spec.accent === '#f7b332'
      ? [gold, ochre, pale]
      : [spec.accent, mix(spec.accent, ink, 0.48), mix(spec.accent, glint, 0.55)]
  const dot = (x, y, r, f, edge, w) => o(x, y, r, r, f, edge, w)
  function sparkle(x, y, r, color) {
    p(
      [
        x,
        y - r,
        x + 0.28 * r,
        y - 0.25 * r,
        x + 0.8 * r,
        y,
        x + 0.22 * r,
        y + 0.26 * r,
        x,
        y + r,
        x - 0.26 * r,
        y + 0.25 * r,
        x - 0.82 * r,
        y,
        x - 0.27 * r,
        y - 0.25 * r,
      ],
      color,
    )
  }
  function moon(x, y, r) {
    dot(x, y, r, ochre, ink, 1)
    dot(x, y - 0.27, r - 0.24, gold)
    dot(x + 1.12, y - 0.93, r * 0.78, night)
    l(
      [
        x - r * 0.79,
        y - r * 0.41,
        x - r * 0.84,
        y + 0.37,
        x - r * 0.51,
        y + r * 0.59,
        x - 0.21,
        y + r * 0.77,
      ],
      pale,
      0.78,
    )
    sparkle(x + 1.26, y - 1.23, r * 0.52, pale)
  }
  function hat() {
    c.layer(4)
    // Soft felt brim with a rolled edge. The bent crown lags the head on landing.
    at(
      0,
      -8.6,
      -0.084 - 0.032 * S + 0.021 * beat + 0.056 * flight,
      1,
      1 - 0.28 * flight - (spec.build === 'tall' ? 0.105 : 0),
    )
    const bend = response * (sin(q - 0.92) * 0.056 - 0.21 * v + 0.09 * flight)
    o(-1, 0.03, 27.7, 4.52, plum, ink, 1.3, -0.03)
    p(
      'M-29 1 Q-25 -5 -11 -7 Q3 -11 17 -8 Q25 -6 28 -3 Q29 -2 26 -1 Q10 -4 -6 -2 Q-19 1 -26 2Z',
      shadow,
      ink,
      1.34,
    )
    p('M-28 1 Q-23 -4 -13 -5 L-5 -3 Q-15 -3 -20 0Z', violet)
    p('M8 -6 Q21 -8 27 -3 L14 -4Z', cloth)
    at(-3, -8, bend)
    p(
      'M-13 4 Q-9 0 -7 -8 L-13 -8 L-11 -10 Q-20 -11 -25 -5 L-23 -10 Q-19 -16 -12 -17 L-13 -18 Q-2 -21 3 -16 L9 -9 L8 -9 L16 4 Q3 9 -13 4Z',
      night,
      ink,
      1.38,
    )
    p('M-24 -6 Q-21 -15 -10 -16 L-12 -17 Q-1 -19 2 -15 L6 -9 L1 -12 L-3 -14 L-9 -14 Q-19 -14 -24 -6', violet)
    p([-22, -10, -17, -15, -11, -16, -13, -14, -7, -15, -4, -14, -11, -13, -17, -13], lilac)
    p([-10, 2, -7, -7, -4, -9, 1, -7, -2, -6, 6, -3, -5, -4, 1, -1, -3, 3], shadow)
    l([-24, -6, -22, -11, -18, -14.5, -13, -16], lilac, 1.1)
    l([4, -14, 8, -9, 6.6, -9.6, 13.4, -0.48], cloth, 0.91)
    p('M-13 3 L-10 -2 Q-4 .2 3 -1 L12 -2 L15 4 Q1 8 -13 3Z', plum, ink, 0.91)
    p('M-12 2 L-10 -1 Q-1 1 11 -1 L13 1 Q1 4 -12 2', lining)
    l([-11, 2.1, -3, 3.8, 6, 3.51, 13, 2.13], gold, 0.94)
    sparkle(-3, -7.2, 1.78, pale)
    dot(1.6, -10, 0.6, lilac)
    at(-24.4, -6.2, sin(q - 0.4) * 0.26 + 0.54 * v - 0.45 * flight)
    l([0, 0, 0, 5.7], ink, 1.6)
    l([-0.13, 0, -0.13, 5.44], gold, 0.65)
    sparkle(0, 7.16, 4.07, ink)
    sparkle(0, 7.16, 3.18, gold)
    sparkle(-0.23, 6.94, 1.73, pale)
    done()
    done()
    p('M-29 1 Q-9 -7 13 -5 Q23 -5 28 -2 Q7 -5 -13 -.2 L-25 3Z', night, ink, 0.8)
    l([-28, 1, -16, -2.36, -5, -3.95, 9, -4.75, 18, -4.39, 26, -2.83], lilac, 0.92)
    l([-28, 1.35, -21, 1, -14, -0.94], gold, 0.72)
    l([19, -3.28, 24, -2.97, 27, -2.52], pale, 0.8)
    moon(-8 - 3.1 * S, -7.11, 4.26)
    done()
  }
  function eye(xx, yy, s, scale) {
    at(xx, yy, 0, s * scale, 1)
    const blink = (a === 'idle' && t === 0.625) || (a === 'bow' && t > 0.24 && t < 0.76)
    if (blink) {
      l([-3.65, -0.04, -1.7, 1.34, 0.3, 1.64, 2.61, 0.71], ink, 1.16)
      done()
      return
    }
    const u = 0.06 + 0.98 * S * s
    p(
      [
        -4.78, -1.95, -3.18, -1.94, -1.92, -2.91, 0.73, -3.04, 2.71, -1.49, 2.66, 1.39, 1.82, 2.58, -0.8,
        2.72, -2.6, 1.31, -3, -0.63,
      ],
      ink,
    )
    const lid = [
      -2.58, -0.9, -1.54, -1.81, 0.51, -1.86, 2.25, -1.04, 2.22, 1.17, 1.56, 2.16, -0.72, 2.16, -2.37, 1.08,
    ]
    c.save()
    p(lid, glint)
    c.clip(lid)
    o(u, 0.26, 1.94, 2.41, green, ink, 0.85)
    o(u, 0.96, 1.53, 1.43, gem)
    o(u, -0.28, 1.17, 1.67, ink)
    const [dx, dy] = snap(u - 0.73 * s * F, -0.94)
    dot(dx, dy, 0.7, '#ffffff')
    dot(u + 0.62 * s * F, 1.36, 0.41, pale)
    done()
    p(
      [
        -4.8, -1.97, -3.5, -1.64, -3.81, -3, -2.42, -2.12, -0.57, -3.03, 1.62, -2.36, 2.71, -1.2, 0.37, -1.72,
        -1.56, -1.61, -2.64, -0.43,
      ],
      ink,
    )
    done()
  }
  function head() {
    c.layer(3)
    at(x, y, tilt, F, 1)
    if (!rear) o(-0.54, -0.58, 13.47, 12.34, wine, ink, 1.78)
    const turn = profile ? 7.04 : S * 4.85
    if (!rear) {
      p(
        'M-11 -5 Q-2 -13 9 -7 L12 -2 L12 1 L13 3 L11.9 4.12 L11 7 Q10 9 4 11 L.3 11 Q-9 9 -11 4Z',
        blush,
        ink,
        1.24,
      )
      p(
        'M-9 -2 Q-3 -8 9 -5 L11.4 -1 L11.67 1.53 L12.55 3.14 L11.2 4.01 Q11 9 4 10.37 L0 10.07 Q-8 8 -9 3Z',
        peach,
      )
      p([-9, -3, 8.9, -5, 11.38, -0.2, 5, -0.87, -1, -0.28, -7, 4], warm)
      if (!profile)
        p(
          [-8, 6, -4, 8, -1, 9.3, 1, 10.64, turn + 2, 10.62, turn + 4, 9.91, 1, 11.86, -4, 10.22, -9, 7.9],
          wine,
        )
      const gap = 5.1 - 1.07 * S
      for (const j of profile ? [-1] : [-1, 1]) {
        const ex = profile ? 7.12 : turn + j * gap
        o(ex + j * 1.65, 4.58, 1.83, 0.82, blush)
        l([ex + j * 2.99, -2.17, ex + j * 0.6, -3.02, ex - j * 1.4, -2.74], wine, 0.83)
        eye(ex, 1.34, -j, j === 1 ? 1 - 0.36 * S : 1)
      }
      const nx = profile ? 10 : turn + S * 1.5
      l([nx - 0.21, 4.53, nx + 0.53, 4.88], blush, 0.83)
      l([nx - 2.04, 6.94, nx - 0.69, 7.52, nx + 1.22, 6.91], plum, 0.74)
      if (!profile) {
        at(0, 0, 0, 1, 1)
        p('M9 -7 Q15 -2 11 5 Q15 3 14 0 Q16 6 11 10 L14 9 Q11 14 7 11 Q11 8 10.8 3 L10 -1Z', red, wine, 0.87)
        p([11, -5, 13, -1, 12, 4, 11, 1], tangerine)
        done()
      }
      // Side-swept fringe and a loose curl at the cheek.
      at(-0.26 + S * 0.8, 0, 0.03 * beat)
      p(
        'M-13 -4 Q-10 -12 2 -10 L11 -9 L13 -5 L14 -2 Q9 -2 6 -5 L8 -1 Q2 -2 .7 -5 Q-1 -.8 -5 .15 L-3 -3 Q-5 .3 -8 2 Q-7 6 -4 5 Q-4 9 -9 10 L-8 8 Q-12 9 -14 5 L-12 5 Q-15 2 -13 -4Z',
        wine,
        ink,
        1.17,
      )
      p(
        'M-12 -5 Q-3 -11 10 -8 L13 -3 L6 -6 L5 -3 L1 -7 Q-2 -2 -5 -1 L-4 -5 Q-10 1 -8 4 Q-12 3 -12 0 L-11 3 L-13 1Z',
        copper,
      )
      p([-11, -5, -6, -7, -1, -7, -5, -4, -5.7, -5, -9, -2, -8, -4, -12, -1], tangerine)
      p([-13, 1, -10, 5, -7, 6, -10, 7, -8, 8, -11, 7, -13, 4, -11, 5], red)
      l([-12, -3, -11, -5, -8, -6], pale, 0.83)
      l([4, -7, 6.48, -4.3, 6.1, -6, 10, -4], tangerine, 1.08)
      done()
      if (profile || S > 0.15) {
        const u = profile ? -0.9 : -7.9
        o(u, 2.89, 1.98, 2.51, warm, wine, 1.15)
        l([u - 0.86, 2.89, u - 0.4, 1.9, u + 0.87, 2.21], blush, 0.73)
        l([u, 4.51, u, 7.52], ink, 1.24)
        dot(u, 5, 0.95, gold)
        sparkle(u, 8.41, 2.14, pale)
      }
    } else if (spec.hat !== 'wizard') {
      // Gather the locks toward the nape, without a second fringe on the back.
      o(-0.2, -1.4, 13.7, 13.55, red, ink, 1.58)
      p(
        'M-13 -2 Q-13 -14 0 -14 Q11 -14 13 -4 L11 4 L9 1 Q8 6 3 8 L5 4 Q0 8 -6 9 L-3 6 Q-9 6 -12 2 L-10 3Z',
        copper,
      )
      p('M-11 -4 Q-10 -11 -3 -12 L-5 -9 L3 -12 Q9 -10 10 -6 L5 -8 L7 -6 L1 -7 L-4 -5 L-3 -8Z', tangerine)
      l([-12, -1, -10, 3, -7, 5, -4, 5], red, 1.16)
      l([11, -4, 9, 0, 6, 3, 2, 5], red, 1.23)
      l([0, -4, -1, 0, -4, 3], red, 1.06)
      l([-9, 7, -4, 10, 1, 11, 6, 9], wine, 1.4)
    } else {
      p('M-14 -7 Q-16 5 -10 14 L-9 10 Q-6 15 -2 17 L-3 13 Q2 16 6 16 L4 12 Q9 13 13 8 Q15 3 12 -9Z', red)
      p(
        'M-13 -6 Q-15 5 -11 11 L-10 6 Q-8 12 -5 13 L-5 10 Q0 13 3 13 L1 8 Q4 9 10 8 L9 6 L12 4 L12 -8Z',
        copper,
      )
      p(
        'M-13 3 Q-12 11 -7 14 L-9 10 Q-8 12 -5 13 L-2 17 L-1 14 Q1 17 6 16 L4 14 Q9 15 11 8 L9 10 L9.5 6 Q7 9 2 9 L4 12 Q0 11 -3 8 L-3 11 Q-7 9 -9 5 L-9 8Z',
        copper,
      )
      l([-7, -1, -5, 2, -2, 4], tangerine, 1.37)
      l([5, -2, 7, 2, 10, 3], tangerine, 1.22)
      l([-7, 3, -6, 7, -4, 9], tangerine, 1.18)
      p('M-13 -6 Q-13 4 -10 6 L-11 2 L-6 7 Q-10 1 -7 -2 Q-5 5 1 8 L0 4 Q6 7 9 4 L8 6 Q14 1 11 -6Z', copper)
      p('M-13 -6 L12 -8 L13 -3 Q7 -1 3 -2 L6 0 Q1 0 -7 -2 L-5 .3 L-12 -1Z', red)
      p('M-12 -2 Q-13 6 -7 11 L-8 8 Q-6 10 -3 10 Q-8 8 -9 5 L-9 7 Q-12 3 -12 -2', red)
      p('M0 5 Q4 9 10 5 Q8 9 4 9 L6 11 Q2 10 0 5', red)
      l([-10, -1, -9, 2, -6, 5], tangerine, 1.22)
      l([1, 1, 3, 3, 7, 3.8], tangerine, 1.5)
      l([-12, -1, -13, 4, -11, 8], wine, 1.13)
    }
    if (!rear && spec.hat !== 'wizard') fringe()
    const [dx, dy, turnHat] = m.crown
    at(dx * 0.67, dy * 0.67, turnHat)
    if (spec.hat === 'wizard') hat()
    else headdress()
    done()
    if (spec.goggles) {
      c.layer(4)
      l([-12, -4, 0, -5, 11, -4], cocoa, 2.4)
      if (!rear) {
        lens(turn - 4.1, -5, 0.93, -0.09)
        lens(turn + 4, -4.7, 1 - S * 0.4, 0.26)
      }
    }
    done()
    applique('head', P.skull, tilt)
    if (!rear) applique('face', [x + S * F * 8, y + 1], tilt)
    applique('crown', [x + dx * F * 0.67, y - 13.4 + dy * 0.67], tilt + turnHat * F)
    for (const k of ['L', 'R']) applique('ear', P['ear' + k], tilt)
  }
  function lower(k) {
    const light = k === near || !profile
    c.layer(0)
    const L = link('hip' + k, 'knee' + k)
    c.scale(F, max(0.33, L / 16.5))
    p('M-3.8 -1 L4 -1 Q5 5 3.2 17 L-3.1 17 Q-5 5 -3.8 -1Z', night, ink, 1.22)
    p([-3.3, 9, 3.3, 10, 3.2, 12, -3.3, 11], light ? cloth : shadow)
    p([-3, 14, 3, 14.7, 3, 17, -3, 17], light ? cloth : shadow)
    done()
    const h = link('knee' + k, 'toe' + k)
    c.scale(F, max(0.24, h / 21))
    p('M-3 -1 L3 -1 L3 4 L2.1 15 L2.8 21 L-3.1 22 L-2.7 14 L-4 6Z', deep, ink, 1.22)
    p([-4, 3.3, 4, 3.3, 4, 7, 0, 9, -4.1, 7], light ? plum : night, ink, 1.12)
    l([-4, 4, -0.3, 5, 3.9, 4], light ? gold : ochre, 0.99)
    if (light) {
      l([-2.8, 8, -2, 12, -1.7, 16], cocoa, 1.54)
      l([-2.36, 8.5, -2, 11], rose, 0.77)
    }
    l([-2.84, 16.3, 2.4, 17.92], cocoa, 2.07)
    dot(-0.8, 16.76, 1.21, light ? gold : ochre, ink, 0.65)
    done()
    const [u, b] = P['toe' + k],
      dy = P['tip' + k][1] - b,
      w = 3.62 + S * 4.74
    at(u, b, 0, F, 1)
    p(
      [
        -3.3,
        -4,
        1,
        -3,
        w - 1.42,
        dy - 2.67,
        w,
        dy - 0.8,
        w,
        dy + 0.51,
        w - 0.97,
        dy + 2,
        1,
        1.3,
        0,
        2,
        -3.3,
        1.97,
      ],
      deep,
      ink,
      1.21,
    )
    p([-0.8, -2.62, w - 1.87, dy - 2.38, w - 0.35, dy - 0.4, w - 2, dy + 0.1], light ? cocoa : plum)
    l([-3, 0.85, 0.4, 0.29, w - 1.12, dy + 1.02], light ? ochre : plum, 1)
    if (light) l([w - 3, dy - 1.83, w - 1.03, dy - 1.05], warm, 0.82)
    done()
  }
  function upper(k) {
    const light = k === near || !profile
    c.layer(1)
    const L = link('shoulder' + k, 'elbow' + k)
    c.scale(F, max(0.38, L / 12))
    p('M-4 0 Q0 -6 4 -1 L3.6 7 L3.2 13 L-3.8 13 Q-6 7 -4 0Z', light ? shadow : night, ink, 1.3)
    if (light) p('M-4 0 Q-1 -5 3 -1 L1.6 3 L-2 8 L-2 5 L-4 6 Z', violet)
    if (light) l([-4.1, 3, -3.9, 0.27, -2, -1.37, 0.1, -1.84], lilac, 1.17)
    done()
    const H = link('wrist' + k, 'paw' + k)
    c.scale(F, max(0.36, H / 4))
    const open = a === 'wave' && k === 'R' && t >= 0.21 && t < 0.8
    if (open) {
      p(
        [-2, -0.4, -3, 3, -2, 7, -0.3, 7.8, 1.7, 7.2, 2.57, 5, 3.67, 5.55, 4.3, 4, 2.14, 0.6],
        warm,
        ink,
        1.21,
      )
      p([-2, 2, -1.56, 6, 0.37, 6.6, 1.9, 4, 2, 2], peach)
      l([-0.26, 5.46, -0.53, 7.23], blush, 0.85)
    } else {
      o(0, 2.54, 2.45, 3.37, light ? blush : wine, ink, 1.28)
      if (light) o(-0.37, 2.4, 1.88, 2.4, peach)
    }
    done()
    const B = link('elbow' + k, 'wrist' + k)
    c.scale(F, max(0.48, B / 11))
    p(
      'M-3.4 -1.65 Q-1 -3 3.4 -.71 L5.3 10 Q.3 13 -6.4 10 Q-4.1 5 -3.4 -1.65Z',
      light ? shadow : night,
      ink,
      1.19,
    )
    p([-3.3, -0.89, 1, -1.89, -1.87, 6, 0.47, 4, -0.12, 8, -5.27, 8.2], light ? cloth : shadow)
    l([-5.25, 8.23, -1.82, 9, 1, 9.12, 4.67, 8.1], light ? gold : ochre, 1.32)
    if (light) l([-4.69, 7.86, -2.83, 8.46], pale, 0.84)
    done()
  }
  function coat() {
    c.layer(2)
    const h = link('shoulders', 'pelvis')
    c.scale(F, max(0.44, h / 12))
    p('M-9 -1 Q0 -5 9 -1 L6 11 L7 14 L-7 14 L-6 10Z', night, ink, 1.42)
    p([-8, 0, 0, -1, 0, 6, -3, 10, -6, 9], violet)
    p([2, 0, 8, 1, 6, 9, 3, 7], cloth)
    l([-6.1, 1, -1 + 4 * S, 7, 5 + S, 3], lilac, 1.12)
    done()
    if (spec.outfit !== 'coat') {
      const tunic = spec.outfit === 'tunic',
        sweep = S * (v * 7 + flight * 3),
        tip = -14 - sweep
      at(bx, by, 0.05 * beat, F, 1)
      if (tunic) {
        p([-6, -5, -10, 3, tip, 8 + beat, -9, 9, -5, 13, 2, 9, 7, 10, 12, 7, 7, -4], night, ink, 1.3)
        p([-6, -4, -10, 4, tip + 2, 7 + beat, -8, 7, -5, 11, 0, 6, 5, 8, 11, 6, 6, -3], violet)
        p([-6, -1, -10, 6, -6, 5, -5, 9, 0, 2, 4, 4, 5, 2], cloth)
        l([tip + 2, 7 + beat, -8, 7, -5, 11, 0, 6, 6, 8, 11, 6], gold, 1.09)
      } else {
        p([-8, -5, 8, -5, 10, 4, 4, 6, 0, 3, -5, 6, -10, 4], shadow, ink, 1.22)
        l([-9, 3, -5, 5, 0, 2, 5, 5, 9, 3], lilac, 1.22)
      }
      p([-8, -4, 7, -2, 7, 1, -8, 0], cocoa, ink, 1.2)
      if (!rear) {
        dot(5 * S, -1.16, 2.3, gold, ink, 1.1)
        dot(5 * S, -1.16, 1.13, plum)
      }
      done()
      if (spec.outfit === 'armor') plate()
      return
    }
    const swing = sin(q - 1.6) * v
    const flow = S * response * (7 * v + flight * 4)
    at(bx, by, 0.038 * beat + 0.056 * swing, F, 1)
    at(0, 0, 0, 1 + flow * 0.058, 1 - 0.08 * flight)
    const r = -19 - 0.55 * flow,
      h1 = 12 - flow * 0.54 + beat * 1.12
    p(
      [-6, -3, -12, 4, r, h1, r + 5, h1 + 3, -6, 17, -2, 16, 5, 17, 14, 15, 17, 12, 10, 5, 6, -3],
      plum,
      ink,
      1.41,
    )
    p([r + 2, h1, -5, 9, 15, 11, 11, 15, 4, 16, 1, 15, -5, 16, -14, h1 + 2], lining)
    p([-5, 1, 6, 1, 13, 12, 6, 14, 0, 13, -6, 14, -12, 11], night)
    const mid = 6 * S
    l([-11, 11, -5.5, 13, 1, 12, 7, 13, 12, 11], lilac, 1.2)
    p(
      [
        5,
        -2,
        9,
        3,
        13,
        6,
        18,
        11,
        14,
        13,
        mid + 4,
        12,
        mid,
        4,
        mid - 3,
        13,
        mid - 7,
        14,
        -9,
        13,
        -14,
        h1 + 1,
        r,
        h1,
        r + 6,
        h1 - 4,
        -10,
        3,
        -6,
        -2,
      ],
      shadow,
      ink,
      1.27,
    )
    p([r + 2, h1 - 0.47, -10, 4, -6, -1, -3, 0, -10, 10, -7, 8, -9, 11, -14, h1 + 0.2], violet)
    p([-12, 9, -7, 3, -5, 2, -8, 7], cloth)
    p([mid - 3, 3, mid - 2, 7, mid - 4, 12, mid - 8, 12], violet)
    p([7, 0, 9, 4, 16, 10, 13, 11, 10, 9], cloth)
    l(
      [
        r + 1,
        h1 - 0.9,
        -14,
        h1 - 0.16,
        -9,
        11.67,
        mid - 7,
        12.43,
        mid - 3.75,
        11.57,
        mid,
        2,
        mid + 4.58,
        10.8,
        14,
        11.4,
        17,
        10.59,
      ],
      gold,
      1.04,
    )
    if (!profile) sparkle(-6.3, 8.28, 1.65, pale)
    sparkle(11.6, 8.48, 1.64, pale)
    done()
    p([-7.35, -3.96, 0, -2.61, 7.23, -3.97, 7.21, -0.25, 1, 1.53, -7.11, 0.12], cocoa, ink, 1.31)
    if (!rear) {
      at(5 * S, -1)
      o(0, 0, 2.52, 2.28, gold, plum, 0.78)
      dot(0.11, 0, 1.23, plum)
      l([-1.9, -1.27, -0.84, -1.81, 0.9, -1.8], pale, 0.87)
      done()
    }
    done()
  }
  function scarf() {
    if (!spec.scarf) return
    const [gold, ochre, pale] = trim
    c.layer(2)
    at(sx, sy, -0.04 * beat, F, 1)
    p('M-9 -5 Q-2 -7 8 -4 L10 -1 Q10 3 2 6 L-9 2 L-10 -2Z', ochre, ink, 1.32)
    p('M-9 -4 Q1 -6 9 -3 Q10 0 6 2 L1 4 L-7 1 L-3 1 L-9 -1Z', gold)
    l([-8, -2, -4, -1, 2, -0.44, 6, -1], pale, 1.33)
    if (!rear) {
      at(6 * S, 4)
      dot(0, 0, 2.56, gold, ink, 1.1)
      dot(0, 0, 1.86, green)
      dot(0.26, 0.56, 1.06, gem)
      dot(-0.7, -0.69, 0.67, glint)
      done()
    }
    done()
  }
  function ribbon() {
    if (!spec.scarf) return
    const [gold, ochre, pale] = trim
    c.layer(2)
    at(sx, sy, -0.26 + response * (0.59 * v + 0.088 * wind), F * (0.8 + 0.26 * v), 1)
    const u = 2.3 * sin(q - 2) - v * 9,
      b = 2.85 * beat - v * 9
    p(
      [
        -4,
        -2,
        -19,
        2,
        -32,
        7 + u,
        -40,
        6 + u,
        -46,
        3 + b,
        -44,
        8 + b,
        -48,
        11 + b,
        -39,
        13 + u,
        -30,
        13 + u,
        -22,
        11,
        -5,
        1,
      ],
      ochre,
      ink,
      1.32,
    )
    p(
      [
        -9,
        1,
        -18,
        2.8,
        -32,
        7 + u,
        -40,
        6 + u,
        -45,
        4 + b,
        -43,
        8 + b,
        -45,
        10 + b,
        -37,
        11 + u,
        -31,
        10 + u,
      ],
      gold,
    )
    l([-43, 6 + b, -39, 7 + u, -33, 8 + u, -29, 7.25 + u], pale, 1.14)
    l([-39, 7 + u, -40, 11.7 + u], ochre, 1.14)
    done()
  }
  function fringe() {
    p(
      'M-14 3 Q-17 -4 -12 -10 L-15 -9 Q-11 -15 -3 -14 L-5 -16 Q6 -16 11 -10 L10 -12 Q16 -8 14 -1 L10 -3 L7 -7 L8 -3 Q3 -4 1 -7 Q-2 -2 -6 -1 L-5 -5 L-10 2 L-10 -1Z',
      red,
      ink,
      1.3,
    )
    p(
      'M-14 0 Q-14 -7 -8 -11 L-12 -10 Q-7 -14 0 -12 L-2 -15 Q9 -13 12 -6 L10 -7 L13 -3 L9 -5 L5 -10 L6 -5 L0 -10 L-4 -5 L-3 -8 L-11 -2 L-10 -5Z',
      copper,
    )
    p([-12, -6, -8, -10, -3, -11, -6, -8, -4, -8, -8, -6, -7, -8], tangerine)
    l([2, -12, 6, -10, 8, -8], tangerine, 1.31)
  }
  function ponytail() {
    // Phase delay grows along the lock, keeping the tie pinned to the skull.
    at(x - F * 10 * S, y - 8, 0.32 * F + F * (0.65 * v * S + 0.26 * flight + 0.08 * wind), F, 1)
    const tip = response * 2.7 * sin(q - 1.6),
      mid = response * 1.5 * sin(q - 0.68)
    p(
      [
        2,
        0,
        -4,
        -6,
        -11,
        -7,
        -16,
        -3,
        -17,
        4,
        -15,
        11,
        -14 + mid,
        16,
        -16 + tip,
        20,
        -21 + tip,
        21,
        -18 + tip,
        24,
        -13 + tip,
        24,
        -15 + tip,
        26,
        -9 + tip,
        24,
        -5 + mid,
        18,
        -6 + mid,
        9,
        -3,
        6,
        0,
        6,
      ],
      wine,
      ink,
      1.37,
    )
    p(
      [
        -2,
        -2,
        -9,
        -6,
        -14,
        -3,
        -16,
        3,
        -13 + mid,
        11,
        -12 + mid,
        16,
        -16 + tip,
        22,
        -11 + tip,
        21,
        -13 + tip,
        24,
        -8 + tip,
        21,
        -7 + mid,
        15,
        -9,
        6,
        -5,
        10,
        -6,
        5,
        -2,
        3,
      ],
      red,
    )
    p(
      [
        -4,
        -2,
        -9,
        -5,
        -14,
        -2,
        -15,
        3,
        -11 + mid,
        12,
        -10 + mid,
        16,
        -9 + mid,
        12,
        -12,
        3,
        -10,
        4,
        -8,
        1,
        -4,
        3,
      ],
      copper,
    )
    l([-14, 1, -12, -2, -9, -3, -7, -2], tangerine, 1.52)
    l([-12 + mid, 16, -13 + mid, 19, -16 + tip, 21], tangerine, 1)
    o(-2, 0, 2.8, 5.2, trim[0], ink, 1.22, -0.28)
    l([-3, -4, -4, -2, -3.6, 1], trim[2], 1.3)
    done()
  }
  function curls() {
    if (spec.hairStyle === 'short') return
    if (spec.hairStyle === 'ponytail') return ponytail()
    c.layer(3)
    at(
      x - 5.3 * S * F,
      y,
      0.06 * response * wind * F + F * S * (0.19 + response * (0.65 * v + 0.26 * flight)),
      F * (1 - 0.075 * S),
      1,
    )
    p(
      'M-11 -3 Q-17 1 -16 10 Q-15 18 -22 15 Q-22 20 -17 21 Q-16 29 -24 27 Q-22 34 -13 32 L-15 35 Q-9 36 -6 32 Q0 37 6 32 L5 34 Q13 33 15 28 Q21 28 22 22 Q16 25 16 19 Q14 16 17 10 L14 11 L12 -2Z',
      wine,
      ink,
      1.55,
    )
    p(
      'M-11 -2 Q-15 1 -15 10 Q-14 18 -20 17 Q-17 22 -12 18 Q-16 23 -11 29 Q-16 26 -16 23 Q-16 30 -22 28 Q-19 33 -13 31 L-9 29 L-12 33 Q-3 32 -4 23 Q2 34 8 29 L6 32 Q13 30 14 24 Q17 27 20 24 Q13 24 15 13 L14 14 L11 -1 Z',
      red,
    )
    p(
      'M-12 0 Q-16 3 -14 12 Q-14 17 -18 17 Q-12 19 -11 12 Q-9 18 -11 22 Q-11 27 -6 29 Q-10 21 -4 18 Q-5 25 1 28 Q-2 23 0 19 Q6 27 11 25 Q8 21 9 14 Q11 20 14 19 L13 9 L10 3Z',
      copper,
    )
    l([-13, 6, -13, 11, -14, 14], tangerine, 1.35)
    l([-9, 17, -9.6, 21, -8.67, 23], tangerine, 1.2)
    l([10, 8, 10.56, 12, 12, 15], tangerine, 1.48)
    done()
  }
  function arm(k) {
    upper(k)
    applique('arm', P['elbow' + k])
    applique('hand', P['paw' + k])
  }
  if (!rear) {
    back()
    curls()
  }
  ribbon()
  for (const k of [far, near]) {
    lower(k)
    applique('leg', P['knee' + k])
  }
  // A far hand passes behind the head. Keep the approved brim-touching salute.
  const wave = a === 'wave' && !rear && (near === 'R' || spec.hat === 'wizard')
  if (profile && !(wave && far === 'R')) arm(far)
  coat()
  applique('body', [sx * 0.4 + bx * 0.6, sy * 0.4 + by * 0.6])
  if (!profile && !(wave && far === 'R')) arm(far)
  if (!(wave && near === 'R')) arm(near)
  scarf()
  applique('collar', [sx * 0.72 + x * 0.28, sy * 0.72 + y * 0.28])
  const showTie = rear && spec.hairStyle === 'ponytail' && spec.hat === 'none'
  if (rear) {
    back()
    if (!showTie) curls()
  }
  head()
  if (showTie) curls()
  if (wave) arm('R')
}
