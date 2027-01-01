function createCourtyard({ ctx, art, actor, field, size, clips }) {
  const { sin, cos, round, max, PI } = Math
  const screen = ctx.canvas
  screen.width = 480
  screen.height = 270
  ctx.imageSmoothingEnabled = false
  const forge = !!art['forge-hearth']
  const [fx, fy] = field.hearth ?? []
  const prefix = forge ? 'forge-' : 'lantern-'
  const [px, py] = actor.pivot
  const lighting = createLighting({
    ctx,
    actor,
    field,
    size,
    atlas: art.atlas,
    forest: art[prefix + 'land'],
    backdrop: createCourtyardBackdrop,
    trees: field.trees.map(({ slot }) => art[prefix + slot]),
  })
  let camera
  function sprite(img, width, height) {
    const c = document.createElement('canvas')
    c.width = width
    c.height = height
    const g = c.getContext('2d')
    g.imageSmoothingQuality = 'high'
    if (img) g.drawImage(img, 0, 0, width, height)
    return g
  }
  const prop = forge ? sprite(art['forge-hearth'], 54, 36) : sprite(art['lantern-lamp'], 13, 14)
  const overhead = forge
    ? sprite(art['forge-chains'], 314, 140)
    : sprite(art['lantern-vines'], 366, 183)
  overhead.globalCompositeOperation = 'source-atop'
  overhead.fillStyle = '#01091d55'
  overhead.fillRect(0, 0, overhead.canvas.width, overhead.canvas.height)
  let seed = 477
  const flame = forge ? sprite(null, 80, 86) : null
  const burn = forge
    ? createFlame(flame, () => (seed = (seed * 16807) % 2147483647) / 2147483647)
    : null
  function hearth(glow, t, strength) {
    ctx.save()
    ctx.translate(fx, fy)
    glow(ctx, 0, 1, 37, '#130f18', 0.95, 9)
    for (const foot of [-17, 0, 17]) glow(ctx, foot, foot ? 0 : 3, 7, '#050914', 0.92, 3)
    ctx.drawImage(prop.canvas, -27, -32)
    ctx.translate(0, -22)
    for (let i = 0; i < 8; i++) {
      const age = (t * 0.41 + i / 8) % 1
      glow(
        ctx,
        age * 29 + 6 * sin(8 * age - 1.6 * t),
        -26 - age * 84,
        9 + 16 * age,
        '#cec3c3',
        0.1 * sin(PI * age),
        11 + 15 * age,
      )
    }
    burn(t)
    ctx.drawImage(flame.canvas, -20, -46, 40, 44)
    ctx.globalCompositeOperation = 'lighter'
    glow(ctx, 0, -15, 51, '#ff630d', 0.29 * strength, 46)
    glow(ctx, 0, -17, 24, '#ff8b16', 0.33 * strength, 25)
    for (let i = 0; i < 20; i++) {
      const age = (t * (0.55 + 0.21 * sin(i)) + i * 0.618) % 1
      const u = round(cos(i * 3.1) * 12 + age * age * 25 + sin(i + 5 * age) * 5)
      const v = round(-18 - age * (53 + 22 * cos(i)))
      ctx.globalAlpha = sin(PI * age)
      glow(ctx, u, v, 5, '#ff580b', strength * 0.56)
      ctx.fillStyle = age < 0.52 ? '#ffcd57' : '#ef6413'
      ctx.fillRect(u, v, 1, 1 + (i % 2))
    }
    ctx.restore()
  }
  function illumination(player, frame, x, y, scale, t, bloom) {
    const hand = frame.points.rightHand
    const swing =
      player.action === 'idle' ? sin(t * 1.6) * 0.045 : sin(player.phase * 2 * PI - 1.2) * 0.21
    const u = forge ? fx : round(x + (hand[0] - px) * scale)
    const v = forge ? fy - 38 : round(y + (hand[1] - py) * scale + 6)
    const flicker = forge
      ? 0.94 + 0.066 * sin(t * 9) + 0.028 * cos(t * 16)
      : 0.92 + 0.04 * cos(t * 4) + 0.04 * sin(t * 7)
    const strength = forge ? bloom * flicker : flicker
    const near = forge ? max(0, 1 - Math.hypot(x - u, (y - fy) * 1.6) / 143) : 1
    return {
      shadow: forge
        ? [1.1 * Math.tanh((u - x) / 68), 0.4 * Math.tanh((fy - y) / 43), Math.min(1, near * 1.9)]
        : [0.54 * Math.tanh((field.light[0] - x) / 95), -0.21, 1],
      bloom,
      bark(buffer, baseX, baseY, glow) {
        buffer.save()
        buffer.globalCompositeOperation = 'source-atop'
        glow(
          buffer,
          u - baseX,
          v - baseY,
          forge ? 142 : 91,
          '#ff9341',
          strength * (forge ? 0.44 : 0.37),
          forge ? 95 : 69,
        )
        buffer.restore()
      },
      behind: forge ? y >= fy : ['w', 'nw', 'n', 'sw'].includes(player.direction),
      ground(glow) {
        ctx.save()
        ctx.globalCompositeOperation = 'screen'
        const base = forge ? fy : y
        glow(ctx, u, base, forge ? 120 : 82, '#f87825', strength * 0.46, forge ? 42 : 27)
        glow(ctx, u, base, forge ? 64 : 48, '#ffb83b', strength * 0.56, forge ? 20 : 14)
        glow(ctx, u, v, forge ? 100 : 64, '#ff8633', strength * 0.29, forge ? 74 : 55)
        for (let i = 0; i < 17; i++) {
          const d = (i * 17) % 39
          ctx.globalAlpha = strength * (1 - d / 41) * (0.18 + 0.09 * cos(t * 4 + i))
          ctx.fillStyle = '#ffae45'
          ctx.fillRect(u + round(sin(i * 7) * (8 + d * 0.2)) - 4, base + 5 + d, 4 + (i % 8), 1)
        }
        ctx.restore()
      },
      illuminate(light, glow) {
        const power = strength * near
        if (!power) return
        light.save()
        light.globalCompositeOperation = 'source-atop'
        const dx = (u - x) / scale
        const hot = forge ? px + 15 * Math.tanh(dx / 14) : px + dx
        glow(
          light,
          hot,
          py + (v - y) / scale,
          forge ? 39 : 26,
          '#ff9b3b',
          power * 0.93,
          forge ? 61 : 31,
        )
        light.restore()
      },
      draw(glow) {
        if (forge) return hearth(glow, t, strength)
        ctx.save()
        ctx.translate(u, v - 6)
        ctx.rotate(swing)
        ctx.drawImage(prop.canvas, -6, 0)
        ctx.globalCompositeOperation = 'lighter'
        glow(ctx, 0, 7, 24, '#ff8c17', 0.31 * strength)
        glow(ctx, 0, 7, 7, '#ffbd42', 0.32 * strength)
        ctx.restore()
      },
    }
  }
  const vignette = sprite(null, screen.width, screen.height)
  const shade = vignette.createRadialGradient(240, 139, 44, 240, 139, 268)
  shade.addColorStop(0, '#02091b00')
  shade.addColorStop(0.4, '#02091b34')
  shade.addColorStop(0.79, '#01061698')
  shade.addColorStop(1, '#000513e8')
  const falloff = vignette.createRadialGradient(0, 0, 20, 0, 0, 108)
  falloff.addColorStop(0, '#000e')
  falloff.addColorStop(1, '#0000')
  function shadeEdges(x, y, strength) {
    vignette.globalCompositeOperation = 'copy'
    vignette.fillStyle = shade
    vignette.fillRect(0, 0, screen.width, screen.height)
    vignette.save()
    vignette.globalCompositeOperation = 'destination-out'
    vignette.translate(x, y)
    vignette.fillStyle = falloff
    vignette.fillRect(-108, -108, 216, 216)
    vignette.restore()
    ctx.globalAlpha = strength
    ctx.drawImage(vignette.canvas, 0, 0)
  }
  return (t, dt, levels, input) => {
    const { player } = input
    camera = framing(size, [screen.width, screen.height], player, dt, camera)
    const cx = round(camera[0])
    const travel = size[1] - screen.height
    const cy = round(max(0, ((camera[1] - 33) * travel) / (travel - 33)))
    const x = round(player.x),
      y = round(player.y)
    const frames = clips.get(player.action + '-' + player.direction)
    const frame = frames[Math.floor(player.phase * frames.length)]
    const scale = depthScale(size, y)
    const source = illumination(player, frame, x, y, scale, t, levels.bloom)
    ctx.save()
    ctx.translate(-cx, -cy)
    lighting.draw(frame, x, y, scale, t, dt, cx, cy, player, source)
    ctx.restore()
    if (forge) {
      ctx.drawImage(overhead.canvas, round(452 - 1.33 * cx), round(-72 - 0.62 * cy))
    } else {
      ctx.drawImage(overhead.canvas, round(-6 - 0.23 * cx), round(-10 - 0.68 * cy))
      shadeEdges(x - cx, y - cy - 30, levels.vignette)
    }
  }
}

function createCourtyardBackdrop(layer, surface, field, glow) {
  const { sin, cos, round } = Math
  const { width, height } = layer.canvas
  const forge = !!field.hearth
  const pixels = layer.getImageData(0, 0, width, height).data
  const horizon = forge ? 189 : 171
  const skyline = surface(width, horizon + 16)
  skyline.drawImage(layer.canvas, 0, 0)
  const edge = skyline.createLinearGradient(0, horizon, 0, horizon + 16)
  edge.addColorStop(0, 'black')
  edge.addColorStop(1, 'transparent')
  skyline.globalCompositeOperation = 'destination-in'
  skyline.fillStyle = edge
  skyline.fillRect(0, 0, width, horizon + 16)
  const motes = []
  const glints = []
  for (let i = 0; i < 82; i++) {
    motes.push([(i * 197) % width, (i * 73) % 229, i * 3.89])
  }
  for (let y = forge ? 136 : 128; y < (forge ? 238 : 171); y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const lit = forge
        ? pixels[i] > 137 && pixels[i] > pixels[i + 2] * 1.6
        : pixels[i + 2] > 110 && pixels[i + 1] > pixels[i] + 47
      if (lit && (x * 37 + y * 53 + x * y) % 67 < 3) glints.push([x, y, (x * 17 + y * 61) % 83])
    }
  }
  const shade = layer.createLinearGradient(0, 159, 0, height)
  shade.addColorStop(0, '#04143700')
  shade.addColorStop(0.65, '#040d2450')
  shade.addColorStop(1, '#000619b0')
  layer.fillStyle = shade
  layer.fillRect(0, 0, width, height)
  return (ctx, cx, cy, t, source) => {
    const offset = round((cx - (width - ctx.canvas.width) / 2) * 0.18)
    ctx.drawImage(layer.canvas, 0, 0)
    ctx.save()
    ctx.translate(offset, 0)
    ctx.drawImage(skyline.canvas, 0, 0)
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = forge ? '#ff8723' : '#84d8fa'
    for (const [x, y, phase] of glints) {
      const wave = cos(t * 2.7 + phase) * sin(t * 1.8 + x * 0.12 + y)
      if (wave < 0.25) continue
      ctx.globalAlpha = wave * 0.32
      ctx.fillRect(
        x - (y >= horizon ? offset : 0) + round(2 * sin(t * 2 + phase)),
        y,
        round(6 * wave),
        1,
      )
    }
    ctx.globalAlpha = 1
    if (forge) {
      const hot = source.bloom * (0.89 + 0.08 * sin(t * 6) + 0.03 * cos(t * 16))
      glow(ctx, 543, 143, 65, '#ff570b', 0.52 * hot, 51)
      glow(ctx, 544, 171, 24, '#ff8112', 0.66 * hot, 31)
      glow(ctx, 529, 179, 185, '#ff5313', 0.35 * hot, 17)
      glow(ctx, 541 - offset, 200, 39, '#f97919', 0.34 * hot, 54)
      for (let i = 0; i < 12; i++) {
        const f = (i / 12 + t * (1.45 + 0.2 * sin(i))) % 1
        ctx.fillStyle = '#ffb530'
        ctx.globalAlpha = 0.75 * sin(f * Math.PI)
        ctx.fillRect(543 + round(2 * cos(i * 5)), 149 + round(f * f * 29), 1, 3)
      }
    } else {
      glow(ctx, 483, 153, 69, '#5cb2de', 0.21, 28)
      glow(ctx, 485 - offset, 203, 98, '#65a3da', 0.13, 35)
    }
    ctx.translate(-offset, 0)
    ctx.fillStyle = forge ? '#ffab53' : '#94ddff'
    for (const [x, y, a] of motes) {
      const phase = ((y + t * (forge ? 21 : 8)) % 229) / 229
      const u = round(x + 13 * sin(t + a) + 0.14 * (cx - 144))
      const v = round(276 - 220 * phase + 0.16 * cy + 6 * cos(t + a))
      ctx.globalAlpha = sin(phase * Math.PI) * (0.55 + 0.45 * sin(t * 2 + a)) ** 2
      glow(ctx, u, v, 6, forge ? '#ff570b' : '#89c4ff', 0.36)
      ctx.fillRect(u, v, 1, 1)
    }
    ctx.restore()
  }
}
