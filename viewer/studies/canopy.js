function createCanopy({ ctx, art, hero }) {
  const { round, sin, cos, min, max, PI } = Math
  const clamp = (v) => max(0, min(1, v))
  function surface(w, h) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d')
    g.imageSmoothingQuality = 'high'
    return g
  }
  const falls = surface(672, 378)
  falls.drawImage(art['canopy-falls'], 0, 0, 672, 378)
  const width = 475,
    height = 272
  const branch = surface(width, height)
  const transmission = surface(width, height)
  const sunlight = surface(width, height)
  branch.drawImage(art['canopy-branch'], 0, 0, width, height)
  const leaves = branch.getImageData(0, 0, width, height)
  const warm = transmission.createImageData(width, height)
  for (let i = 0; i < leaves.data.length; i += 4) {
    const r = leaves.data[i],
      g = leaves.data[i + 1],
      b = leaves.data[i + 2]
    const tissue = clamp((g - r + 14) / 31) * clamp((g - b) / 40)
    const dew = clamp((b - 105) / 85)
    const brightness = (1 - dew) * tissue
    leaves.data[i] = r * (1 - 0.72 * brightness)
    leaves.data[i + 1] = g * (1 - 0.51 * brightness)
    leaves.data[i + 2] = b + 19 * brightness
    warm.data[i] = r * 0.83 + g * 0.72
    warm.data[i + 1] = g * 1.35 + 38
    warm.data[i + 2] = b * 0.83 + max(0, g - 168)
    warm.data[i + 3] = leaves.data[i + 3] * brightness
  }
  branch.putImageData(leaves, 0, 0)
  transmission.putImageData(warm, 0, 0)
  function glow(x, y, w, h, tint) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(w, h)
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    gradient.addColorStop(0, tint)
    gradient.addColorStop(1, tint.slice(0, 7) + '00')
    ctx.fillStyle = gradient
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  function bough(t, sun, amount, look) {
    const x = round(-66 - look * 44)
    const y = round(-34 + 6 * cos(t * 0.85))
    const angle = -0.04 + 0.014 * sin(t * 1.52) + 0.006 * cos(t * 2.7)
    const u = (sun - x) * cos(angle) + (97 - y) * sin(angle)
    const v = (97 - y) * cos(angle) - (sun - x) * sin(angle)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    const gradient = sunlight.createRadialGradient(u, v, 10, u, v, 235)
    gradient.addColorStop(0, '#fff')
    gradient.addColorStop(0.4, '#ffffffe2')
    gradient.addColorStop(1, '#ffffff00')
    sunlight.globalCompositeOperation = 'copy'
    sunlight.drawImage(transmission.canvas, 0, 0)
    sunlight.globalCompositeOperation = 'destination-in'
    sunlight.fillStyle = gradient
    sunlight.fillRect(0, 0, width, height)
    ctx.drawImage(branch.canvas, 0, 0)
    ctx.globalAlpha = amount
    ctx.drawImage(sunlight.canvas, 0, 0)
    ctx.globalCompositeOperation = 'screen'
    ctx.globalAlpha = amount * 0.37
    glow(u, v, 72, 72, '#ffb900')
    for (const [a, b] of [
      [112, 158],
      [167, 142],
      [190, 179],
      [308, 201],
      [353, 199],
      [386, 217],
    ]) {
      const flicker = max(0, cos(t * 3 + a)) ** 8
      ctx.globalAlpha = amount * flicker
      ctx.fillStyle = '#fffef1'
      ctx.fillRect(a - 3, b, 7, 1)
      ctx.fillRect(a, b - 3, 1, 7)
      glow(a, b, 9, 9, '#ffed86')
    }
    ctx.restore()
  }
  const streams = [
    [400, 201, 253],
    [434, 161, 248],
    [465, 93, 144],
    [499, 93, 123],
    [481, 153, 257],
    [493, 158, 260],
    [506, 143, 258],
    [521, 89, 233],
    [536, 77, 118],
    [547, 71, 109],
    [570, 135, 205],
  ]
  function cascade(t) {
    ctx.fillStyle = '#eeffff'
    for (const [x, top, bottom] of streams) {
      for (let i = 0; i < 10; i++) {
        const age = (i * 0.618 + x + t * 1.78) % 1
        ctx.globalAlpha = 0.45 * sin(PI * age)
        ctx.fillRect(
          round(x + 7 * sin(i + x)),
          round(top + (bottom - top) * age ** 1.25),
          1 + (i % 2),
          3 + round(10 * age),
        )
      }
    }
    for (let i = 0; i < 85; i++) {
      const age = (i * 0.71 + t * (0.74 + (i % 4) * 0.19)) % 1
      ctx.globalAlpha = sin(PI * age) * 0.88
      ctx.fillRect(
        round(460 + 63 * cos(i * 27) + age * 32 * sin(i)),
        round(264 - (12 + (i % 14)) * 4 * age * (1 - age)),
        1 + (i % 2),
        2,
      )
    }
    ctx.globalAlpha = 0.4
    for (let i = 0; i < 7; i++)
      glow(468 + 53 * sin(t * 0.45 + i), 253 - 7 * cos(t + i), 70, 24, '#c7ffff')
    ctx.globalAlpha = 1
  }
  function water(t, sun) {
    for (let y = 274; y < 376; y++) {
      const start = y < 298 ? 68 : y < 326 ? 196 : 324
      const end = y < 288 ? 535 : 638
      const x = round(start + 1.9 * sin(t * 3 + y * 1.4) + 0.95 * cos(t * 5 + y * 0.3))
      const dy = round(sin(t * 4 + y * 0.42))
      ctx.drawImage(falls.canvas, x, y + dy, end - start, 1, start, y, end - start, 1)
      const spark = round(sun + 61 * sin(y * 79) + 5 * cos(t * 2 + y))
      if (spark < start || spark > end) continue
      ctx.globalAlpha = 0.78 * (0.5 + 0.5 * cos(t * 3 + y * 371))
      ctx.fillStyle = '#fff6a3'
      ctx.fillRect(spark, y, 7 + round(4 * sin(y * 17)), 1)
    }
    ctx.globalAlpha = 1
    for (let i = 0; i < 35; i++) {
      const x = round(239 + ((i * 391) % 354) + 2 * sin(t * 3 + i))
      const y = 280 + ((i * 37) % 47)
      ctx.globalAlpha = max(0, sin(t * 3 + i * 8)) ** 5
      ctx.fillStyle = '#f8feff'
      ctx.fillRect(x - 3, y, 7, 1)
      ctx.fillRect(x, y - 1, 1, 3)
    }
    ctx.globalAlpha = 1
  }
  const wader = surface(104, 120)
  wader.imageSmoothingEnabled = false
  let contacts = []
  let wakes = []
  function ripple(x, y, radius, alpha) {
    ctx.globalAlpha = alpha
    for (let side of [-1, 1]) {
      for (let u = -radius; u <= radius; u++) {
        const h = Math.sqrt(radius * radius - u * u)
        const v = round(y + side * h * 0.21)
        ctx.fillStyle = '#05677b'
        ctx.fillRect(x + u, v + 1, 1, 1)
        if (sin(0.39 * u + radius * 2 + side) < -0.5) continue
        ctx.fillStyle = '#d7ffff'
        ctx.fillRect(x + u, v, 1, 1)
      }
    }
  }
  function wade(player, t, dt) {
    const { direction, action, phase } = player
    const x = round(player.x)
    const y = round(player.y)
    const depth = round(8 + (340 - y) * 0.12 + sin(t * 3.2))
    const line = y - depth
    wader.clearRect(0, 0, 104, 120)
    const frame = hero(52, 101, 81 + (y - 308) * 0.31, direction, action, phase, wader)
    wader.save()
    wader.globalCompositeOperation = 'source-atop'
    const tint = wader.createLinearGradient(0, 22, 0, 103)
    tint.addColorStop(0, '#ffef9288')
    tint.addColorStop(0.31, '#fce7a800')
    tint.addColorStop(0.8, '#006c7c25')
    tint.addColorStop(1, '#16cbb1b0')
    wader.fillStyle = tint
    wader.fillRect(0, 0, 104, 120)
    wader.restore()
    if (dt) {
      wakes = wakes.filter((wave) => t - wave.start < 1)
      if (action !== 'idle') {
        for (const foot of frame.contacts) {
          if (contacts.includes(foot)) continue
          wakes.push({
            x: round(x + (frame.points[foot][0] - frame.pivot[0]) * frame.scale),
            y: round(line + (frame.points[foot][1] - frame.pivot[1]) * frame.scale),
            start: t,
            run: action === 'run',
          })
        }
      }
      contacts = frame.contacts
    }
    ctx.save()
    ctx.imageSmoothingEnabled = false
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(98, 262)
    ctx.lineTo(499, 262)
    ctx.lineTo(640, 280)
    ctx.lineTo(640, 360)
    ctx.lineTo(300, 360)
    ctx.lineTo(288, 336)
    ctx.lineTo(167, 311)
    ctx.lineTo(116, 288)
    ctx.closePath()
    ctx.clip()
    glow(x + 4, line + 2, 39, 8, '#014452b8')
    for (let i = 0; i < 38; i++) {
      const dx = round(2.4 * sin(t * 2.8 + i * 1.8) + sin(i * 5 + t * 5))
      ctx.globalAlpha = (1 - i / 38) * 0.54
      ctx.drawImage(wader.canvas, 0, 100 - depth - i * 2, 104, 2, x - 52 + dx, line + i, 104, 1)
    }
    ctx.globalAlpha = 0.39
    ctx.drawImage(wader.canvas, 0, 101 - depth, 104, depth, x - 53, line, 104, depth)
    ripple(x, line, 17 + round(2 * sin(t * 3)), 0.78)
    for (const wave of wakes) {
      const age = t - wave.start
      ripple(wave.x, wave.y, 6 + round(age * (wave.run ? 39 : 27)), 0.85 * (1 - age))
      const arc = age * 2.5
      if (arc >= 1) continue
      ctx.fillStyle = '#deffff'
      for (let i = 0; i < 7; i++) {
        const dx = round(sin(i * 4) * arc * (wave.run ? 32 : 20))
        const dy = round(4 * arc * (1 - arc) * (wave.run ? 2 : 1) * (5 + i))
        ctx.fillRect(wave.x + dx, wave.y - dy, 1, 2)
      }
    }
    ctx.restore()
    ctx.drawImage(wader.canvas, 0, 0, 104, 101 - depth, x - 52, y - 101, 104, 101 - depth)
    ctx.restore()
  }
  return (t, dt, fx, input) => {
    const look = max(-1, min(1, (input.player.x - 389) / 232))
    const sun = 193 + look * 140
    ctx.save()
    const shift = round(-16 - look * 12)
    ctx.translate(shift, -9)
    ctx.drawImage(falls.canvas, 0, 0)
    cascade(t)
    water(t, sun - shift)
    ctx.globalAlpha = 0.23
    glow(230 + 50 * sin(t * 0.26), 192, 194, 41, '#f8ffcf')
    ctx.restore()
    wade(input.player, t, dt)
    glow(sun, 97, 135, 135, '#fff7b2c4')
    for (let i = 0; i < 58; i++) {
      const age = (t * 0.1 + i * 0.618) % 1
      const x = round((i * 73 + age * 61) % 640)
      const y = round(45 + ((i * 33) % 256) - 58 * age + 11 * sin(t + i))
      ctx.globalAlpha = 0.9 * sin(age * PI)
      ctx.fillStyle = '#fff5a9'
      ctx.fillRect(x, y, 2, 1 + (i % 2))
    }
    ctx.globalAlpha = 1
    bough(t, sun, fx.leaves, look)
  }
}
