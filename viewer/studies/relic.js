function createRelic({ ctx, art, hero, field }) {
  const { round, min, max, sin, cos, floor } = Math
  const clamp = (v) => min(1, max(0, v))
  const w = 380,
    h = 190
  function surface(name, width, height) {
    const c = document.createElement('canvas')
    c.width = width
    c.height = height
    const g = c.getContext('2d')
    g.imageSmoothingQuality = 'high'
    if (name) g.drawImage(art['relic-' + name], 0, 0, width, height)
    return g
  }
  const yard = surface('yard', 670, 378),
    truck = surface('truck', w, h),
    fence = surface('fence', 758, 428)
  const patina = surface('', w, h)
  const frame = truck.getImageData(0, 0, w, h),
    base = frame.data
  let seed = 814
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function mark(x, y, color, opacity) {
    patina.fillStyle = color
    patina.globalAlpha = clamp(opacity)
    patina.fillRect(round(x), round(y), 1, 1)
  }
  function rust(u, v, rx, ry) {
    for (let i = 0; i < rx * ry * 2; i++) {
      const a = rand() * 6.28,
        d = rand() ** 0.59
      const x = u + round(cos(a) * d * rx),
        y = v + round(sin(a) * d * ry)
      if (rand() < 0.18) mark(x, y + 1, '#f3a45f', 0.68)
      mark(x, y, d < 0.49 ? '#5e2930' : rand() < 0.5 ? '#ae5027' : '#793529', 0.8 + rand() * 0.2)
      if (rand() < 0.06) {
        const len = 2 + floor(rand() * 11)
        for (let k = 1; k < len; k++) mark(x, y + k, '#963420', 0.69 * (1 - k / len))
      }
    }
  }
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = 4 * (w * y + x)
      const r = base[i],
        g = base[i + 1],
        b = base[i + 2]
      if (base[i + 3] < 230) continue
      const paint = g > r * 1.35 && g > b * 0.89
      const fading = 0.2 + 0.09 * rand() + 0.1 * cos(x * 0.09 + y * 0.2)
      if (paint) mark(x, y, '#b19272', fading)
      else if (y > 98 || y < 22) mark(x, y, '#61373a', fading * 0.59)
      else mark(x, y, '#b39077', fading * 0.54)
      if (
        paint &&
        min(base[i + 5], base[i - 3], base[i - 4 * w + 1], base[i + 4 * w + 1]) < g * 0.6 &&
        rand() < 0.19
      )
        rust(x, y, 1 + rand() * 5, rand() * 3)
      if (y < 100 || (x > 240 && y < 146)) continue
      const patch =
        cos(x * 0.19 - y * 0.46) + sin(x * 0.48 + y * 0.27) + 0.6 * cos(x * 0.71 - y * 0.89)
      const mud = clamp((y - 114 - x * 0.03 + rand() * 6 + 5 * patch + 9 * sin(x * 0.097)) / 28)
      if (mud > 0.05)
        mark(
          x,
          y,
          r + g < 76 ? '#542824' : '#976046',
          mud * (0.39 + patch * 0.094 + rand() * 0.14) * (x > 266 ? 0.5 : 1),
        )
    }
  for (const [u, v] of [
    [152, 121],
    [68, 80],
    [182, 81],
    [26, 100],
    [307, 69],
    [201, 64],
    [112, 129],
    [334, 134],
  ]) {
    for (let i = 0; i < 8; i++) {
      const x = u + round(rand() * 17),
        y = v + round(rand() * 5)
      rust(x, y, rand() * 6, rand() * 4)
    }
  }
  for (const spot of [
    [14, 68, 6, 3],
    [84, 69, 13, 3],
    [91, 89, 6, 4],
    [101, 109, 3, 7],
    [155, 96, 7, 3],
    [164, 75, 5, 4],
    [193, 106, 11, 3],
    [228, 110, 6, 6],
    [246, 82, 8, 2],
    [264, 68, 9, 3],
    [325, 64, 5, 2],
    [194, 10, 8, 2],
    [119, 18, 3, 5],
    [109, 60, 4, 2],
    [266, 17, 5, 2],
    [296, 134, 9, 4],
    [339, 141, 7, 3],
    [239, 129, 4, 5],
    [141, 135, 13, 5],
  ])
    rust(...spot)
  for (const [x, y, length, slope] of [
    [48, 85, 31, -0.27],
    [56, 84, 20, -0.26],
    [119, 120, 31, -0.34],
    [135, 117, 18, -0.34],
    [177, 98, 25, -0.2],
    [269, 143, 41, -0.04],
    [83, 101, 13, 0.44],
  ]) {
    for (let i = 0; i < length; i++) {
      const v = y + round(slope * i)
      mark(x + i, v, '#3b1a28', 0.88)
      if (rand() < 0.8) mark(x + i, v + 1, '#ffdcac', 0.8)
    }
  }
  for (const x of [30, 76, 166, 225]) {
    for (let i = 0; i < 78; i++) {
      const u = x + round(rand() * 30 - 15),
        v = round(137 - 42 * rand() ** 2)
      const size = 1 + rand() * 3
      for (let j = 0; j < size * 2; j++)
        mark(u + rand() * size, v + rand() * size, rand() < 0.7 ? '#5c3229' : '#bf8852', 0.81)
    }
  }
  patina.globalCompositeOperation = 'destination-in'
  patina.globalAlpha = 1
  patina.drawImage(truck.canvas, 0, 0)
  let wear = -1
  function glow(x, y, rx, ry, color, opacity) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(rx, ry)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, color)
    g.addColorStop(1, color + '00')
    ctx.globalAlpha = opacity
    ctx.fillStyle = g
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  const reveal = createOccluder(truck.canvas)
  const revealFence = createOccluder(fence.canvas)
  const [left, top, width, height] = field.truck
  const zoom = width / w
  const human = surface('', 164, 186)
  const shade = surface('', 164, 186)
  human.imageSmoothingEnabled = false
  function traveler(player, x, y, stature) {
    human.clearRect(0, 0, 164, 186)
    const pose = hero(82, 153, stature, player.direction, player.action, player.phase, human)
    human.save()
    human.globalCompositeOperation = 'source-atop'
    const light = human.createLinearGradient(64, 153 - stature, 98, 153)
    light.addColorStop(0, '#ffb44066')
    light.addColorStop(0.53, '#b130111c')
    light.addColorStop(1, '#28123756')
    human.fillStyle = light
    human.fillRect(0, 0, 164, 186)
    human.restore()
    shade.globalCompositeOperation = 'copy'
    shade.drawImage(human.canvas, 0, 0)
    shade.globalCompositeOperation = 'source-in'
    shade.fillStyle = '#160b21'
    shade.fillRect(0, 0, 164, 186)
    ctx.save()
    ctx.translate(x, y)
    ctx.transform(1, 0, -0.78, -0.17, 0, 0)
    ctx.globalAlpha = 0.6
    ctx.drawImage(shade.canvas, -82, -153)
    ctx.restore()
    glow(x, y, stature * 0.32, 4, '#0f0619', 0.92)
    ctx.save()
    for (const foot of pose.contacts) {
      const [u, v] = pose.points[foot]
      glow(
        x + (u - pose.pivot[0]) * pose.scale,
        y + (v - pose.pivot[1]) * pose.scale,
        7,
        2,
        '#100b1f',
        0.94,
      )
    }
    ctx.shadowColor = '#ffac50ac'
    ctx.shadowOffsetX = -1
    ctx.drawImage(human.canvas, x - 82, y - 153)
    ctx.restore()
  }
  return (t, dt, fx, { player }) => {
    const pan = (335 - player.x) / 260
    const tilt = (269 - player.y) / 72
    if (wear !== fx.wear) {
      wear = fx.wear
      truck.putImageData(frame, 0, 0)
      truck.globalAlpha = wear
      truck.drawImage(patina.canvas, 0, 0)
    }
    const x0 = round(-15 + pan * 14),
      y0 = round(-9 + tilt * 7)
    ctx.drawImage(yard.canvas, x0, y0)
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    for (let i = 0; i < 18; i++) {
      const x = 42 + ((i * 113) % 596) + 27 * sin(t * 0.34 + i)
      const y = 188 + sin(i * 4.85 + t * 0.25) * 34 + y0
      glow(x, y, 94, 18, '#ffb17a', 0.16 + 0.066 * sin(i + t * 0.42))
    }
    glow(50 + x0, 55 + y0, 157, 154, '#ff9e44', 0.58 + 0.04 * sin(t))
    glow(65 + x0, 173 + y0, 69, 48, '#ff7b32', 0.47 + 0.05 * sin(5 * t))
    ctx.restore()
    const x = round(player.x)
    const y = round(player.y)
    const stature = round(72 * travelScale(field, y))
    const behind = y < top + height - 23
    ctx.save()
    ctx.translate(x0, y0)
    if (behind) traveler(player, x, y, stature)
    ctx.save()
    ctx.translate(left, top)
    ctx.scale(zoom, zoom)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    glow(268, 179, 274, 30, '#1b0e1e', 0.83)
    glow(198, 166, 242, 35, '#0e0716', 0.98)
    glow(306, 178, 132, 21, '#120718', 0.96)
    for (const [x, y] of [
      [52, 172],
      [206, 188],
      [320, 179],
    ])
      glow(x, y, 51, 9, '#0b0517', 1)
    ctx.drawImage(
      behind
        ? reveal((x - left) / zoom, (y - top - stature * 0.32) / zoom, (stature * 0.69) / zoom)
        : truck.canvas,
      0,
      0,
    )
    ctx.globalCompositeOperation = 'lighter'
    glow(98, 39, 66, 59, '#ff9f3f', 0.21 + 0.08 * sin(t))
    const shine = max(0, cos(t * 0.74 + pan)) ** 10
    glow(139, 57, 12, 16, '#ffb049', shine * 0.7)
    glow(139, 57, 31, 2, '#ffe479', shine * 0.94)
    for (const [x, y] of [
      [257, 105],
      [361, 101],
    ]) {
      const strength = 0.87 + 0.08 * sin(4 * t) + 0.06 * cos(3 * t)
      glow(x, y, 33, 27, '#ff7a29', strength * 0.66)
      glow(x, y, 53, 2, '#ffbc5a', strength * 0.39)
      glow(x + 27, 183, 45, 12, '#ff903b', strength * 0.33)
    }
    ctx.restore()
    ctx.save()
    for (let i = 0; i < 26; i++) {
      const v = 344 + i
      const u = round(261 + 12 * sin(i * 1.31) - i * 0.48)
      const span = round(50 + 94 * sin(i * 0.12) + 10 * cos(i))
      const ripple = round(3 * sin(i * 3 + t * 1.82))
      const row = round((height - 4 - (v - top - height) * 0.9) / zoom)
      ctx.globalAlpha = 0.54 - 0.008 * i
      ctx.drawImage(truck.canvas, (u - left + ripple) / zoom, row, span / zoom, 2, u, v, span, 1)
    }
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 33; i++) {
      const x = round(189 + ((i * 58.1) % 222) + sin(t + i) * 4)
      const y = round(347 + ((i * 13) % 21))
      ctx.globalAlpha = 0.54 * max(0, sin(i * 3.5 + t * 2.5)) ** 6
      ctx.fillStyle = '#ffbf73'
      ctx.fillRect(x, y, 2 + (i % 8), 1)
    }
    ctx.restore()
    if (!behind) traveler(player, x, y, stature)
    ctx.restore()
    const fenceX = round(-59 + pan * 49)
    const fenceY = round(-34 + tilt * 24)
    const foreground = revealFence(x + x0 - fenceX, y + y0 - fenceY - stature * 0.2, stature * 0.68)
    ctx.drawImage(foreground, fenceX, fenceY)
    ctx.globalCompositeOperation = 'screen'
    for (let i = 0; i < 120; i++) {
      const rate = 1 + (i % 4)
      const x = round(((i * 97 + rate * t * 6) % 728) - 44 + sin(i + t) * 7 + pan * rate * 7)
      const y = round(192 + sin(i * 12.23) * 137 + sin(i + t * 0.61) * 13)
      const pulse = max(0, cos(i + t * (0.74 + 0.12 * rate))) ** 2
      if (rate === 4) glow(x, y, 7, 7, '#ff8e27', pulse * 0.4)
      ctx.globalAlpha = pulse * 0.8
      ctx.fillStyle = '#ffbc5c'
      ctx.fillRect(x, y, rate > 2 ? 2 : 1, rate === 4 ? 2 : 1)
    }
  }
}
