function createSanctum({ ctx, art, hero }) {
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
  const ruins = surface(672, 378)
  ruins.drawImage(art['sanctum-ruins'], 0, 0, 672, 378)
  function extendTerrace() {
    const stone = surface(384, 185)
    stone.drawImage(art['sanctum-ruins'], 0, -367, 1020, 574)
    const floor = stone.getImageData(0, 0, 384, 185)
    const data = floor.data
    const texture = data.slice()
    const rim = (x) => round(47 - (x - 130) * 0.06)
    const course = 11
    const depth = 5 * course
    for (let x = 81; x < 379; x++) {
      const start = rim(x)
      for (let row = floor.height - 1; row >= start; row--) {
        const j = row - start
        const dst = (row * floor.width + x) * 4
        if (j >= depth) {
          const src = dst - depth * floor.width * 4
          data.copyWithin(dst, src, src + 4)
        } else {
          const tile = Math.floor(j / course)
          const block = Math.floor((x + 19 * tile) / 39)
          const seam = (x + 19 * tile) % 39
          const variation = sin(tile * 91 + block * 3)
          const sx = max(103, 341 - Math.abs(341 - x - round(21 * variation)))
          const sy = rim(sx) + (j % course) - 5
          const src = (sy * floor.width + sx) * 4
          const weight = clamp(j / 4) * clamp((depth - j) / 5)
          const tint = 0.94 + 0.06 * variation - (j % course === 0 || !seam ? 0.2 : 0)
          for (let k = 0; k < 3; k++) {
            const color = texture[(start * floor.width + x) * 4 + k]
            data[dst + k] = color * (1 - weight) + texture[src + k] * tint * weight
          }
        }
        data[dst + 3] = 255 * clamp((x - 81) / 45)
      }
    }
    stone.putImageData(floor, 0, 0)
    ruins.drawImage(stone.canvas, 0, (367 * 378) / 574, (384 * 672) / 1020, (185 * 378) / 574)
  }
  extendTerrace()
  const ferns = surface(770, 400)
  ferns.drawImage(art['sanctum-ferns'], 0, 0, 770, 400)
  const front = createOccluder(ferns.canvas)
  const gleam = surface(672, 378)
  const gate = surface(672, 378)
  const mask = ruins.getImageData(0, 0, 672, 378)
  for (let i = 0; i < mask.data.length; i += 4) {
    const luma = mask.data[i + 1]
    mask.data[i + 3] = 255 * (0.51 + 0.49 * clamp((luma - 10) / 95))
  }
  gate.putImageData(mask, 0, 0)
  const shafts = [
    [-128, 16, 0.22],
    [-104, 4, 0.28],
    [-74, 32, 0.46],
    [-49, 9, 0.55],
    [-31, 5, 0.25],
    [0, 32, 0.8],
    [18, 10, 0.63],
    [29, 4, 0.53],
    [61, 18, 0.4],
    [102, 7, 0.54],
    [118, 22, 0.29],
  ]
  function light(g, x, y, w, h, tint) {
    g.save()
    g.translate(x, y)
    g.scale(w, h)
    const gradient = g.createRadialGradient(0, 0, 0, 0, 0, 1)
    gradient.addColorStop(0, tint)
    gradient.addColorStop(0.38, tint.slice(0, 7) + '50')
    gradient.addColorStop(1, tint.slice(0, 7) + '00')
    g.fillStyle = gradient
    g.fillRect(-1, -1, 2, 2)
    g.restore()
  }
  function scatter(t, origin, slope, amount) {
    const g = gleam
    g.clearRect(0, 0, 672, 378)
    g.save()
    g.globalCompositeOperation = 'lighter'
    light(g, origin, 22, 157, 129, '#fff8bee8')
    const dust = g.createLinearGradient(0, 18, 0, 324)
    dust.addColorStop(0, '#ffec9e74')
    dust.addColorStop(0.34, '#fff0add6')
    dust.addColorStop(0.76, '#ffe68ace')
    dust.addColorStop(1, '#ffc45000')
    g.fillStyle = dust
    for (const [offset, width, power] of shafts) {
      const x = origin + offset + 3 * sin(t * 0.6 + offset)
      const end = x + slope * 345 + offset * 0.49
      for (let i = 0; i < 9; i++) {
        const w = width * (0.17 + 0.13 * i)
        g.globalAlpha = power * (0.9 + 0.1 * cos(t * 0.85 + offset)) * (0.177 - i * 0.014)
        g.beginPath()
        g.moveTo(x - w, 0)
        g.lineTo(x + w, 0)
        g.lineTo(end + w * 1.52, 345)
        g.lineTo(end - w * 1.52, 345)
        g.fill()
      }
    }
    g.restore()
    g.save()
    g.globalCompositeOperation = 'destination-in'
    g.drawImage(gate.canvas, 0, 0)
    g.restore()
    ctx.globalCompositeOperation = 'screen'
    ctx.globalAlpha = amount
    ctx.drawImage(g.canvas, 0, 0)
    for (let i = 0; i < 240; i++) {
      const age = (i * 0.618 + t * 0.077) % 1
      const x = (i * 173 + 44 * age + 9 * cos(t * 0.84 + i)) % 672
      const y = (i * 37 - 92 * age + 8 * sin(i + t) + 390) % 327
      const offset = (x - origin - y * slope) / (1 + y * 0.00142)
      const transmission = shafts.reduce(
        (lum, [pos, width, power]) =>
          lum + power * clamp(1 - Math.abs(offset - pos) / (width * 1.8)),
        0,
      )
      ctx.globalAlpha = clamp(amount * transmission * 3.1 * sin(age * PI))
      ctx.fillStyle = '#ffefa5'
      ctx.fillRect(round(x), round(y), i % 4 ? 1 : 2, i % 4 ? 1 : 2)
      if (i % 3 === 0) light(ctx, x, y, 5, 5, '#ffce4244')
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }
  const pool = [
    [275, 375, 448],
    [292, 321, 436],
    [306, 257, 479],
    [316, 245, 565],
    [330, 170, 545],
    [353, 157, 552],
    [378, 194, 548],
  ]
  const ripples = []
  for (let i = 1; i < pool.length; i++) {
    const [top, left, right] = pool[i - 1]
    const [bottom, x2, x3] = pool[i]
    for (let y = top; y < bottom; y++) {
      const k = (y - top) / (bottom - top)
      const start = round(left * (1 - k) + x2 * k)
      const end = round(right * (1 - k) + x3 * k)
      ripples.push({ y, start, width: end - start })
    }
  }
  function river(t, source, power) {
    for (const { y, start, width } of ripples) {
      const u = round(2.1 * sin(t * 3 + y * 0.77) + 1.4 * cos(t * 4 + y * 1.73))
      const v = round(sin(t * 4 + y * 0.16))
      ctx.drawImage(ruins.canvas, start + u, y + v, width, 1, start, y, width, 1)
      const drift = sin(t * 3.1 + y * 33)
      const x = source + 24 * sin(y * 13) + drift * 4
      if (x <= start || x >= start + width) continue
      ctx.globalAlpha = power * (0.35 + 0.32 * drift)
      ctx.fillStyle = '#ffefa8'
      ctx.fillRect(round(x), y, round(10 + 5 * cos(y * 131)), 1)
    }
    for (let i = 0; i < 60; i++) {
      const { y, start, width } = ripples[(i * 71) % ripples.length]
      const x = start + width * ((i * 0.618) % 1)
      ctx.globalAlpha = (0.5 + 0.5 * cos(t * 3 + i * 37)) ** 3
      ctx.fillStyle = '#d5fff3'
      ctx.fillRect(round(x + 4 * cos(i + t)), y, 2 + (i % 8), 1)
    }
    ctx.globalAlpha = 1
  }
  const silhouette = surface(100, 110)
  silhouette.imageSmoothingEnabled = false
  function traveler({ direction, action, phase }, x, y, height, angle, exposure) {
    silhouette.globalCompositeOperation = 'copy'
    hero(50, 93, height, direction, action, phase, silhouette)
    silhouette.globalCompositeOperation = 'source-in'
    silhouette.fillStyle = '#061524'
    silhouette.fillRect(0, 0, 100, 110)
    ctx.save()
    ctx.translate(x, y)
    ctx.transform(1, 0, 0.64 - angle * 0.15, -0.068, 0, 0)
    ctx.globalAlpha = 0.3 + exposure * 0.33
    ctx.drawImage(silhouette.canvas, -50, -93)
    ctx.restore()
    light(ctx, x - 2, y + 1, 23, 5, '#102123ef')
    silhouette.fillStyle = '#ffe28e'
    silhouette.fillRect(0, 0, 100, 110)
    ctx.globalAlpha = 0.25 + exposure * 0.69
    ctx.drawImage(silhouette.canvas, x - 49, y - 94)
    ctx.globalAlpha = 1
    hero(x, y, height, direction, action, phase)
  }
  return (t, dt, fx, { player }) => {
    const angle = -0.47 + (player.x - 298) / 294 + 0.21 * sin(t * 0.4)
    const origin = 438 + angle * 10
    const slope = -0.51 + 0.49 * angle
    const cx = round(max(0, player.x - 127) * 0.22)
    const cy = round(22 + (player.y - 300) * 0.19)
    ctx.save()
    ctx.translate(-cx, -cy)
    ctx.scale(768 / 672, 432 / 378)
    ctx.drawImage(ruins.canvas, 0, 0)
    river(t, origin + slope * 275, fx.rays)
    ctx.globalAlpha = 0.38
    for (let i = 0; i < 6; i++)
      light(ctx, 320 + 155 * sin(t * 0.17 + i), 189 + i * 13, 142, 17 + 12 * cos(i), '#adf7d884')
    ctx.globalAlpha = 1
    scatter(t, origin, slope, fx.rays)
    ctx.restore()
    const x = round((player.x * 768) / 1020) - cx
    const y = round(((player.y + 120) * 432) / 574) - cy
    const height = round(70 + (player.y - 306) * 0.18)
    const exposure = fx.rays * clamp((player.x - 168) / 152)
    traveler(player, x, y, height, angle, exposure)
    const u = round(-37 - 1.65 * cx)
    const v = -round(cy * 1.25)
    ctx.drawImage(front(x - u, y - v, height), u, v)
  }
}
