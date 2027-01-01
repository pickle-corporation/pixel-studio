function createDistance(layer, surface, stream) {
  const { width: W, height: H } = layer.canvas
  const { round, sin, cos } = Math
  const bank = stream ? stream[1] : round(H * 0.39)
  const height = Math.min(H, bank + round(H * 0.07))
  const treeline = surface(W, height)
  const haze = surface(W, height)
  const near = layer.getImageData(0, 0, W, height)
  const far = layer.getImageData(0, 0, W, height)
  const glints = []
  const sky = stream ? stream[0] : bank * 0.76
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4
      const g = near.data[i + 1],
        b = near.data[i + 2]
      const opening = Math.min(1, (b - 43) / 25, (b - g - 15) / 7, (sky - y) / 10)
      near.data[i + 3] = 255 * (1 - Math.max(0, opening))
      const fog = Math.max(0, 1 - b / 110)
      far.data[i] += fog * 29
      far.data[i + 1] += fog * 56
      far.data[i + 2] += fog * 70
      if (stream && y >= sky && y < bank && b > 119 && b - g > 15 && (x + 3 * y) % 7 === 0)
        glints.push([x, y, x * 1.7 + y * 4.3])
    }
  }
  treeline.putImageData(near, 0, 0)
  haze.putImageData(far, 0, 0)
  const ridge = surface(W, height)
  const fade = ridge.createLinearGradient(0, bank, 0, height)
  fade.addColorStop(0, 'black')
  fade.addColorStop(1, 'transparent')
  return (ctx, cx, cy, time) => {
    const dx = round(cx * 0.28)
    const dy = round(cy * 0.32)
    ridge.globalCompositeOperation = 'copy'
    ridge.drawImage(haze.canvas, round(cx * 0.55) - dx, round(cy * 0.49) - dy)
    ridge.globalCompositeOperation = 'source-over'
    ridge.drawImage(treeline.canvas, 0, 0)
    ridge.globalCompositeOperation = 'destination-in'
    ridge.fillStyle = fade
    ridge.fillRect(0, 0, W, height)
    ctx.drawImage(layer.canvas, 0, 0)
    ctx.drawImage(ridge.canvas, dx, dy)
    if (!glints.length) return
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = '#b7eaff'
    for (const [x, y, phase] of glints) {
      const wave = cos(time * 2.4 + phase) * sin(time * 1.8 + y)
      if (wave < 0.35) continue
      ctx.globalAlpha = (wave - 0.35) * 0.85
      ctx.fillRect(x + dx + round(2 * sin(time * 2 + phase)), y + dy, round(6 * wave), 1)
    }
    ctx.restore()
  }
}
