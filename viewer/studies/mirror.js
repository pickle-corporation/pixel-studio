function createMirror({ ctx, art, field }) {
  const { round, min, max, sin, cos, abs } = Math
  function surface(id, w, h) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d')
    g.imageSmoothingQuality = 'high'
    if (id) g.drawImage(art['mirror-' + id], 0, 0, w, h)
    return g
  }
  const forest = surface('forest', 666, 376)
  const leaves = surface('ferns', 752, 423)
  const env = surface('forest', 80, 45).getImageData(0, 0, 80, 45).data
  const knight = createKnight(surface, env)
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
  let previousFeet = {}
  const ripples = []
  function wake(player, x, y, { contacts, center, line }, t, scale) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const [foot, [u, v]] of Object.entries(contacts)) {
      if (previousFeet[foot] || player.action === 'idle') continue
      ripples.push({
        x: player.x + u - center,
        y: player.y + v - line,
        start: t,
        scale,
        force: player.action === 'run' ? 1 : 0.56,
      })
    }
    previousFeet = contacts
    while (ripples.length && t - ripples[0].start > 0.9) ripples.shift()
    ctx.strokeStyle = '#acfdf5'
    ctx.fillStyle = '#8ed8eb'
    for (const step of ripples) {
      const u = round(step.x + x - player.x)
      const v = round(step.y + y - player.y)
      const age = (t - step.start) / 0.9
      ctx.globalAlpha = 0.79 * (1 - age)
      ctx.beginPath()
      ctx.ellipse(u, v, step.scale * (2 + age * 27), step.scale * (1 + age * 5), 0, 0, Math.PI * 2)
      ctx.stroke()
      const flight = age * 3
      if (flight >= 1) continue
      for (let j = 0; j < 11; j++) {
        const a = step.x + j * 2.4
        const reach = 17 * flight * step.force * step.scale
        const lift = flight * (1 - flight) * (19 + j * 2) * step.force * step.scale
        ctx.fillRect(u + round(cos(a) * reach), v + round(sin(a) * reach * 0.22 - lift), 1, 2)
      }
    }
    for (const [u, v] of Object.values(contacts)) {
      ctx.globalAlpha = 0.48 + 0.17 * sin(t * 3)
      ctx.beginPath()
      ctx.ellipse(
        x + u - center,
        y + v - line,
        (6 + cos(t * 3)) * scale,
        1.7 * scale,
        0,
        0,
        Math.PI,
      )
      ctx.stroke()
    }
    ctx.restore()
  }
  return (t, dt, fx, { player }) => {
    const pan = (320 - player.x) / 211
    const tilt = (297 - player.y) / 49
    const x0 = round(-13 + pan * 11),
      y0 = round(-8 + tilt * 7)
    ctx.drawImage(forest.canvas, x0, y0)
    for (let y = 268; y < 360; y++) {
      const ripple = round(1.3 * sin(t * 2 + y * 3) + cos(y * 0.71 + t * 1.7))
      ctx.drawImage(forest.canvas, 142, y - y0, 373, 1, 142 + x0 + ripple, y, 373, 1)
    }
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    for (let i = 0; i < 17; i++) {
      const x = 120 + ((i * 113) % 441) + 27 * sin(t * 0.34 + i)
      const y = 202 + sin(i * 3.88 + t * 0.25) * 29 + y0
      glow(x, y, 105, 19, '#9be9d2', 0.13 + 0.05 * sin(i + t * 0.42))
    }
    glow(507 + x0, 46 + y0, 142, 145, '#ffec92', 0.26 + 0.04 * sin(t))
    for (let i = 0; i < 42; i++) {
      const age = (i * 0.421 + t * 1.72) % 1
      const u = round(x0 + 427 + sin(i * 4.12) * 11 - age * 37)
      const v = round(y0 + 205 + age * 35)
      ctx.globalAlpha = 0.7 * sin(age * Math.PI)
      ctx.fillStyle = '#edfff1'
      ctx.fillRect(u, v, 1 + (i % 3), 1)
    }
    ctx.restore()
    const scale = travelScale(field, player.y)
    const pose = knight(player, t, dt, fx.reflection, scale)
    const { image, center, line, reflectionLine, split } = pose
    const x = round(player.x + 24 * pan)
    const y = round(player.y + tilt * 9)
    glow(x, y, 35 * scale, 4.5 * scale, '#02132c', 0.94)
    for (let i = split - reflectionLine; i < min(image.height - reflectionLine, 360 - y); i++) {
      const offset = round(
        (0.7 + abs(i) * 0.035) * (sin(t * 3 + i * 1.41) + cos(t * 2.7 + 0.45 * i)),
      )
      ctx.globalAlpha = 0.62 * max(0, 1 - abs(i) / (100 * scale))
      ctx.drawImage(
        image,
        0,
        reflectionLine + i,
        image.width,
        1,
        x - center + offset,
        y + i,
        image.width,
        1,
      )
    }
    ctx.globalAlpha = 1
    ctx.drawImage(image, 0, 0, image.width, split, x - center, y - line, image.width, split)
    wake(player, x, y, pose, t, scale)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    if (pose.glint) {
      const [u, v] = pose.glint
      const strength = max(0, cos(t * 2 + pan * 3)) ** 8 * fx.reflection
      glow(x - center + u, y - line + v, 15, 12, '#fff7b2', 0.64 * strength)
      glow(x - center + u, y - line + v, 21, 1.4, '#fffcb2', 0.83 * strength)
    }
    for (let i = 0; i < 4; i++) {
      const age = (t * 0.36 + i / 4) % 1
      ctx.strokeStyle = '#92f9e3'
      ctx.globalAlpha = 0.31 * sin(Math.PI * age) * (1 - pose.drive)
      ctx.beginPath()
      ctx.ellipse(x, y, scale * (9 + age * 38), scale * (1 + age * 6), 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    for (let i = 0; i < 54; i++) {
      const x = round(137 + ((i * 137.1) % 365) + sin(t + i) * 4)
      const y = round(272 + ((i * 13) % 86))
      ctx.globalAlpha = 0.54 * max(0, sin(i * 3.5 + t * 2.5)) ** 6
      ctx.fillStyle = '#ffef94'
      ctx.fillRect(x, y, 2 + (i % 8), 1)
    }
    ctx.restore()
    ctx.drawImage(leaves.canvas, round(-56 + 49 * pan), round(-31 + tilt * 25 + sin(t * 0.72) * 2))
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 89; i++) {
      const rate = 1 + (i % 4)
      const x = round(((i * 97 + rate * t * 4) % 690) - 25 + sin(i + t) * 7 + pan * rate * 7)
      const y = round(190 + sin(i * 12.23) * 137 + sin(i + t * 0.61) * 13)
      const pulse = max(0, cos(i + t * (0.74 + 0.12 * rate))) ** 2
      if (rate === 4) glow(x, y, 7, 7, '#e1f54f', pulse * 0.4)
      ctx.globalAlpha = pulse * 0.8
      ctx.fillStyle = '#ffd97c'
      ctx.fillRect(x, y, rate > 2 ? 2 : 1, rate === 4 ? 2 : 1)
    }
  }
}
