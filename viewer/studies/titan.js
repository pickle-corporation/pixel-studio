function createTitan({ ctx, art, hero }) {
  const { sin, cos, abs, round, max, min, floor } = Math
  const w = 226,
    h = 310,
    left = 284,
    top = 14
  function layer(width, height, image) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const c = canvas.getContext('2d')
    if (image) {
      c.imageSmoothingQuality = 'high'
      c.drawImage(image, 0, 0, width, height)
    }
    return c
  }
  const port = layer(640, 360, art['titan-land'])
  const mech = layer(w, h, art['titan-mech'])
  const sky = port.getImageData(0, 0, 640, 360).data
  const matte = layer(80, 45, art['titan-land']).getImageData(0, 0, 80, 45).data
  const armor = mech.getImageData(0, 0, w, h)
  const base = armor.data.slice()
  const panels = [
    [414, 356, 235, 179, -0.26, 228, 0.76],
    [895, 598, 171, 177, -0.14, 349, 0.74],
    [125, 707, 130, 113, 0.22, 98, 0.5],
    [152, 389, 97, 129, -0.48, 71, 0.47],
    [826, 235, 187, 153, 0.2, 462, 0.32],
    [406, 698, 92, 113, -0.07, 334, 0.4],
    [255, 911, 100, 84, 0.1, 150, 0.4],
    [635, 851, 110, 82, -0.14, 270, 0.44],
    [766, 1170, 136, 60, -0.08, 352, 0.27],
    [194, 1330, 144, 60, -0.04, 130, 0.25],
    [822, 1328, 201, 60, -0.03, 270, 0.31],
  ]
  const facets = [],
    seams = []
  const damage = layer(w, h)
  let seed = 3904
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = 4 * (y * w + x)
      const r = base[i],
        g = base[i + 1],
        b = base[i + 2]
      if (base[i + 3] < 235 || max(r, g) < 82 || g > 228) continue
      const painted = r > b * 1.5
      if (min(base[i - 4], base[i + 4], base[i - 4 * w], base[i + 4 * w]) < r * 0.55)
        seams.push([x, y, painted])
      for (const [cx, cy, rx, ry, tilt, bearing, polish] of panels) {
        const a = ((x * 1071) / w - cx) / rx
        const v = ((y * 1469) / h - cy) / ry - tilt * a
        const edge = 1 - a * a - v * v
        if (edge < 0) continue
        const u = round(bearing + 275 * a * (1 + a * a * 0.25))
        const j = round(190 + 205 * (v - a * a * 0.28))
        const metal = painted ? 0.21 : polish
        const strength = metal * min(1, edge * 5, (max(g, r) - 70) / 34, (245 - g) / 48)
        facets.push({ i, u, j, strength, mirror: polish > 0.65 })
        break
      }
    }
  }
  function mark(x, y, color, alpha) {
    damage.globalAlpha = alpha
    damage.fillStyle = color
    damage.fillRect(x, y, 1, 1)
  }
  for (const [x, y, painted] of seams) {
    if (y < 42 || random() > (painted ? 0.2 : 0.046) + (0.076 * y) / h) continue
    const radius = 1 + floor(random() * 2.9)
    const drip = random() < 0.29 ? floor(random() * 14) : 0
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius + (dx === 0 ? drip : 0); dy++) {
        const fade =
          dy > radius
            ? 0.55 * (1 - (dy - radius) / drip)
            : 1 - (dx * dx + dy * dy) / (radius * radius + 1)
        if (fade > 0) mark(x + dx, y + dy, '#a74523', fade * (0.32 + random() * 0.58))
      }
    }
    for (let j = 0; j < radius * 2; j++) {
      const u = x + round((random() - 0.5) * radius * 2)
      const v = y + round((random() - 0.5) * radius)
      if (random() < 0.24) mark(u, v + 1, '#ffc683', 0.43)
      mark(u, v, random() < 0.6 ? '#422333' : '#8e3924', 0.89)
    }
  }
  for (const [x, y, length, slope] of [
    [68, 79, 20, -0.77],
    [74, 79, 12, -0.72],
    [168, 47, 19, -0.68],
    [156, 54, 8, -0.81],
    [172, 130, 23, -0.52],
    [183, 129, 9, -0.55],
    [17, 147, 8, 0.69],
    [147, 235, 17, -0.78],
    [142, 235, 11, -0.8],
    [36, 226, 16, -0.44],
    [27, 285, 9, -0.62],
    [164, 282, 19, -0.42],
  ]) {
    for (let j = 0; j < length; j++) {
      const row = y + round(j * slope)
      mark(x + j, row + 1, '#ffe8be', 0.48)
      mark(x + j, row, '#37273b', 0.72)
    }
  }
  for (const [cx, cy, radius] of [
    [152, 66, 5],
    [196, 61, 3],
    [40, 220, 4],
    [73, 238, 6],
    [129, 223, 6],
    [175, 211, 4],
    [174, 267, 3],
    [151, 213, 3],
  ]) {
    for (let i = 0; i < radius * 4; i++) {
      const x = cx + round((random() - 0.5) * radius * 2)
      const y = cy + round((random() - 0.5) * radius)
      const depth = 1 + floor(random() * radius * 0.6)
      mark(x, y + depth, '#ffdea4', 0.81)
      for (let j = 0; j < depth; j++) mark(x, y + j, random() < 0.7 ? '#482638' : '#9a5245', 0.9)
      if (i % 6 === 0) {
        const length = floor(random() * 8) + 5
        for (let j = depth; j < length; j++) mark(x, y + j, '#923820', 0.62 * (1 - j / length))
      }
    }
  }
  damage.globalAlpha = 1
  damage.globalCompositeOperation = 'destination-in'
  damage.drawImage(mech.canvas, 0, 0)

  function coat(yaw, pitch, reflection, wear) {
    for (const { i, u, j, strength, mirror } of facets) {
      const x = abs(u + yaw)
      const y = min(359, max(0, j + pitch))
      const mapped = x >= 640 ? 1279 - x : x
      const q = mirror ? 4 * (640 * y + mapped) : 4 * (80 * floor(y / 8) + floor(mapped / 8))
      const radiance = mirror ? sky : matte
      const mix = strength * reflection
      for (let c = 0; c < 3; c++) {
        const value = base[i + c]
        armor.data[i + c] = value + mix * (radiance[q + c] * 1.12 - 0.88 * value)
      }
    }
    mech.putImageData(armor, 0, 0)
    mech.globalAlpha = wear
    mech.drawImage(damage.canvas, 0, 0)
    mech.globalAlpha = 1
  }
  function shadow(x, y, rx, ry, opacity) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(rx, ry)
    const shade = ctx.createRadialGradient(0, 0, 0.2, 0, 0, 1)
    shade.addColorStop(0, '#050620')
    shade.addColorStop(1, '#05062000')
    ctx.globalAlpha = opacity
    ctx.fillStyle = shade
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  function light(x, y, r, color, intensity) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r)
    glow.addColorStop(0, color)
    glow.addColorStop(1, color + '00')
    ctx.globalAlpha = intensity
    ctx.fillStyle = glow
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  const dock = layer(752, 100)
  dock.imageSmoothingQuality = 'high'
  function bollard(x, y, side) {
    dock.save()
    dock.translate(x + 56, y - 260)
    dock.scale(side, 1)
    function bar(color, u, v, width, height) {
      dock.fillStyle = color
      dock.fillRect(u, v, width, height)
    }
    const ink = '#0b0921'
    for (let i = -7; i < 14; i++) {
      const u = i * 13,
        v = round(35 + u * (u < 0 ? 0.3 : 0.57) - u * u * 0.0016)
      const r = i % 2 ? 3 : 6
      for (let k = -8; k <= 8; k++) {
        const d = round(r * Math.sqrt(1 - (k / 9) ** 2))
        const j = v + round(k * 0.48)
        bar(ink, u + k, j - d, 1, 5)
        bar(ink, u + k, j + d, 1, 5)
        bar(side === 1 ? '#824259' : '#63385a', u + k, j - d, 1, 1)
        if (k > 0 && k < 5) bar('#e5654a', u + k, j - d, 1, 1)
      }
    }
    dock.drawImage(art['titan-bollard'], -26, 0, 52, 93)
    dock.restore()
  }
  bollard(48, 290, 1)
  bollard(595, 279, -1)
  const mist = Array.from({ length: 24 }, () => [
    135 + random() * 474,
    204 + random() * 34,
    random() * 6,
    38 + random() * 72,
  ])
  const embers = Array.from({ length: 86 }, () => [
    random() * 700,
    random() * 171,
    random() * 6,
    random(),
  ])
  function air(t) {
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    ctx.scale(1, 0.14)
    for (const [x, y, a, r] of mist) {
      light(
        round(x + sin(t * 0.4 + a) * 26),
        round(y + sin(a + t * 0.8) * 2) / 0.14,
        r,
        x < 236 ? '#eb8f91' : '#769fe9',
        0.24 + 0.065 * cos(a + t * 0.6),
      )
    }
    ctx.restore()
  }
  function foreground(t, pan) {
    ctx.save()
    ctx.translate(-round(pan * 29), 0)
    ctx.drawImage(dock.canvas, -56, 260)
    ctx.globalCompositeOperation = 'lighter'
    for (const [u, v, a, s] of embers) {
      const x = round((u + t * (5 + 14 * s)) % 700) - 30
      const y = round(325 - v + sin(a + t) * 7)
      const pulse = max(0, cos(a + t * (1 + s))) ** 3
      if (pulse < 0.04) continue
      const color = x < 300 ? '#ff8b38' : '#78ceff'
      if (s > 0.42) light(x, y, 5, color, pulse * 0.5)
      ctx.fillStyle = x < 300 ? '#ffd18d' : '#93ccff'
      ctx.globalAlpha = pulse * 0.9
      ctx.fillRect(x, y, s > 0.8 ? 2 : 1, 1)
    }
    ctx.restore()
  }
  const human = layer(48, 52)
  const reveal = createOccluder(mech.canvas)
  human.imageSmoothingQuality = 'high'
  return (t, dt, fx, { player }) => {
    const yaw = (player.x - 320) * 0.83
    const pitch = (player.y - 317) * 1.37
    coat(round(yaw), round(pitch), fx.reflection, fx.wear)
    ctx.save()
    ctx.imageSmoothingEnabled = false
    const pan = yaw / 190
    ctx.save()
    ctx.translate(-12 - round(4 * pan), -6)
    ctx.scale(1.038, 1.022)
    ctx.drawImage(port.canvas, 0, 0)
    for (let y = 236; y < 282; y++) {
      const offset = round(1.6 * sin(y * 2.7 + t * 2) + sin(y * 4 + t))
      ctx.drawImage(port.canvas, 118, y, 369, 1, 118 + offset, y, 369, 1)
    }
    ctx.globalCompositeOperation = 'lighter'
    light(135, 207, 81, '#ff7825', 0.25 + 0.018 * cos(t))
    air(t)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 0.76
    ctx.fillStyle = '#211836'
    for (let i = 0; i < 3; i++) {
      const x = round(((249 + 10 * t - i * 14) % 680) - 20)
      const y = round(157 - 10 * i + 3 * sin(t + i))
      const lift = round(1.7 * sin(4 * t + i))
      ctx.fillRect(x - 1, y, 3, 1)
      for (const sign of [-1, 1]) {
        ctx.fillRect(x + sign * 2 - 1, y + round(lift / 2), 2, 1)
        ctx.fillRect(x + sign * 4 - 1, y + lift, 2, 1)
      }
    }
    ctx.restore()
    ctx.translate(-round(7 * pan), 0)
    ctx.drawImage(port.canvas, 0, 282, 640, 78, -9, 282, 658, 78)
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = '#ffae59'
      ctx.globalAlpha = 0.35 * max(0, sin(i * 3 + t * 2.7)) ** 2
      ctx.fillRect(round(122 + 19 * sin(i * i)), 284 + 3 * i, 4 + round(7 * cos(i) ** 2), 1)
    }
    ctx.restore()
    shadow(458, 325, 196, 21, 0.73)
    for (let i = 0; i < 36; i++) {
      ctx.globalAlpha = 0.33 * (1 - i / 36)
      const offset = round(sin(i * 4 + t) * 1.3)
      ctx.drawImage(mech.canvas, 0, h - i * 2 - 2, w, 2, left + offset, top + h + i, w, 1)
    }
    shadow(334, 316, 67, 9, 0.93)
    shadow(447, 322, 67, 10, 0.96)
    ctx.globalCompositeOperation = 'screen'
    for (let i = 0; i < 32; i++) {
      const age = (t * 0.54 + i * 0.023) % 2
      if (age >= 1) continue
      const x = round(465 + age * 93 + sin(i * 3 + age * 7) * age * 16)
      const y = round(103 - 53 * age + age * 16 * cos(i * 2.7 + age * 6))
      const weight = (1 - age) ** 2
      light(x, y, 6 + 22 * age, '#ffb289', weight * 0.24)
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    const x = round(player.x)
    const y = round(player.y)
    const height = round(34 + (y - 314) * 0.13)
    const visibility = fx.scale
    const behind = y < 317 && visibility > 0
    human.clearRect(0, 0, 48, 52)
    hero(24, 42, height, player.direction, player.action, player.phase, human)
    function traveler() {
      ctx.save()
      ctx.globalCompositeOperation = 'source-over'
      shadow(x + 7, y, 23, 3, 0.84 * visibility)
      shadow(x, y, 9, 2, visibility)
      ctx.globalAlpha = 0.31 * visibility
      ctx.save()
      ctx.translate(x - 24, y)
      ctx.scale(1, -0.7)
      ctx.drawImage(human.canvas, 0, -42)
      ctx.restore()
      ctx.globalAlpha = visibility
      ctx.shadowColor = '#ffad62'
      ctx.shadowOffsetX = -1
      ctx.drawImage(human.canvas, x - 24, y - 42)
      ctx.restore()
    }
    if (behind) traveler()
    ctx.drawImage(behind ? reveal(x - left, y - top, height, visibility) : mech.canvas, left, top)
    ctx.globalCompositeOperation = 'lighter'
    light(left + 82, top + 36, 16, '#3affeb', 0.45 + 0.13 * sin(t * 2.7))
    light(left + 116, top + 4, 11, '#ff7725', max(0, cos(t * 3)) ** 8)
    ctx.globalCompositeOperation = 'source-over'
    if (!behind && visibility) traveler()
    ctx.restore()
    foreground(t, pan)
  }
}
