function createPlants(layer, surface, plants) {
  function extract([x, y, width, height, base]) {
    const patch = layer.getImageData(x, y, width, height)
    const pixels = patch.data
    const violet = new Uint8Array(width * height)
    const tips = []
    const heights = new Array(width).fill(height)
    for (let i = 0; i < violet.length; i++) {
      const r = pixels[4 * i],
        g = pixels[4 * i + 1],
        b = pixels[4 * i + 2]
      if (b - r < 8 || b - g < 9 || b + 2 * r < 3 * g - 10 || b < 30) continue
      const u = i % width,
        v = Math.floor(i / width)
      for (let j = Math.max(0, v - 1); j <= Math.min(height - 1, v + 1); j++)
        violet.fill(1, j * width + Math.max(0, u - 1), j * width + Math.min(width, u + 2))
      if (b - g > 15 && b - r > 12) heights[u] = Math.min(heights[u], v)
    }
    const distance = Math.ceil(height * 0.105)
    for (let u = 0; u < width; u++) {
      const v = heights[u]
      if (
        v >= height * 0.7 ||
        v !== Math.min(...heights.slice(Math.max(0, u - distance), u + distance + 1))
      )
        continue
      if (tips.length && u - tips.at(-1).u <= distance) continue
      const cut = surface(width, height)
      tips.push({ u, v, cut, art: cut.createImageData(width, height) })
    }
    if (!tips.length) return []

    for (let row = 0; row < height; row++) {
      const start = row * width
      const line = violet.subarray(start, start + width)
      if (!line.includes(1)) continue
      const a = Math.max(0, line.indexOf(1) - 2)
      const b = Math.min(width - 1, line.lastIndexOf(1) + 2)
      for (let u = a + 1; u < b; u++) {
        const i = start + u
        if (!violet[i]) continue
        let tip = tips[0],
          best = Infinity
        for (const candidate of tips) {
          const center =
            candidate.u + ((width / 2 - candidate.u) * (row - candidate.v)) / (2 * height)
          const d = Math.abs(u - center) + Math.max(0, candidate.v - row)
          if (d < best) {
            tip = candidate
            best = d
          }
        }
        tip.art.data.set(pixels.subarray(i * 4, i * 4 + 4), i * 4)
        const blend = (u - a) / (b - a)
        const leftIndex = start + Math.max(0, a - ((u - a) % 7))
        const rightIndex = start + Math.min(width - 1, b + ((b - u) % 7))
        for (let k = 0; k < 3; k++) {
          const left = pixels[4 * leftIndex + k]
          const right = pixels[4 * rightIndex + k]
          pixels[i * 4 + k] = left + (right - left) * blend
        }
      }
    }
    layer.putImageData(patch, x, y)
    return tips.map(({ cut, art, u, v }) => {
      cut.putImageData(art, 0, 0)
      const root = Math.round(u * 0.78 + width * 0.11)
      return {
        canvas: cut.canvas,
        x: x + root,
        y: base,
        root,
        offset: y - base,
        tipX: u - root,
        tipY: y + v - base,
        frequency: 16 + (7 * v) / height,
        angle: 0,
        speed: 0,
        bend: 0,
      }
    })
  }
  const stems = plants.flatMap(extract)

  function release(s) {
    const sin = Math.sin(s.angle),
      cos = Math.cos(s.angle)
    return {
      x: s.x + s.tipX * cos - s.tipY * sin,
      y: s.y + s.tipX * sin + s.tipY * cos,
      drift: s.bend * 18,
      age: 0,
    }
  }

  function pollen(ctx, p) {
    const t = p.age
    ctx.save()
    for (let i = 0; i < (Math.abs(p.drift) > 10 ? 2 : 1); i++) {
      const x = Math.round(p.x + p.drift * t + Math.sin(7 * t + i * 3) * 3)
      const y = Math.round(p.y - (24 - i * 9) * t)
      const glow = Math.sin(t * Math.PI)
      ctx.globalAlpha = glow * 0.23
      ctx.fillStyle = '#ffcb54'
      ctx.fillRect(x - 1, y - 1, 3, 3)
      ctx.globalAlpha = glow
      ctx.fillStyle = '#ffefab'
      ctx.fillRect(x, y, 1, 1)
    }
    ctx.restore()
  }
  return {
    reset() {
      for (const s of stems) {
        s.angle = s.speed = 0
        s.pollen = null
        s.bend = 0
      }
    },
    update(player, dt, t) {
      const steps = Math.ceil(dt * 120)
      for (const s of stems) {
        const dx = s.x - player.x,
          dy = s.y - player.y
        const contact = Math.max(0, 1 - (dx / 19) ** 2 - (dy / 12) ** 2)
        if (s.pollen) {
          s.pollen.age += dt
          if (s.pollen.age >= 1) s.pollen = null
        }
        if (contact > 0.65 && Math.abs(s.angle) > Math.abs(s.bend)) s.bend = s.angle
        if (contact < 0.38 && s.bend) {
          if (Math.abs(s.bend) > 0.16) s.pollen = release(s)
          s.bend = 0
        }
        const wind = 0.046 * Math.sin(t * 2.6 - s.x * 0.065) + 0.024 * Math.sin(t * 4.1 + s.x)
        const push =
          player.vx * 0.0055 +
          Math.tanh(dx / 5) * (0.29 + Math.abs(player.vy) * 0.003 - Math.abs(player.vx) * 0.0015)
        const target = wind + push * contact
        for (let i = 0; i < steps; i++) {
          s.speed += (((target - s.angle) * s.frequency ** 2 - 12 * s.speed) * dt) / steps
          s.angle += (s.speed * dt) / steps
        }
      }
    },
    draw(ctx, playerY, foreground) {
      for (const s of stems) {
        const inFront = playerY < s.y
        if (inFront !== foreground) continue
        ctx.save()
        ctx.translate(s.x, s.y)
        ctx.rotate(s.angle)
        ctx.drawImage(s.canvas, -s.root, s.offset)
        ctx.restore()
        if (s.pollen) pollen(ctx, s.pollen)
      }
    },
  }
}
