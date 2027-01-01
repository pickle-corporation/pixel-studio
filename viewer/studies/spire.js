function createSpire({ ctx, art, hero, field }) {
  const { round, sin, cos, min, max } = Math
  const clamp = (v) => min(1, max(0, v))
  function surface(w = 640, h = 360) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d')
    g.imageSmoothingQuality = 'high'
    return g
  }
  const valley = surface(),
    mist = surface(),
    lens = surface(),
    sharp = surface(),
    ledge = surface(920, 613)
  valley.drawImage(art['spire-range'], 0, 0, 640, 360)
  ledge.drawImage(art['spire-ledge'], 0, 0, 920, 613)
  const image = valley.getImageData(0, 0, 640, 360)
  for (let y = 0; y < 360; y++)
    for (let x = 0; x < 640; x++) {
      const i = 4 * (y * 640 + x)
      const [r, g, b] = [image.data[i], image.data[i + 1], image.data[i + 2]]
      const sky = clamp((r - b + 12) / 45) * clamp((158 - y) / 15)
      const stone = clamp((x - 338 + max(0, y - 201) * 0.58) / 46) * clamp((538 - x) / 40)
      const peak = clamp((b - r + 6) / 36)
      const air = clamp((267 - y) / 155)
      const pass = clamp(1 - Math.abs(x - 144) / 205)
      const amount =
        clamp(0.1 + air * 0.45 + pass * 0.31 + peak * 0.12 - stone * 0.28) * (1 - sky * 0.95)
      image.data[i] = 149 + pass * 36
      image.data[i + 1] = 201 + pass * 17
      image.data[i + 2] = 247
      image.data[i + 3] = round(amount * 220)
    }
  mist.putImageData(image, 0, 0)
  const glints = [
    [411, 149],
    [413, 133],
    [453, 105],
    [470, 120],
    [468, 132],
    [452, 131],
    [427, 92],
    [485, 148],
    [500, 139],
    [536, 159],
    [592, 155],
    [366, 286],
    [279, 281],
    [304, 247],
    [193, 252],
    [284, 315],
    [380, 296],
    [393, 302],
  ]
  const subject = surface(184, 218)
  subject.imageSmoothingEnabled = false
  let lastHaze, lastFocus
  function focus(haze, blur) {
    if (haze === lastHaze && blur === lastFocus) return
    lastHaze = haze
    lastFocus = blur
    sharp.drawImage(valley.canvas, 0, 0)
    sharp.globalAlpha = haze
    sharp.drawImage(mist.canvas, 0, 0)
    sharp.globalAlpha = 1
    const r = blur * 4.5
    lens.globalCompositeOperation = 'copy'
    lens.drawImage(sharp.canvas, 0, 0)
    lens.globalCompositeOperation = 'source-over'
    if (!r) return
    let n = 1
    for (let y = -4; y <= 4; y++)
      for (let x = -4; x <= 4; x++) {
        if (x * x + y * y > 18 || (!x && !y)) continue
        lens.globalAlpha = 1 / ++n
        lens.drawImage(sharp.canvas, round((x * r) / 4), round((y * r) / 4))
      }
    lens.globalAlpha = 1
  }
  return (t, dt, fx, { player }) => {
    const { direction, action, phase } = player
    const cx = round(player.x * 0.73 - 81)
    const cy = round((player.y - 279) * 0.41)
    const look = 1 - (player.x - 45) / 275
    focus(fx.haze, fx.focus)
    ctx.save()
    ctx.translate(round(-9 + look * 8), -5 - round(cy * 0.2))
    ctx.scale(1.03, 1.03)
    ctx.drawImage(lens.canvas, 0, 0)
    ctx.globalCompositeOperation = 'screen'
    for (let j = 0; j < 7; j++) {
      const u = ((j * 127 + t * 6) % 920) - 140,
        v = 181 + j * 13 + sin(t + j) * 8
      ctx.save()
      ctx.translate(u, v)
      ctx.scale(125, 17)
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
      g.addColorStop(0, '#dbedff40')
      g.addColorStop(1, '#dbedff00')
      ctx.fillStyle = g
      ctx.fillRect(-1, -1, 2, 2)
      ctx.restore()
    }
    for (let j = 0; j < 25; j++) {
      ctx.fillStyle = '#ffc49f'
      ctx.globalAlpha = (0.28 + 0.23 * sin(t * 2 + j)) * (1 - fx.focus * 0.7)
      ctx.fillRect(277 + ((j * 29) % 58), 344 + ((j * 43) % 16), 3 + (j % 7), 2)
    }
    for (const [x, y] of glints) {
      const f = 0.5 + 0.5 * cos(t * 1.3 + x)
      ctx.fillStyle = '#ffbb61'
      ctx.globalAlpha = fx.focus * (0.25 + 0.4 * f)
      ctx.beginPath()
      ctx.arc(x, y, fx.focus * (2.6 + 1.85 * f), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
    const x = round(player.x) - cx
    const y = round(player.y) - cy
    const height = round(134 + (player.y - 276) * 0.42)
    ctx.drawImage(ledge.canvas, -210 - cx, 78 - cy)
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(-cx, -cy)
    for (const [u, , bottom] of field.bounds) ctx.lineTo(u - cx, bottom - cy + 6)
    ctx.lineTo(640 - cx, -cy)
    ctx.clip()
    ctx.fillStyle = '#180f29b0'
    ctx.beginPath()
    ctx.ellipse(x, y + 1, 31, 5, 0, 0, Math.PI * 2)
    ctx.fill()
    subject.clearRect(0, 0, 184, 218)
    hero(92, 181, height, direction, action, phase, subject)
    subject.save()
    subject.globalCompositeOperation = 'source-in'
    subject.fillStyle = '#160e26'
    subject.fillRect(0, 0, 184, 218)
    ctx.save()
    ctx.translate(x, y)
    ctx.transform(1, 0, -0.39, -0.07, 0, 0)
    ctx.globalAlpha = 0.49
    ctx.drawImage(subject.canvas, -92, -181)
    ctx.restore()
    ctx.restore()
    const rim = subject.createLinearGradient(0, 18, 0, 186)
    rim.addColorStop(0, '#fff180')
    rim.addColorStop(1, '#ff7b3921')
    subject.fillStyle = rim
    subject.fillRect(0, 0, 184, 218)
    subject.restore()
    ctx.drawImage(subject.canvas, x - 94, y - 182)
    hero(x, y, height, direction, action, phase)
    for (let i = 0; i < 32; i++) {
      const age = (i * 0.67 + t * 0.14) % 1
      const u = round((i * 69 + age * 95 + 4 * sin(t + i)) % 640)
      ctx.globalAlpha = Math.sin(age * Math.PI) * 0.83
      ctx.fillStyle = i % 2 ? '#ffe185' : '#ffa491'
      ctx.fillRect(u, round(323 - i * 2.7 - age * 97 + 4 * cos(i + t)), i % 3 ? 2 : 3, 2)
    }
    ctx.globalAlpha = 1
  }
}
