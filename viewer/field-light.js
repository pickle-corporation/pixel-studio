function createLighting({ ctx, size, field, actor, atlas, forest, trees, backdrop }) {
  const [w, h] = actor.size,
    [px, py] = actor.pivot
  const { round: R, sin, cos, exp } = Math
  const [W, H] = size
  const [lx, ly, radius] = field.light
  const surface = (w, h) => {
    let c = document.createElement('canvas')
    c.width = w
    c.height = h
    return c.getContext('2d')
  }

  const light = surface(w, h),
    shade = surface(w, h)
  const layer = surface(W, H)
  layer.drawImage(forest, 0, 0, W, H)
  const wood = field.trees.map(({ x, y, width, height, pivot, radius, parallax = 0 }, i) => {
    const art = surface(width, height)
    art.imageSmoothingQuality = 'high'
    art.drawImage(trees[i], 0, 0, width, height)
    if (backdrop) {
      art.globalCompositeOperation = 'source-atop'
      art.fillStyle = parallax ? '#040a22a1' : '#0913323b'
      art.fillRect(0, 0, width, height)
    }
    const left = R(width * pivot[0]),
      base = R(height * pivot[1])
    const buffer = surface(width + 2 * Math.ceil(height * 0.2), height)
    const center = left + Math.ceil(height * 0.2)
    return {
      y,
      ground() {
        const side = Math.sign(x - lx)
        glow(
          ctx,
          x + side * radius[0] * 0.85,
          y + 5,
          radius[0] * 2.95,
          '#010915',
          0.7,
          radius[1] * 1.8,
        )
        glow(ctx, x, y + 4, radius[0] * 2.2, '#02101b', 0.68, radius[1] * 1.7)
        glow(ctx, x, y, radius[0] * 1.68, '#020b15', 0.9, radius[1] * 1.15)
      },
      draw(cameraX, playerX, playerY, scale, source) {
        const shift = parallax * Math.max(-height, Math.min(height, x - cameraX))
        const inFront = playerY < y
        const localX = playerX - x,
          localY = playerY - y - 36 * scale
        const canvas = buffer.canvas
        buffer.clearRect(0, 0, canvas.width, canvas.height)
        buffer.save()
        buffer.translate(center, base)
        buffer.save()
        if (backdrop) buffer.translate(R(shift), 0)
        else buffer.transform(1, 0, -shift / base, 1, 0, 0)
        buffer.drawImage(art.canvas, -left, -base)
        buffer.restore()
        source?.bark(buffer, x, y, glow)
        if (inFront) {
          buffer.translate(localX, localY)
          buffer.scale(36 * scale, 54 * scale)
          buffer.globalCompositeOperation = 'destination-out'
          const mask = buffer.createRadialGradient(0, 0, 0.7, 0, 0, 1)
          mask.addColorStop(0, 'rgba(0,0,0,.78)')
          mask.addColorStop(0.25, 'rgba(0,0,0,.658)')
          mask.addColorStop(0.75, 'rgba(0,0,0,.122)')
          mask.addColorStop(1, 'transparent')
          buffer.fillStyle = mask
          buffer.fillRect(-1, -1, 2, 2)
        }
        buffer.restore()
        ctx.drawImage(canvas, x - center, y - base)
      },
    }
  })
  const plants = createPlants(layer, surface, field.plants)
  const distance = backdrop
    ? backdrop(layer, surface, field, glow)
    : createDistance(layer, surface, field.stream)
  function clear(ctx, w, h) {
    ctx.clearRect(0, 0, w, h)
    ctx.imageSmoothingEnabled = false
  }
  function glow(ctx, x, y, r, color, alpha = 1, ry = r) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, ry / r)
    ctx.globalAlpha *= alpha
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
    g.addColorStop(0, color)
    g.addColorStop(0.42, color + '72')
    g.addColorStop(1, color + '00')
    ctx.fillStyle = g
    ctx.fillRect(-r, -r, r * 2, r * 2)
    ctx.restore()
  }
  let seed = 51492
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const bugs = Array.from({ length: 42 }, (_, i) => [
    random() * W,
    (0.25 + random() * 0.54) * H,
    random() * 6.28,
    1 + (i % 4),
  ])
  const vapor = Array.from({ length: 49 }, () => [
    random() * W,
    (0.35 + random() * 0.15) * H,
    45 + random() * 105,
    6 + random() * 16,
    random() * 6.28,
  ])
  const beam = surface(144, 256)
  for (const [center, width, opacity] of [
    [69, 64, 0.11],
    [58, 18, 0.105],
    [84, 6, 0.09],
    [103, 13, 0.075],
  ]) {
    const shaft = beam.createLinearGradient(center - width, 0, center + width, 0)
    shaft.addColorStop(0, 'transparent')
    shaft.addColorStop(0.5, '#baffef')
    shaft.addColorStop(1, 'transparent')
    beam.globalAlpha = opacity
    beam.fillStyle = shaft
    beam.fillRect(0, 0, 144, 256)
  }
  const taper = beam.createLinearGradient(0, 0, 0, 256)
  taper.addColorStop(0, 'transparent')
  taper.addColorStop(0.38, 'black')
  taper.addColorStop(0.8, '#000b')
  taper.addColorStop(1, 'transparent')
  beam.globalCompositeOperation = 'destination-in'
  beam.globalAlpha = 1
  beam.fillStyle = taper
  beam.fillRect(0, 0, 144, 256)
  function atmosphere(x, t, cx, cy) {
    x.save()
    x.globalCompositeOperation = 'screen'
    for (const [a, b, r, s, p] of vapor)
      glow(
        x,
        R(a + sin(t * 0.374 + p) * 43 + (cx - W / 5) * 0.17),
        R(b + cos(t * 0.748 + p) * 5 + cy * 0.18),
        r,
        '#7ebfec',
        0.048 + 0.025 * cos(t * 0.374 + p),
        s,
      )
    if (backdrop) {
      x.restore()
      return
    }
    glow(x, lx, ly, radius, '#bbef90', 0.09 + 0.035 * sin(t * 1.122), 84)

    x.translate(lx, ly + 14)
    x.transform(1, 0, 0.57 - cx * 0.0012 + 0.018 * sin(t * 0.72), 1, 0, 0)
    x.globalAlpha = 0.68 + 0.13 * cos(t * 0.91)
    x.drawImage(beam.canvas, -72, -256)
    x.restore()
  }
  function fireflies(c, t) {
    c.save()
    c.globalCompositeOperation = 'lighter'
    for (const [x, y, a, s] of bugs) {
      const u = R(x + sin(a + t * 0.374 * s) * 10 + cos(t * 0.374 + a) * 14),
        v = R(y + cos(t * 0.748 + a * 2) * 6 + sin(t * 0.374 * s + a) * 7)
      const intensity = (0.5 + 0.5 * cos(a * 3 + t * 0.374 * (s + 2))) ** 3
      if (intensity < 0.025) continue
      c.globalAlpha = intensity
      glow(c, u, v, 6 + s, '#b3ff68', 0.36)
      c.fillStyle = s === 1 ? '#70edbf' : '#f6ff99'
      c.fillRect(u, v, s === 4 ? 2 : 1, 1)
    }
    c.restore()
  }
  function actorLight(f, x, y) {
    const c = light
    clear(c, w, h)
    c.drawImage(atlas, f.x, f.y, w, h, 0, 0, w, h)
    const value = exp(-(((x - lx) / radius) ** 2 + ((y - ly) / radius) ** 2))
    c.save()
    c.globalCompositeOperation = 'source-atop'
    c.fillStyle = 'rgba(12,27,51,' + (0.34 - 0.28 * value) + ')'
    c.fillRect(0, 0, w, h)
    const g = c.createLinearGradient(0, 8, 0, 81)
    g.addColorStop(0, 'rgba(250,248,172,' + (0.09 + 0.2 * value) + ')')
    g.addColorStop(0.34, 'rgba(173,219,182,.025)')
    g.addColorStop(0.72, 'rgba(13,31,56,.04)')
    g.addColorStop(1, 'rgba(5,14,31,.25)')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    c.restore()
  }

  let previous = [],
    dust = []
  function footsteps(frame, x, y, scale, t, player) {
    if (player.action !== 'idle')
      for (const foot of frame.contacts) {
        if (previous.includes(foot)) continue
        const [u, v] = frame.points[foot]
        for (let j = 0; j < (player.action === 'run' ? 7 : 3); j++)
          dust.push({
            x: x + (u - px) * scale,
            y: y + (v - py) * scale,
            start: t,
            dx: (random() - 0.5) * 17 - player.vx * 0.052,
            dy: 2 + random() * 6,
          })
      }
    previous = frame.contacts
    dust = dust.filter((p) => t - p.start < 0.43)
    ctx.save()
    for (const p of dust) {
      const age = (t - p.start) / 0.43
      ctx.globalAlpha = 0.54 * (1 - age)
      ctx.fillStyle = age < 0.45 ? '#ecc78a' : '#aea376'
      ctx.fillRect(R(p.x + age * p.dx), R(p.y - p.dy * Math.sin(age * 2.2)), 1, 1)
    }
    ctx.restore()
  }
  return {
    reset() {
      plants.reset()
      dust = []
      previous = []
    },
    draw(frame, x, y, scale, t, dt, cx, cy, player, source) {
      const cameraX = cx + ctx.canvas.width / 2
      distance(ctx, cx, cy, t, source)
      plants.update(player, dt, t)
      atmosphere(ctx, t, cx, cy)
      source?.ground(glow)
      for (const tree of wood) tree.ground()
      for (const tree of wood) if (y >= tree.y) tree.draw(cameraX, x, y, scale, source)
      plants.draw(ctx, y, false)
      if (source?.behind) source.draw(glow)
      actorLight(frame, x, y)
      source?.illuminate(light, glow)
      shade.clearRect(0, 0, w, h)
      shade.globalCompositeOperation = 'source-over'
      shade.drawImage(light.canvas, 0, 0)
      shade.globalCompositeOperation = 'source-in'
      shade.fillStyle = '#020b16'
      shade.fillRect(0, 0, w, h)
      ctx.save()
      ctx.translate(x, y)
      const sunX = -(0.29 + 0.48 * Math.tanh((x - lx) / radius))
      const [shadowX, shadowY, weight] = source?.shadow ?? [sunX, -0.16, 0]
      ctx.transform(
        scale,
        0,
        scale * (sunX + (shadowX - sunX) * weight),
        scale * (-0.16 + (shadowY + 0.16) * weight),
        0,
        0,
      )
      ctx.globalAlpha = 0.45
      ctx.drawImage(shade.canvas, -px, -py)
      ctx.restore()
      glow(ctx, x, y, 24, '#030d1a', frame.contacts.length ? 0.63 : 0.36, 6)
      for (const foot of frame.contacts) {
        for (const end of ['Toe', 'Heel']) {
          const [u, v] = frame.points[foot + end]
          const lock = frame.points[foot][0] === u && frame.points[foot][1] === v
          glow(
            ctx,
            x + (u - px) * scale,
            y + (v - py) * scale,
            7,
            '#020913',
            lock ? 0.88 : 0.51,
            2.4,
          )
        }
      }
      if (field.footsteps) footsteps(frame, x, y, scale, t, player)
      ctx.drawImage(light.canvas, R(x - px * scale), R(y - py * scale), R(w * scale), R(h * scale))
      if (source && !source.behind) source.draw(glow)
      plants.draw(ctx, y, true)
      for (const tree of wood) if (y < tree.y) tree.draw(cameraX, x, y, scale, source)
      if (field.fireflies) fireflies(ctx, t)
    },
  }
}
