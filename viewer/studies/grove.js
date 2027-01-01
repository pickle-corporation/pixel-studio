function createGrove({ ctx, art, hero }) {
  const { round, sin, cos, min, max, abs, PI } = Math
  const clamp = (v) => min(1, max(0, v))
  function surface(w = 640, h = 360) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d')
    g.imageSmoothingQuality = 'high'
    return g
  }
  let seed = 72931
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const woods = surface(),
    dusk = surface(),
    canopy = surface(),
    sky = surface()
  woods.drawImage(art['grove-woods'], 0, 0, 640, 360)
  const original = woods.getImageData(0, 0, 640, 360)
  const warm = dusk.createImageData(640, 360)
  const scatter = canopy.createImageData(640, 360)
  const openings = sky.createImageData(640, 360)
  for (let i = 0; i < original.data.length; i += 4) {
    const x = (i / 4) % 640,
      y = Math.floor(i / 2560)
    const r = original.data[i],
      g = original.data[i + 1],
      b = original.data[i + 2]
    const air =
      max(clamp(min(r - 180, g - 169, b - 124) / 35), clamp(min(b - 180, g - 145, b - r) / 58)) *
      clamp((192 - y) / 12)
    const leaf =
      clamp((g - b - 12) / 46) * clamp((g - r + 26) / 32) * clamp((162 - y) / 65) * (1 - air)
    const exposure = clamp(1.05 - abs(264 - x) / 600 - max(y - 256, 0) / 195)
    const lum = (r * 0.31 + g * 0.58 + b * 0.11) * exposure
    const top = clamp(y / 176)
    warm.data[i] = air * (221 + top * 34) + (1 - air) * (18 + lum * 1.22 + r * 0.18)
    warm.data[i + 1] = air * (88 + top * 113) + (1 - air) * (10 + lum * 0.77)
    warm.data[i + 2] = air * (90 + top * 19) + (1 - air) * (43 + lum * 0.16 + b * 0.15)
    warm.data[i + 3] = 255
    scatter.data[i] = 255
    scatter.data[i + 1] = 111 + g * 0.54
    scatter.data[i + 2] = 18
    scatter.data[i + 3] = leaf * (92 + g * 0.63)
    openings.data[i + 3] = 255 * air
  }
  dusk.putImageData(warm, 0, 0)
  canopy.putImageData(scatter, 0, 0)
  sky.putImageData(openings, 0, 0)
  const bough = surface(148, 130),
    clearLeaf = bough.createImageData(148, 130)
  for (let y = 0; y < 130; y++)
    for (let x = 0; x < 148; x++) {
      const i = 4 * (y * 640 + x + 282)
      const inside = x > 9 && y > 33 - max(0, x - 52) * 0.33 && y < min(130, 184 - 0.72 * x)
      clearLeaf.data[4 * (y * 148 + x) + 3] = inside
        ? 255 *
          clamp(1.05 - openings.data[i + 3] / 226) *
          clamp((148 - x) / 21) *
          clamp((y - 28 + max(0, x - 52) * 0.33) / 22)
        : 0
    }
  const leafMask = surface(148, 130)
  leafMask.putImageData(clearLeaf, 0, 0)
  function branch(t, sx, sy, fx) {
    bough.globalCompositeOperation = 'copy'
    bough.drawImage(woods.canvas, -282, 0)
    bough.globalCompositeOperation = 'source-over'
    bough.globalAlpha = fx.sunset
    bough.drawImage(dusk.canvas, -282, 0)
    bough.globalAlpha = 1
    bough.fillStyle = '#160b26aa'
    bough.fillRect(0, 0, 148, 130)
    bough.globalCompositeOperation = 'lighter'
    bough.globalAlpha = fx.leaves * (0.26 + 0.6 * clamp(1 - Math.hypot(sx - 157, sy - 120) / 226))
    bough.drawImage(canopy.canvas, -282, 0)
    bough.globalAlpha = 1
    bough.globalCompositeOperation = 'destination-in'
    bough.drawImage(leafMask.canvas, 0, 0)
    ctx.save()
    ctx.translate(39, 21)
    ctx.rotate(-0.08 + 0.018 * sin(t * 1.72) + 0.009 * cos(t * 2.85))
    ctx.scale(-1.11, 1.12)
    ctx.drawImage(bough.canvas, -148, 0)
    ctx.restore()
  }
  const disc = surface(),
    lit = surface(),
    traveler = surface(120, 150),
    shadow = surface(120, 150)
  const pollen = Array.from({ length: 205 }, () => [
    random() * 640,
    random() * 340,
    random() * 6.28,
    random(),
  ])
  const dew = Array.from({ length: 106 }, () => [
    random() * 640,
    250 + random() * 110,
    random() * 6.28,
  ])
  const beams = [
    [0.23, 0.023],
    [0.3, 0.05],
    [0.45, 0.015],
    [0.51, 0.055],
    [0.6, 0.022],
    [0.81, 0.083],
    [0.96, 0.033],
    [1.27, 0.05],
    [1.38, 0.026],
    [1.94, 0.075],
    [2.43, 0.046],
  ]
  const grass = surface(730, 76)
  for (let j = 0; j < 620; j++) {
    const x = random() * 730,
      h = (0.15 + (abs(x - 365) / 370) ** 3) * random() * 77
    const base = 78 - random() * 9
    const v = 2 + random() * 5,
      bend = (random() - 0.5) * h * 0.77
    grass.fillStyle = ['#171026', '#231531', '#321d32', '#2c2230'][j % 4]
    for (let y = 0; y < h; y++)
      grass.fillRect(round(x + bend * (y / h) ** 2), round(base - y), Math.ceil(v * (1 - y / h)), 1)
    if (h > 26 && random() > 0.5) {
      grass.fillStyle = '#a06234'
      grass.fillRect(round(x + bend), round(base - h), 1, 3)
    }
  }
  function glow(c, x, y, rx, ry, col, opacity) {
    c.save()
    c.translate(x, y)
    c.scale(rx, ry)
    c.globalAlpha = opacity
    const gradient = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    gradient.addColorStop(0, col)
    gradient.addColorStop(1, col + '00')
    c.fillStyle = gradient
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  function sun(x, y, t, fx) {
    disc.clearRect(0, 0, 640, 360)
    glow(disc, x, y, 213, 178, '#ffb643', 0.87)
    glow(disc, x, y, 133, 122, '#ffcf6a', 0.9)
    glow(disc, x, y, 74, 74, '#fffebe', 0.95)
    disc.fillStyle = '#fffecd'
    disc.beginPath()
    disc.arc(x, y, 18 + 10 * fx.sunset, 0, PI * 2)
    disc.fill()
    disc.globalCompositeOperation = 'destination-in'
    disc.drawImage(sky.canvas, 0, 0)
    disc.globalCompositeOperation = 'source-over'
    ctx.drawImage(disc.canvas, 0, 0)
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    glow(ctx, x, y, 190, 154, '#ff8230', 0.38)
    for (let i = 0; i < 4; i++)
      glow(
        ctx,
        245 + sin(t * 0.19 + i * 2) * 151,
        208 + 6 * i + sin(i + t * 0.48) * 4,
        180,
        13,
        '#fff1c8',
        0.22,
      )
    ctx.restore()
    lit.clearRect(0, 0, 640, 360)
    glow(lit, x, y, 480, 264, '#ffdc80', 1)
    lit.globalCompositeOperation = 'source-in'
    lit.drawImage(canopy.canvas, 0, 0)
    lit.globalCompositeOperation = 'source-over'
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = fx.leaves
    ctx.drawImage(lit.canvas, 0, 0)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }
  function shafts(sx, sy, t, strength) {
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    const angles = beams.map(([angle], i) => angle + 0.024 * sin(t * 0.71 + i * 0.32))
    for (const [i, [, width]] of beams.entries()) {
      ctx.save()
      ctx.translate(sx, sy)
      ctx.rotate(angles[i])
      const reach = 410
      const g = ctx.createLinearGradient(0, 0, reach, 0)
      g.addColorStop(0, '#fffbe0')
      g.addColorStop(0.48, '#ffd35b')
      g.addColorStop(1, '#ff9b2b00')
      ctx.fillStyle = g
      for (let j = 1; j <= 6; j++) {
        const end = reach * width * (0.36 + j * 0.22)
        ctx.globalAlpha = strength * (0.064 + 0.025 * sin(i + t * 2))
        ctx.beginPath()
        ctx.moveTo(0, -2)
        ctx.lineTo(reach, -end)
        ctx.lineTo(reach, end)
        ctx.lineTo(0, 2)
        ctx.closePath()
        ctx.fill()
      }
      ctx.restore()
    }
    for (const [u, v, p, size] of pollen) {
      const x = round((u + t * 5 + 11 * cos(t * 0.7 + p) + 640) % 640)
      const y = round((v + 360 + 12 * sin(t * 0.75 + p) + t * 3) % 360)
      const angle = Math.atan2(y - sy, x - sx)
      const inBeam = angles.some((a, i) => abs(a - angle) < beams[i][1] * 1.6)
      const k = strength * (0.55 + 0.45 * sin(t * 2 + p)) * (inBeam ? 1 : 0.32)
      if (k > 0.55) glow(ctx, x, y, 6, 6, '#ffd55a', k * 0.8)
      ctx.globalAlpha = k
      ctx.fillStyle = '#fffbb0'
      ctx.fillRect(x, y, size > 0.7 ? 2 : 1, 2)
    }
    ctx.restore()
  }
  const reflection = surface(192, 284)
  const pool = new Path2D()
  const banks = Array.from({ length: 25 }, (_, row) => {
    const y = row + 293
    const radius = 73 * Math.sqrt(1 - ((row - 12) / 12.3) ** 2)
    const x = round(202 - radius + 7 * sin(row * 1.3) + 4 * cos(row * 0.6))
    const width = round(2 * radius + 8 * sin(row * 4.8))
    pool.rect(x, y, width, 1)
    return { x, y, width }
  })
  let contacts = []
  const waves = []
  function impact(player, frame, t) {
    while (waves.length && t - waves[0].start > 1.14) waves.shift()
    if (player.action !== 'idle') {
      for (const foot of frame.contacts) {
        if (contacts.includes(foot)) continue
        const [u, v] = frame.points[foot]
        const x = round(player.x + (u - frame.pivot[0]) * frame.scale)
        const y = round(player.y + (v - frame.pivot[1]) * frame.scale)
        const bank = banks[y - banks[0].y]
        if (!bank || x < bank.x || x >= bank.x + bank.width) continue
        waves.push({
          x,
          y,
          start: t,
          force: player.action === 'run' ? 1 : 0.76,
          drift: player.vx * 0.12,
        })
      }
    }
    contacts = frame.contacts
  }
  function disturbance(x, y, t) {
    let displacement = 0
    for (const wave of waves) {
      const age = t - wave.start
      const d = Math.hypot(x - wave.x, (y - wave.y) * 4) - age * 45
      displacement += wave.force * (1.14 - age) * 4 * sin(d * 0.54) * clamp(1 - abs(d) / 25)
    }
    return round(displacement)
  }
  function mirror(t, sx, sunset) {
    reflection.drawImage(ctx.canvas, -106, 0)
    ctx.save()
    ctx.fillStyle = '#351f35'
    ctx.globalAlpha = 0.82
    ctx.fill(pool)
    ctx.clip(pool)
    for (const { x, y, width } of banks) {
      const i = y - 305
      const row = 153 - i * 9
      ctx.globalAlpha = 0.77
      const strip = waves.length ? 6 : width
      for (let u = x; u < x + width; u += strip) {
        const offset = disturbance(u, y, t)
        ctx.drawImage(
          reflection.canvas,
          u - 106 + round(sin(i + t * 2) * 2),
          row + offset * 4,
          strip,
          1,
          u,
          y,
          strip,
          1,
        )
      }
      const u = round(sx + 5 * sin(t * 2.9 + i * 3.1)) + disturbance(sx, y, t)
      ctx.globalAlpha = sunset * 0.85
      ctx.fillStyle = '#fff2a1'
      ctx.fillRect(u - 9, y, round(10 + 8 * cos(i * 2.1 + t * 2)), 1)
    }
    ctx.restore()
  }
  function splashes(t, sunset) {
    ctx.save()
    ctx.clip(pool)
    for (const { x, y, start, force } of waves) {
      const age = t - start
      const opacity = force * clamp(1.14 - age)
      for (const r of [age * 45 + 4, age * 45 - 6]) {
        if (r < 2) continue
        const ry = r * 0.24
        for (let v = -Math.floor(ry); v <= ry; v++) {
          const chord = (dy) => r * Math.sqrt(max(0, 1 - (dy / ry) ** 2))
          const inner = chord(abs(v) + 0.56)
          const outer = chord(max(0, abs(v) - 0.56))
          const span = round(outer - inner) + 1
          for (const side of [-1, 1]) {
            const u = round(x + side * (side === 1 ? inner : outer))
            ctx.globalAlpha = opacity * 0.78
            ctx.fillStyle = '#3a243f'
            ctx.fillRect(u, y + v + 1, span, 1)
            ctx.globalAlpha = opacity * (0.78 + 0.22 * sin(v * 1.7 + side + t * 4))
            ctx.fillStyle = sunset > 0.5 ? '#ffefac' : '#dcf8ff'
            ctx.fillRect(u, y + v, span, 1)
          }
        }
      }
    }
    ctx.restore()
    ctx.save()
    for (const { x, y, start, force, drift } of waves) {
      const age = t - start
      if (age > 0.5) continue
      glow(ctx, x, y, 22, 6, '#ffe9b0', force * clamp(1 - age * 4) * 0.75)
      for (let i = 0; i < 18 * force; i++) {
        const a = i * 2.4 + x
        const flight = age / (force * (0.38 + 0.12 * sin(i * 8 + x)))
        if (flight >= 1) continue
        const dx = (drift + cos(a) * force * (19 + 13 * sin(i * 7))) * flight
        const dy = sin(a) * flight * 5 - 4 * flight * (1 - flight) * force * (16 + 11 * cos(i * 4))
        const u = round(x + dx),
          v = round(y + dy)
        if (i % 4 === 0) glow(ctx, u, v, 5, 5, '#ffb747', 0.69 * sin(PI * flight))
        ctx.globalAlpha = clamp(3 - 3 * flight)
        ctx.fillStyle = '#704850'
        ctx.fillRect(u, v + 1, 2, 2)
        ctx.fillStyle = sunset > 0.5 ? '#fff7b4' : '#e5faff'
        ctx.fillRect(u, v, i % 3 ? 2 : 1, flight < 0.25 ? 3 : 1)
      }
    }
    ctx.restore()
  }
  function rowan(player, sx, t, sunset) {
    const x = round(player.x),
      y = round(player.y)
    traveler.clearRect(0, 0, 120, 150)
    traveler.imageSmoothingEnabled = false
    const pose = hero(
      60,
      130,
      101 + (y - 312) * 0.29,
      player.direction,
      player.action,
      player.phase,
      traveler,
    )
    impact(player, pose, t)
    mirror(t, sx, sunset)
    function ink(color) {
      shadow.globalCompositeOperation = 'copy'
      shadow.drawImage(traveler.canvas, 0, 0)
      shadow.globalCompositeOperation = 'source-in'
      shadow.fillStyle = color
      shadow.fillRect(0, 0, 120, 150)
    }
    ink('#180e2b')
    ctx.save()
    ctx.globalAlpha = 0.76
    ctx.translate(x, y)
    ctx.transform(1, 0, (sx - x) * 0.008 * sunset, -0.08 - 0.42 * sunset, 0, 0)
    ctx.drawImage(shadow.canvas, -60, -130)
    ctx.restore()
    glow(ctx, x, y, 38, 5, '#160d20', 0.87)
    ink('#ffde74')
    ctx.globalAlpha = sunset
    ctx.drawImage(shadow.canvas, x - 60 + Math.sign(sx - x) * 2, y - 131)
    ctx.globalAlpha = 1
    traveler.save()
    traveler.globalCompositeOperation = 'source-atop'
    traveler.fillStyle = '#25132c44'
    traveler.fillRect(0, 0, 120, 150)
    const rim = traveler.createLinearGradient(sx < x ? 39 : 81, 0, 60, 0)
    rim.addColorStop(0, '#ff952e')
    rim.addColorStop(1, '#e9491400')
    traveler.globalAlpha = sunset
    traveler.fillStyle = rim
    traveler.fillRect(0, 0, 120, 150)
    traveler.restore()
    if (y <= 317 && x > 67 && x < 335) {
      ctx.save()
      ctx.clip(pool)
      ctx.globalAlpha = 0.52
      for (let v = max(293, y); v <= 317; v++) {
        const u = x - 60 + round(sin(v * 7 + t * 3) * 1.7) + disturbance(x, v, t)
        ctx.drawImage(traveler.canvas, 0, 130 - 2 * (v - y), 120, 2, u, v, 120, 1)
      }
      ctx.restore()
    }
    ctx.drawImage(traveler.canvas, x - 60, y - 130)
    splashes(t, sunset)
  }
  return (t, dt, fx, input) => {
    const { player } = input
    const pan = min(1, max(-1, (player.x - 320) / 263))
    const sunset = fx.sunset
    const sx = round(172 - pan * 81),
      sy = round(26 + sunset * (124 + 12 * pan))
    const shift = round(-13 * pan)
    ctx.save()
    ctx.translate(shift - 16, -9)
    ctx.scale(1.05, 1.05)
    ctx.drawImage(woods.canvas, 0, 0)
    ctx.globalAlpha = sunset
    ctx.drawImage(dusk.canvas, 0, 0)
    ctx.globalAlpha = 1
    sun(sx, sy, t, fx)
    branch(t, sx, sy, fx)
    ctx.fillStyle = '#1b102beb'
    ctx.globalAlpha = 0.34 + 0.32 * sunset
    for (const [x, r] of [
      [53, 52],
      [561, 78],
    ]) {
      const dx = (x - sx) * sunset
      ctx.beginPath()
      ctx.moveTo(x - r, 267)
      for (let n = -r; n <= r; n += 3) ctx.lineTo(x + n, 266 + sin(n * 3.6) * 2 + 3 * cos(n * 0.3))
      for (const side of [1, -1])
        for (let n = 0; n <= 40; n++) {
          const fraction = side === 1 ? n / 40 : 1 - n / 40
          const rough = 4 * sin(n * 16) + 5 * sin(n * 1.15) + 3 * cos(n * 0.53)
          ctx.lineTo(
            x + dx * fraction + side * r * (1 + fraction * 0.9) + rough,
            267 + (23 + 110 * sunset) * fraction,
          )
        }
      ctx.closePath()
      ctx.fill()
    }
    ctx.globalAlpha = 1
    shafts(sx, sy, t, fx.rays)
    ctx.restore()
    const lightX = sx * 1.05 + shift - 16
    rowan(player, lightX, t, sunset)
    for (const [x, y, p] of dew) {
      const flash = max(0, sin(p + t * 1.8)) ** 14
      if (flash < 0.08) continue
      ctx.globalAlpha = flash
      ctx.fillStyle = '#fffbb8'
      ctx.fillRect(round(x), round(y), 2, 1)
    }
    ctx.globalAlpha = 1
    ctx.drawImage(grass.canvas, round(-45 + shift * 2.7 + sin(t * 1.3) * 2), 292)
  }
}
