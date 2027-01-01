function createSnow({ ctx, art, hero, field }) {
  const { sin, cos, atan2, hypot, round } = Math
  const fireX = 354,
    fireY = 260,
    depth = 0.4
  function buffer(width, height) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const c = canvas.getContext('2d')
    c.imageSmoothingEnabled = false
    return c
  }
  const dawn = !!art['pass-land']
  const land = buffer(660, 360)
  land.imageSmoothingEnabled = true
  land.imageSmoothingQuality = 'high'
  land.drawImage(art[dawn ? 'pass-land' : 'snow-land'], 0, 0, 660, 360)
  land.fillStyle = 'rgba(7,15,62,.27)'
  if (!dawn) land.fillRect(0, 0, 660, 360)
  const skyline = buffer(660, 234)
  skyline.drawImage(land.canvas, 0, 0)
  const fade = skyline.createLinearGradient(0, 206, 0, 234)
  fade.addColorStop(0, 'black')
  fade.addColorStop(1, 'transparent')
  skyline.globalCompositeOperation = 'destination-in'
  skyline.fillStyle = fade
  skyline.fillRect(0, 0, 660, 234)
  const prints = buffer(640, 360)
  const coat = buffer(96, 112)
  const shade = buffer(96, 112)
  let seed = 41
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const flakes = Array.from({ length: 158 }, () => [
    rand() * 680,
    rand() * 360,
    rand() * 6.28,
    rand(),
  ])
  const sparks = Array.from({ length: 25 }, () => [
    rand() * 12 - 6,
    rand(),
    rand() * 7,
    rand() * 50 + 36,
  ])
  const glints = Array.from({ length: 240 }, () => [
    round(rand() * 280 - 140),
    round(rand() * 104 - 52),
    2 + round(rand() * 6),
  ])
  const edge = ctx.createRadialGradient(320, 192, 85, 320, 192, 374)
  edge.addColorStop(0, '#00031e00')
  edge.addColorStop(0.68, '#02052352')
  edge.addColorStop(1, '#01051dda')
  function glow(x, y, rx, ry, color) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(rx, ry)
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    gradient.addColorStop(0, color)
    gradient.addColorStop(1, color.slice(0, 7) + '00')
    ctx.fillStyle = gradient
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  function stamp(x, y, angle, side) {
    prints.save()
    prints.translate(round(x), round(y))
    const scale = travelScale(field, y)
    prints.scale(scale, depth * scale)
    prints.rotate(angle)
    prints.rotate(side * 0.11)
    if (dawn) {
      prints.globalAlpha = Math.min(1, scale + 0.19)
      prints.scale(0.9, 0.82)
      prints.fillStyle = '#786da980'
      prints.fillRect(-6, -5, 12, 10)
      prints.fillStyle = '#fff5eeac'
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4 + x
        prints.fillRect(8 * cos(a), 6 * sin(a), 1.6, 2.6)
      }
    }
    prints.fillStyle = '#b7e5ff'
    prints.fillRect(-5, -1, 4, 7)
    prints.fillRect(0, -2, 5, 9)
    prints.fillStyle = '#244273'
    prints.fillRect(-6, -3, 4, 7)
    prints.fillRect(-1, -4, 6, 9)
    prints.fillRect(5, -2, 1, 5)
    prints.fillStyle = '#4768a1'
    prints.fillRect(-6, 0, 3, 3)
    prints.fillRect(0, 0, 4, 4)
    prints.restore()
  }
  let planted = []
  const powder = []
  let [trailX, trailY] = field.spawn
  for (let i = 1; i <= (dawn ? 12 : 8); i++) {
    const side = (i % 2) * 2 - 1
    const step = travelScale(field, trailY)
    trailX -= 18 * step
    trailY += 7 * step
    const spread = (dawn ? 3.4 : 2) * side * step
    stamp(trailX + spread, trailY + spread * 0.5, -0.75, side)
    if (trailY > 360) break
  }
  function footprints(player, dt, t) {
    const { x, y, action, direction, phase, vx, vy } = player
    coat.clearRect(0, 0, 96, 112)
    const height = dawn ? 72 * travelScale(field, y) : 74 + (y - 260) * 0.15
    const frame = hero(48, 98, height, direction, action, phase, coat)
    if (!dt) return
    if (action !== 'idle') {
      for (const foot of frame.contacts) {
        if (planted.includes(foot)) continue
        const heel = frame.points[foot + 'Heel'],
          toe = frame.points[foot + 'Toe']
        const u = x + ((heel[0] + toe[0]) / 2 - frame.pivot[0]) * frame.scale
        const v = y + ((heel[1] + toe[1]) / 2 - frame.pivot[1]) * frame.scale
        stamp(u, v, atan2(vy, vx), foot === 'left' ? -1 : 1)
        if (dawn) powder.push({ u, v, t, size: frame.scale * (action === 'run' ? 1 : 0.58) })
      }
    }
    planted = frame.contacts
  }
  function drift(t) {
    while (powder.length && t - powder[0].t >= 0.38) powder.shift()
    ctx.save()
    for (const { u, v, t: time, size } of powder) {
      const age = (t - time) / 0.38
      ctx.globalAlpha = (1 - age) * 0.88
      glow(u, v - 4 * size * age, size * (4 + 13 * age), size * (2 + 5 * age), '#fbe6ffcc')
      for (let i = 0; i < 10; i++) {
        const x = u + (i - 4.5) * size * (0.95 + 3.2 * age)
        const y = v - size * sin(age * Math.PI) * (1 + ((i * 13) % 9))
        ctx.fillStyle = i % 3 ? '#f5eefe' : '#f8ccae'
        ctx.fillRect(round(x), round(y), (i % 2) + 1, 1)
      }
    }
    ctx.restore()
  }
  function traveler(x, y, warmth, lightX) {
    const scale = travelScale(field, y)
    const dx = x - lightX,
      dy = y - (dawn ? field.perspective.horizon : fireY)
    const strength = dawn
      ? 0.24 + 0.28 * scale
      : warmth * Math.max(0, 1 - hypot(dx, dy / depth) / 235)
    shade.globalCompositeOperation = 'copy'
    shade.drawImage(coat.canvas, 0, 0)
    shade.globalCompositeOperation = 'source-in'
    shade.fillStyle = '#061246'
    shade.fillRect(0, 0, 96, 112)
    ctx.save()
    ctx.translate(round(x), round(y))
    if (dawn) {
      const cast = 0.32 / (72 * (1 - 0.32 * scale))
      ctx.transform(1, 0, -dx * cast, -dy * cast, 0, 0)
    } else {
      const cast = Math.min(0.009, 1.15 / Math.max(1, Math.abs(dx)))
      ctx.transform(1, 0, -dx * cast, Math.min(-dy * cast, (y - 200) / 80), 0, 0)
    }
    ctx.globalAlpha = strength * 0.77
    ctx.drawImage(shade.canvas, -48, -98)
    ctx.restore()
    glow(x, y + 1, 19 * scale, 5 * scale, '#0b174bb8')
    const side = dawn ? Math.tanh(dx / 62) : dx > 0 ? 1 : -1
    const light = coat.createLinearGradient(
      48 - 16 * side * scale,
      dawn ? 98 - 65 * scale : 0,
      48 + 12 * side * scale,
      dawn ? 98 - 48 * scale : 0,
    )
    light.addColorStop(0, '#ffb537')
    light.addColorStop(0.55, '#ff6c2867')
    light.addColorStop(1, '#ff541400')
    coat.save()
    coat.globalCompositeOperation = 'source-atop'
    coat.globalAlpha = Math.min(1, strength * 1.65)
    coat.fillStyle = light
    coat.fillRect(0, 0, 96, 112)
    if (dawn) {
      coat.fillStyle = '#b7bffa'
      coat.globalAlpha = Math.max(0, 1 - scale) * 0.56
      coat.fillRect(0, 0, 96, 112)
    }
    coat.restore()
    ctx.drawImage(coat.canvas, round(x) - 48, round(y) - 98)
  }
  const flame = buffer(80, 86)
  const burn = createFlame(flame, rand)
  function camp(t, bloom, flicker) {
    ctx.save()
    ctx.translate(fireX, fireY)
    glow(0, 4, 71, 23, '#391c37fd')
    ctx.imageSmoothingEnabled = true
    ctx.drawImage(art['snow-hearth'], -54, -29, 108, 52)
    ctx.imageSmoothingEnabled = false
    for (let i = 0; i < 14; i++) {
      const a = (t * 0.36 + i / 14) % 1
      glow(
        7 + a * 39 + 8 * sin(a * 8 - t * 2),
        -38 - a * 100,
        16 + 25 * a,
        15 + 23 * a,
        '#f5c2a419',
      )
    }
    ctx.drawImage(flame.canvas, -40, -87)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = bloom * flicker * 0.65
    glow(0, -29, 85, 81, '#ff630781')
    glow(0, -21, 47, 45, '#ff6e0e6e')
    for (const [u, p, q, h] of sparks) {
      const age = (t * 0.77 + p) % 1
      const x = round(u + age * 18 + sin(t * 3 + q) * age * 12)
      const y = round(-28 - h * age)
      ctx.fillStyle = age < 0.55 ? '#ffbf3e' : '#ff751d'
      ctx.globalAlpha = 1 - age * age
      ctx.fillRect(x, y, age < 0.5 ? 2 : 1, 2)
      ctx.globalAlpha *= bloom
      glow(x, y, 5, 6, '#ff691d5b')
    }
    ctx.restore()
  }
  return (t, dt, fx, input) => {
    const { x, y } = input.player
    footprints(input.player, dt, t)
    ctx.save()
    ctx.imageSmoothingEnabled = false
    const pan = (320 - x) / 270
    const back = round(-10 + pan * (dawn ? 3 : 9))
    const ground = dawn ? round(pan * 9) : 0
    ctx.drawImage(land.canvas, ground - 10, 0)
    ctx.drawImage(skyline.canvas, back, 0)
    for (let i = 0; i < 9; i++) {
      const x = ((i * 111 + t * 5) % 900) - 130
      glow(x, 167 + 13 * sin(i * 8 + t * 0.38), 164, 13 + i * 2, dawn ? '#ffdee84f' : '#9bccfb43')
    }
    if (dawn) {
      for (let i = 0; i < 18; i++) {
        const a = (i / 18 + t * 0.16) % 1
        glow(102 + back + a * 65, 104 - 100 * a, 11 + a * 25, 11 + 12 * a, '#ffede435')
      }
      glow(234 + back, 128, 100, 92, '#ffba6469')
      ctx.fillStyle = '#ffefbc'
      for (let i = 0; i < 30; i++) {
        ctx.globalAlpha = 0.5 + 0.46 * sin(i + t * 2)
        ctx.fillRect(532 + back + ((i * 53) % 65), 209 + ((i * 37) % 19), 2 + (i % 8), 1)
      }
      ctx.globalAlpha = 1
    } else {
      const tx = round(451 + pan * 3)
      glow(tx + 72, 209, 102, 19, '#000827c9')
      glow(tx + 38, 212, 90, 25, '#ffac4fae')
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(art['snow-tent'], tx, 129, 137, 94)
      ctx.imageSmoothingEnabled = false
      glow(tx + 30, 165, 23, 26, '#ff920d54')
    }
    const flicker = 0.95 + 0.045 * sin(t * 9) + 0.035 * sin(t * 14.5) + 0.018 * cos(t * 25)
    if (!dawn) {
      burn(t)
      ctx.globalAlpha = fx.contrast
      glow(fireX, fireY, 211 * flicker, 81 * flicker, '#ff764cda')
      glow(fireX, fireY, 126, 47, '#ffd072fd')
      ctx.fillStyle = '#ffead8'
      for (const [u, v, w] of glints) {
        ctx.globalAlpha = fx.contrast * Math.max(0, 1 - hypot(u / 142, v / 52)) * 0.65
        ctx.fillRect(fireX + u, fireY + v, w, 1)
      }
      ctx.globalAlpha = fx.contrast * 0.35
      for (let j = 1; j < 48; j += 2) {
        ctx.drawImage(
          flame.canvas,
          0,
          85 - j,
          80,
          1,
          fireX - 40 + round(6 * sin(j * 9 + t * 2)),
          fireY + 16 + j,
          80,
          1,
        )
      }
    }
    ctx.translate(ground, 0)
    ctx.globalAlpha = fx.tracks * 0.87
    ctx.drawImage(prints.canvas, 0, 0)
    ctx.globalAlpha = 1
    if (dawn) {
      traveler(x, y, 0, 234 + back - ground)
      drift(t)
    } else {
      if (y < fireY) traveler(x, y, fx.contrast * flicker, fireX)
      camp(t, fx.bloom, flicker)
      if (y >= fireY) traveler(x, y, fx.contrast * flicker, fireX)
    }
    ctx.translate(-ground, 0)
    ctx.imageSmoothingEnabled = true
    if (dawn) {
      ctx.drawImage(art['pass-pine'], round(-48 + 30 * pan), -34 + round(2 * sin(t)), 225, 132)
      ctx.save()
      ctx.translate(680 + round(35 * pan), 285)
      ctx.scale(-1, 1)
      ctx.drawImage(art['pass-pine'], 0, 0, 227, 120)
      ctx.restore()
    } else ctx.drawImage(art['snow-pines'], round(-35 + pan * 31), -11, 710, 391)
    ctx.imageSmoothingEnabled = false
    for (const [u, v, p, s] of flakes) {
      const size = s > 0.88 ? 2 : 1
      ctx.globalAlpha = 0.33 + 0.46 * s
      ctx.fillStyle = '#c9e6ff'
      ctx.fillRect(
        round((u + t * 9 + 12 * sin(t + p) + 680) % 680) - 20,
        round((v + t * (12 + s * 22)) % 360),
        size,
        size,
      )
    }
    ctx.globalAlpha = dawn ? 0.48 : fx.vignette
    ctx.fillStyle = edge
    ctx.fillRect(0, 0, 640, 360)
    ctx.restore()
  }
}
