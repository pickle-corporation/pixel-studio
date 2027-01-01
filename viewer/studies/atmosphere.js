// The browser and the two native renderers consume the same light positions,
// mist tile and wind speeds. Cache every static texture outside the frame loop.
function createAtmosphere(ctx, mist, { layers, profile }, buffer, glow, ground) {
  const { sin, cos, round, max, min, hypot } = Math
  const color = (n) => '#' + n.toString(16).padStart(6, '0')
  const tiles = new Map()
  for (const l of layers) {
    if (l.brush !== 'mist' || tiles.has(l.color)) continue
    const tile = buffer(mist.width, mist.height)
    tile.drawImage(mist, 0, 0)
    tile.globalCompositeOperation = 'source-in'
    tile.fillStyle = color(l.color)
    tile.fillRect(0, 0, mist.width, mist.height)
    tiles.set(l.color, tile.canvas)
  }
  const bloom = buffer(640, 360)
  if (layers.some((l) => l.brush === 'lamp' || l.brush === 'crystal' || l.brush === 'glow')) {
    const pixels = ground.getImageData(0, 0, 640, 360)
    const { data } = pixels
    for (let p = 0; p < data.length; p += 4) {
      const r = data[p],
        g = data[p + 1],
        b = data[p + 2]
      const bright =
        profile === 'crystal'
          ? min(r, b) - g * 0.48 - 87
          : profile === 'sunlit'
            ? min(r, g) - 174
            : r - b - 35
      data[p + 3] = min(data[p + 3], bright * 3)
    }
    const lights = buffer(640, 360)
    lights.putImageData(pixels, 0, 0)
    for (const [blur, gain] of [
      [3, 0.85],
      [13, 0.75],
      [29, 0.4],
    ]) {
      bloom.filter = 'blur(' + blur + 'px)'
      bloom.globalAlpha = gain
      bloom.drawImage(lights.canvas, 0, 0)
    }
  }
  const offset = (pan) => -8 + round(7 * pan)
  function behind(t, pan, strength) {
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    ctx.globalAlpha = strength * (profile === 'crystal' ? 0.78 + 0.13 * sin(t * 2.4) : 0.55)
    ctx.drawImage(bloom.canvas, offset(pan), 0, 656, 360)
    ctx.globalAlpha = 1
    for (const l of layers) {
      const { brush, x, y, w, h, alpha, speed } = l
      const c = color(l.color),
        a = strength * alpha
      const u = offset(pan) + 1.025 * x
      if (brush === 'mist') {
        const shift = (((speed * t + y * 3) % w) + w) % w
        ctx.save()
        ctx.imageSmoothingEnabled = true
        ctx.globalAlpha = a
        for (let i = shift - w; i < 640; i += w)
          ctx.drawImage(tiles.get(l.color), i, y + sin(t * 0.72 + y) * 4 - h / 2, w + 0.25, h)
        ctx.restore()
      } else if (brush === 'rays') {
        const grad = ctx.createLinearGradient(0, y - h * 0.5, 0, y + h * 0.5)
        grad.addColorStop(0, c + '00')
        grad.addColorStop(0.4, c)
        grad.addColorStop(1, c + '00')
        ctx.save()
        ctx.fillStyle = grad
        for (let i = 0; i < 7; i++) {
          const top = x + w * (0.25 * sin(i * 8) - 0.25),
            bottom = top + w * 0.42 + sin(t + i) * 9
          const width = 3 + (i % 3) * 7
          ctx.globalAlpha = a * (0.46 + 0.18 * sin(i + t))
          ctx.beginPath()
          ctx.moveTo(top, y - h / 2)
          ctx.lineTo(top + width, y - h / 2)
          ctx.lineTo(bottom + 2 * width, y + h / 2)
          ctx.lineTo(bottom, y + h / 2)
          ctx.fill()
        }
        ctx.restore()
      } else if (brush === 'lamp') {
        const f = a * (0.92 + 0.05 * sin(11 * t + x) + 0.03 * cos(19 * t))
        glow(u, y, w * 0.55, h * 0.55, c, f * 0.76)
        glow(u, y, w * 0.23, h * 0.23, '#ffb23a', f)
        glow(u, y, 7, 8, '#fff5b2', f)
        glow(u, y, w * 0.33, 1.3, '#ffcc6d', f * 0.55)
        glow(u, y + 25, w * 0.42, h * 0.09, c, f * 0.4)
      } else if (brush === 'crystal') {
        glow(u, y, w * 0.5, h * 0.5, c, a * (0.76 + 0.24 * sin(t * 2.4 + x * 0.018)))
        const k = a * max(0, sin(x + t * 2.1)) ** 9
        glow(u, y, 14, 1.5, '#fff2fd', k)
        glow(u, y, 1.5, 12, '#fff2fd', k)
      } else glow(x, y, w * 0.5, h * 0.5, c, a)
    }
    ctx.restore()
  }
  function actor(g, x, y, pan, strength) {
    g.save()
    g.globalCompositeOperation = 'source-atop'
    for (const l of layers) {
      if (l.brush !== 'lamp' && l.brush !== 'crystal') continue
      const dx = offset(pan) + l.x * 1.025 - x,
        dy = l.y - y
      const heat = 1 - hypot(dx, dy + 32) / l.w
      if (heat <= 0) continue
      const u = 192 + dx,
        v = 236 + dy,
        light = g.createRadialGradient(u, v, 1, u, v, l.w * 0.75)
      light.addColorStop(0, '#fff7dd')
      light.addColorStop(0.38, color(l.color))
      light.addColorStop(1, color(l.color) + '00')
      g.fillStyle = light
      g.globalAlpha = strength * heat * 0.32
      g.fillRect(0, 0, 384, 301)
    }
    g.restore()
  }
  return { behind, actor }
}
