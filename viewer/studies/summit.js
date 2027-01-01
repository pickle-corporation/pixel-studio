function createSummit({ ctx, art, hero }) {
  const { min, max, sin, cos, round } = Math
  function buffer(w, h) {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const layer = canvas.getContext('2d')
    layer.imageSmoothingQuality = 'high'
    return layer
  }
  const ridge = buffer(680, 380),
    air = buffer(680, 380),
    crag = buffer(940, 529)
  ridge.drawImage(art['summit-land'], 0, 0, 680, 380)
  crag.drawImage(art['summit-crag'], 0, 0, 940, 529)
  const pixels = ridge.getImageData(0, 0, 680, 380)
  const glints = []
  for (let y = 0; y < 380; y++)
    for (let x = 0; x < 680; x++) {
      const i = (y * 680 + x) * 4
      const p = pixels.data
      const slope = Math.abs(x - 365)
      const depth = max(0, 1 - (y + slope * 0.42 - 72) / 392)
      const sky = max(0, min(1, (p[i + 2] - p[i + 1] + 10) / 45))
      const distance = min(1, depth * 0.94 + sky * 0.25)
      if (
        y > 162 &&
        slope < 144 &&
        p[i + 2] > 180 &&
        p[i + 1] > 164 &&
        p[i] < 165 &&
        (x + 13 * y) % 51 === 0
      )
        glints.push([x, y])
      p[i] = 108 + distance * 87
      p[i + 1] = 170 + distance * 57
      p[i + 2] = 239 + distance * 14
      p[i + 3] = round(205 * distance ** 1.65)
    }
  air.putImageData(pixels, 0, 0)
  function mist(u, v, w, h) {
    ctx.save()
    ctx.translate(u, v)
    ctx.scale(w, h)
    const cloud = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    cloud.addColorStop(0, '#e1faff96')
    cloud.addColorStop(1, '#d7efff00')
    ctx.fillStyle = cloud
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  const shadow = buffer(112, 120)
  shadow.imageSmoothingEnabled = false
  return (t, dt, fx, { player }) => {
    const { direction, action, phase } = player
    const cx = round(max(0, player.x - 143) * 0.79)
    const cy = round((player.y - 278) * 0.31)
    const pan = 1 - cx / 134
    ctx.save()
    ctx.translate(round(-20 + 12 * pan), -6 - round(cy * 0.18))
    ctx.drawImage(ridge.canvas, 0, 0)
    ctx.globalAlpha = fx.haze
    ctx.drawImage(air.canvas, 0, 0)
    for (let i = 0; i < 17; i++) {
      const x = ((i * 93 + t * 5) % 900) - 100
      const y = 108 + ((i * 67) % 156) + sin(i + t * 0.29) * 4
      mist(x, y, 86 + (i % 4) * 22, 9 + (i % 5) * 2)
      mist(x + 22, y - 6, 29, 9)
    }
    ctx.fillStyle = '#fffdba'
    for (const [x, y] of glints) {
      ctx.globalAlpha = Math.max(0, sin(t * 2.7 + x * 0.07 + y)) ** 5
      ctx.fillRect(x, y, 2 + (y % 5), 1)
    }
    for (let j = 0; j < 5; j++) {
      const x = round(785 - ((t * 15 + j * 19) % 830)),
        y = round(115 + sin(t * 0.7 + j) * 5 + j * 4)
      ctx.fillStyle = '#153157'
      ctx.globalAlpha = 0.78
      for (let k = -4; k <= 4; k++)
        ctx.fillRect(x + k, y - round(Math.abs(k) * (0.3 + 0.48 * cos(t * 5 + j))), 1, 1)
    }
    ctx.restore()
    const x = round(player.x) - cx
    const y = round(player.y) - cy
    const height = round(74 + (player.y - 275) * 0.21)
    ctx.drawImage(crag.canvas, -cx, -64 - cy)
    shadow.globalCompositeOperation = 'copy'
    hero(56, 100, height, direction, action, phase, shadow)
    shadow.globalCompositeOperation = 'source-in'
    shadow.fillStyle = '#171334'
    shadow.fillRect(0, 0, 112, 120)
    ctx.save()
    ctx.translate(x, y)
    ctx.transform(1, 0, 0.55, -0.07, 0, 0)
    ctx.globalAlpha = 0.56
    ctx.drawImage(shadow.canvas, -56, -100)
    ctx.restore()
    ctx.fillStyle = '#17132996'
    ctx.beginPath()
    ctx.ellipse(x, y + 1, 15, 3, 0, 0, Math.PI * 2)
    ctx.fill()
    hero(x, y, height, direction, action, phase)
    for (let i = 0; i < 56; i++) {
      const a = (i * 0.417 + t * 0.114) % 1
      ctx.globalAlpha = sin(a * Math.PI) * 0.82
      ctx.fillStyle = i % 3 ? '#ffee8c' : '#fffad7'
      ctx.fillRect(
        round((i * 97 + a * 150 + pan * 50 + 640) % 640),
        round(347 - 115 * a + sin(i + t) * 10),
        (i % 3) + 1,
        2,
      )
    }
  }
}
