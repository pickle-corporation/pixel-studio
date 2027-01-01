// Local portrait coordinates. In profile the far eye disappears and the
// nose breaks the silhouette. Rear views keep the same ears and markings.
export function portrait(g, spec, m, colors, part, show) {
  const { poly: p, line: l, ellipse: e, joint: at, restore: end } = g
  const { ink, dark, cream, gold, peach, deep, light, shadow, shine } = colors
  const { fur, coat, accent, eyes, head } = spec
  const { back, side, look, blink, q, speed, wave } = m
  const { sin, max } = Math
  const profile = side === 1,
    fox = head === 'fox',
    cat = head === 'cat',
    owl = head === 'owl',
    rabbit = head === 'rabbit'
  const animal = fox || cat || owl || rabbit,
    human = head === 'human',
    mask = head === 'mask'
  const dot = (x, y, r, c) => e(x, y, r, r, c)
  const sides = [-1, 1]
  const width = owl ? 34 : rabbit ? 26 : cat ? 30 : 28
  const height = rabbit ? 27 : 24
  const hair = human ? '#432038' : shadow
  const lock = human ? '#a44745' : coat
  function ear(s) {
    const long = spec.ears === 'long',
      point = spec.ears === 'point'
    const angle = long
      ? 0.26 + sin(q - 0.5 + s) * 0.16 - speed * 0.55 * s + s * 0.15
      : fox
        ? 0.43 - speed * side * s * 0.32
        : 0.12
    at(s * (long ? 12 : 18) * (1 - 0.34 * side), -12, s * (angle + 0.08 * sin(q + s)))
    g.scale(s, 1)
    if (show('ear')) {
      if (long) {
        e(0, -18, 11, 30, ink)
        e(0, -18, 9, 28, deep)
        e(-1, -21, 8, 24, fur)
        if (!back) {
          e(-1, -17, 5, 21, '#b54855')
          e(-2, -13, 4, 15, peach)
        }
        l([-6, -32, -4, -39, 0, -42], light, 3)
      } else if (point) {
        const h = fox ? 39 : 27
        p([-16, 2, -5, -h + 6, 3, -h, 8, -h + 2, 13, -12, 11, 9], ink, ink, 3)
        p([-14, 1, -2, -h + 7, 6, -h + 10, 11, -9, 9, 7], deep)
        p([-14, 0, -2, -h + 8, 4, -h + 11, 8, -11, 6, 6], fur)
        if (!back) {
          p([-8, -5, 2, -h + 13, 7, -4, 4, 3], dark)
          p([-5, -5, 0, -h + 18, 5, -4, 2, 2], peach)
          p([-7, -5, 0, 0, -2, -7, 7, -1, 5, 7, -9, 3], cream)
        }
        l([-10, -8, -4, -h + 10], light, 3)
      } else if (spec.ears === 'round') {
        e(7, 14, 7, 9, ink)
        e(7, 14, 5, 7, fur)
        dot(8, 19, 3, gold)
      }
    }
    part('ear')
    end()
  }
  if (spec.ears !== 'none' || spec.parts.some((a) => a.at === 'ear')) for (const s of sides) ear(s)
  if (show('head') && head !== 'custom') {
    e(0, 0, width + 2, height + 2, ink)
    e(0, 0, width, height, deep)
    e(-1, -3, width - 2, height - 3, fur)
    if (animal) {
      if (!rabbit)
        for (const s of sides) {
          at(0, 0)
          g.scale(s, 1)
          if (owl) {
            p([4, -17, 23, -23, 38, -30, 34, -13, 28, -6, 32, -5, 21, 6], deep, ink, 3)
            p([8, -16, 34, -25, 26, -15, 29, -16, 21, -4], fur)
          } else {
            p([18, -7, 34, 2, 28, 5, 35, 10, 20, 19, 4, 22, 10, 0], back ? deep : cream, ink, 3)
            p([9, -11, 23, -9, 32, 1, 25, 2, 27, 6, 16, 3, 7, 8], fur)
            if (cat) l([19, -7, 27, -4], deep, 4)
          }
          end()
        }
      if (fox) {
        p([-21, -11, -11, -24, -17, -30, -7, -29, -12, -35, 0, -32, 7, -24, 18, -15], deep, ink, 2)
        p([-24, -8, -10, -21, -14, -28, -5, -25, -9, -33, 1, -29, 12, -16, 24, -8], fur)
        l([-15, -27, -7, -24, -10, -31, 0, -28], light, 2)
      }
      if (!spec.goggles && !rabbit) {
        p([-15, -19, -7, -24, -10, -30, 2, -26, 11, -31, 10, -22, 19, -16], fur, ink, 2)
        p([-17, -13, -10, -21, 0, -25, 13, -20, 17, -11], fur)
        if (cat) for (const s of [-1, 0, 1]) p([s * 8 - 3, -20, s * 8 + 3, -21, s * 7, -12], deep)
      }
      if (back) {
        for (const s of sides) l([s * 18, 1, s * 14, 7, s * 10, 4, s * 6, 10], deep, 3)
      }
    }
    if (human || (back && mask)) {
      e(0, -5, 31, 25, ink)
      e(0, -4, 29, 25, hair)
      if (!back) e(side * 4, 5, 23, 18, fur)
      for (const s of sides) {
        at(0, 0)
        g.scale(s, 1)
        p(
          [11, -19, 25, -17, 30, -4, 28, 9, 34, 16, 26, 15, 29, 21, 18, 16, 19, 0, 10, -8],
          hair,
          ink,
          3,
        )
        p([13, -17, 22, -14, 27, -6, 24, 8, 21, 12, 22, -3], lock)
        l([20, -12, 23, -8, 24, -3], peach, 2)
        end()
      }
      if (!back) {
        p(
          [-24, -8, -12, -23, 17, -20, 21, -5, 12, -10, 5, -5, 6, -13, -8, -5, -6, -12, -22, -2],
          hair,
        )
        p([-22, -10, -9, -18, 10, -18, 0, -13, -8, -13, -15, -9], lock)
      } else
        for (const s of [-1, 0, 1])
          p([s * 11 - 6, -10, s * 11 + 4, -13, s * 10 + 7, 4, s * 12, 14], lock)
    } else if (mask) {
      e(0, 0, 29, 25, ink)
      e(0, -2, 27, 22, shadow)
    } else p([-24, -10, -14, -20, -6, -21, -14, -17], light)
  }
  part('head')
  if (back) return
  at(side * (profile ? 14 : 9), look * 3 + 1)
  if (profile && (mask || owl)) g.scale(0.68, 1)
  if (show('face') && head !== 'custom') {
    if (mask) {
      p(
        [-28, -12, -23, -22, -7, -15, 0, -20, 8, -15, 24, -23, 28, -8, 21, 11, 0, 25, -21, 11],
        deep,
        ink,
        3,
      )
      p([-27, -15, -23, -21, -6, -12, 0, -18, 7, -12, 23, -20, 26, -10, 17, 10, 0, 21, -20, 8], fur)
      p([-23, -9, -9, -8, 0, -4, 12, -10, 23, -9, 17, 5, 0, 17, -16, 6], ink)
      p([-6, -11, 0, -18, 6, -11, 0, -4], gold, ink, 2)
      dot(0, -11, 3, accent)
      for (const s of sides) l([s * 22, 2, s * 19, 8, s * 14, 11], gold, 2)
    } else if (owl) {
      if (profile) {
        e(-2, 0, 19, 18, cream)
        e(-2, 1, 15, 14, deep)
      } else
        for (const s of sides) {
          e(13 * s, 0, 15, 18, cream)
          e(13 * s, 1, 12, 14, deep)
        }
    } else if (animal) {
      if (fox) {
        p([-23, 4, -15, 4, -9, 8, 1, 1, 11, 7, 20, 3, 22, 10, 12, 18, 0, 22, -14, 17], cream)
        if (profile) {
          p([0, 5, 21, 6, 28, 8, 22, 15, 12, 19, -2, 20, -9, 14], cream, ink, 3)
          p([-12, 9, 6, 3, 21, 8, 18, 15, 4, 19, -11, 17], cream)
        }
      }
      if (rabbit) e(0, 13, 16, 9, cream)
      for (const s of sides) {
        e(9 * s + side * 2, 11, 10, 7, cream)
        if (fox && !profile) e(s * 13, -7, 5, 2.4, cream, s * 0.27)
        if (rabbit || cat) e(s * 18, 7, 5, 2, peach)
      }
    } else if (head === 'robot') {
      e(0, 0, 23, 16, ink)
      l([-14, -9, -6, -13, 6, -13], shine, 2)
    }
    for (const s of sides) {
      if (profile && s === 1 && !mask && head !== 'robot') continue
      const gap = owl ? 13 : mask ? 10 : 12
      at(profile && !mask && head !== 'robot' ? -2 : s * gap, mask ? 1 : human ? 5 : 1)
      g.scale((s > 0 ? 1 - side * 0.33 : 1) * (fox ? 1.14 : 1), fox ? 0.93 : 1)
      const high = max(0.11, 1 - blink),
        bright = mask || head === 'robot'
      if (blink > 0.5 || (wave > 0.84 && !bright && s === -1)) {
        l([-5, 2, 0, -1, 5, 2], bright ? eyes : ink, 3)
      } else {
        e(0, 0, owl ? 10 : 7, (owl ? 12 : 9) * high, ink)
        e(0, 1, owl ? 8 : 5, (owl ? 9 : 6.8) * high, eyes)
        if (!bright) {
          e(side + 1, -1, owl ? 5 : 3.9, owl ? 7 : 5.7, ink)
          l([-5, -5, -3, -7, 3, -7, 6, -8], ink, 3)
        }
        dot(-1.6, -3, 2.2, '#ffffff')
        dot(2, 3, 1.1, cream)
      }
      if (fox) {
        l([-7 * s, -4, 0, -7 - 2 * speed, 9 * s, -9 - 2 * speed], ink, 2.8)
        l([6 * s, 5, 10 * s, 4], peach, 2.3)
      }
      if (human) l([-4, -10, 1, -11, 5, -9], hair, 2)
      end()
    }
    if (owl) {
      at(side * 13, 0)
      p([-5, 6, 0, 3, 7, 6, 0, 15], gold, ink, 2)
      end()
    } else if (animal) {
      at(side * (fox ? (profile ? 22 : 11) : 6), 10)
      if (profile && !fox) {
        e(0, 1, 10, 7, ink)
        e(-2, 0, 10, 6, cream)
      }
      p([-4, -3, 5, -3, 3, 1, 0, 3], cat ? peach : ink, ink, 2)
      dot(-2, -2, 1.1, light)
      l([0, 2, -3, 5, -7, 4], dark, 1.8)
      if (!profile) l([0, 2, 3, 5, 6, 4], dark, 1.8)
      end()
      if (cat)
        for (const s of sides)
          for (const i of [0, 1]) l([s * 19, 9 + i * 3, s * 34, 6 + i * 9], cream, 1.6)
    } else if (human) {
      for (const s of sides) e(s * 16, 12, 4, 2, peach)
      l([-4, 15, 0, 17, 5, 14], dark, 2)
    }
  }
  part('face')
  end()
}
