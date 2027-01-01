function createComposition({ ctx, art, hero, field, components, subject, atmosphere }) {
  const { round, sin, cos, PI, hypot, max, min, atan2 } = Math
  const zones = Object.fromEntries(components.map((c) => [c.kind, c]))
  const { water: lake, fire, sunset: sun, plants: brush } = zones
  const clamp = (x) => min(1, max(0, x))
  const inside = (x, y, z) => hypot((2 * (x - z.x)) / z.w, (2 * (y - z.y)) / z.h) < 1
  let seed = 49
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function buffer(w, h) {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const g = canvas.getContext('2d')
    g.imageSmoothingQuality = 'high'
    return g
  }
  const ground = buffer(640, 360)
  ground.drawImage(art.land, 0, 0, 640, 360)
  const lighting = atmosphere && createAtmosphere(ctx, art.mist, atmosphere, buffer, glow, ground)
  const sky = buffer(640, 360)
  const far = buffer(640, 360)
  far.filter = 'blur(3px)'
  far.drawImage(ground.canvas, -4, -3, 648, 366)
  const fade = sky.createLinearGradient(0, 130, 0, 245)
  fade.addColorStop(0, 'black')
  fade.addColorStop(1, 'transparent')
  const edge = ctx.createRadialGradient(320, 180, 90, 320, 180, 370)
  edge.addColorStop(0, '#00002000')
  edge.addColorStop(1, '#040c23e5')
  const env = buffer(80, 45)
  env.drawImage(art.land, 0, 0, 80, 45)
  const knight =
    subject === 'knight' &&
    createKnight((_, w, h) => buffer(w, h), env.getImageData(0, 0, 80, 45).data)
  const actor = buffer(384, 301),
    mask = buffer(384, 301)
  actor.imageSmoothingEnabled = false
  const flame = buffer(80, 86)
  const burn = zones.fire && createFlame(flame, rand)
  const prints = buffer(640, 360)
  const ripples = []
  let lastFeet = {},
    bend = 0,
    velocity = 0
  function glow(x, y, w, h, color, amount) {
    if (!(amount > 0)) return
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(w, h)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, color)
    g.addColorStop(1, color + '00')
    ctx.fillStyle = g
    ctx.globalAlpha *= clamp(amount)
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  function landscape(t, pan, fx) {
    const offset = -8 + round(pan * 7)
    ctx.drawImage(ground.canvas, offset, 0, 656, 360)
    if (fx.focus) {
      sky.globalCompositeOperation = 'copy'
      sky.globalAlpha = fx.focus
      sky.drawImage(far.canvas, 0, 0)
      sky.globalAlpha = 1
      sky.globalCompositeOperation = 'destination-in'
      sky.fillStyle = fade
      sky.fillRect(0, 0, 640, 360)
      ctx.drawImage(sky.canvas, offset, 0, 656, 360)
    }
    if (fx.wear) {
      const { x, y, w, h } = zones.wear
      ctx.save()
      ctx.beginPath()
      ctx.rect(x - w / 2, y - h / 2, w, h)
      ctx.clip()
      ctx.globalAlpha = fx.wear
      ctx.drawImage(art.weathered, offset, 0, 656, 360)
      ctx.restore()
    }
    if (fx.contrast) {
      ctx.fillStyle = '#061249'
      ctx.globalAlpha = 0.36 * fx.contrast
      ctx.fillRect(0, 0, 640, 360)
      ctx.globalAlpha = 1
    }
    if (fx.haze) {
      const { x, y, w, h } = zones.haze
      for (let i = 0; i < 6; i++)
        glow(
          x + (w * (i - 2.5)) / 6 + sin(t * 0.24 + i) * 25,
          y + sin(i * 4 + t * 0.2) * 22,
          w * 0.38,
          h * 0.46,
          '#91cafa',
          0.3 * fx.haze,
        )
    }
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    if (fx.sunset) {
      glow(sun.x, sun.y, 360, 235, '#ff7623', 0.78 * fx.sunset)
      glow(sun.x, sun.y, 70, 70, '#fff688', fx.sunset)
    }
    if (fx.rays) {
      const { x, y, w, h } = zones.rays
      const light = ctx.createLinearGradient(0, y - h * 0.26, 0, y + h * 0.8)
      light.addColorStop(0, '#fffbb0bb')
      light.addColorStop(1, '#fffaf600')
      ctx.fillStyle = light
      for (let i = 0; i < 9; i++) {
        const u = x + w * (cos(i * 13.4) * 0.5 + 0.03 * sin(i + t * 0.28))
        const v = u + (u - 320) * 0.18 - h * 0.5
        ctx.globalAlpha = fx.rays * (0.19 + 0.08 * sin(i + t * 0.51))
        ctx.beginPath()
        ctx.moveTo(u, y - h * 0.4)
        ctx.lineTo(u + 3 + (i % 4) * 4, y - h * 0.4)
        ctx.lineTo(v + 18 + (i % 3) * 13, y + h)
        ctx.lineTo(v, y + h)
        ctx.fill()
        for (let k = 0; k < 8; k++) {
          const d = (k * 0.128 + i * 0.61 + t * 0.019) % 1
          ctx.fillRect(
            round(u + (v - u) * d + sin(t + k) * 6),
            round(y + h * (1.4 * d - 0.4)),
            2,
            1,
          )
        }
      }
    }
    if (fx.leaves) {
      const { x, y, w, h } = zones.leaves
      glow(x, y, w / 2, h, '#c9ee38', 0.52 * fx.leaves)
      for (let i = 0; i < 60; i++) {
        const u = x + sin(i * 17) * w * 0.5
        const v = y + sin(i * 13 + t * 0.23) * h * 0.5
        glow(u, v, 8 + (i % 6), 5, '#ffed50', fx.leaves * (0.2 + 0.16 * cos(t + i)))
      }
    }
    if (fx.bloom) {
      const { x, y, w, h } = zones.bloom
      glow(x, y, w / 2, h / 2, '#ff8b38', fx.bloom)
    }
    if (fx.contrast) glow(zones.contrast.x, zones.contrast.y, 145, 54, '#ff7624', fx.contrast)
    ctx.restore()
  }
  function hearth(t, fx) {
    if (!fx.fire) return
    const { x, y, w, h } = fire
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(w / 80, h / 86)
    ctx.globalAlpha = fx.fire
    glow(0, 2, 48, 13, '#160c17', 0.97)
    ctx.drawImage(art.hearth, -54, -29, 108, 52)
    burn(t)
    ctx.drawImage(flame.canvas, -40, -86)
    ctx.globalCompositeOperation = 'screen'
    glow(0, -20, 90, 85, '#ff5613', 0.61 + 0.07 * sin(13 * t))
    ctx.fillStyle = '#ffe076'
    for (let i = 0; i < 29; i++) {
      const d = (i * 0.417 + t * 0.62) % 1
      ctx.globalAlpha = fx.fire * (1 - d)
      ctx.fillRect(round(14 * sin(23 * i + t * 3) + 23 * d), -round(95 * d), 1, 2)
    }
    ctx.restore()
  }
  function foliage(t, dt, player, amount) {
    if (!amount) return
    const { x, y, w, h } = brush
    const near = inside(player.x, player.y, brush)
    const aim = near ? Math.sign(player.vx || x - player.x) * 0.59 : 0
    velocity += dt * ((aim - bend) * 172 - velocity * 15)
    bend += velocity * dt
    ctx.save()
    ctx.globalAlpha = amount
    glow(x, y, w * 0.55, 9, '#041816', 0.85)
    for (let i = 0; i < 22; i++) {
      ctx.save()
      ctx.translate(round(x + w * 0.23 * sin(i * 7)), round(y + 3 * cos(i)))
      ctx.rotate((i % 5 === 4 ? 0.28 : 0.95) * sin(i * 4.12) + bend + 0.05 * sin(t * 2 + i))
      const length = h * (0.24 + (0.43 * (i % 5)) / 4 + 0.12 * sin(i * 1.41))
      for (let k = 0; k < length; k += 2) {
        const r = round(1 + w * 0.05 * sin((k * PI) / length))
        ctx.fillStyle = ['#113934', '#205539', '#33713b', '#5b973d'][i % 4]
        ctx.fillRect(-r, -k, 2 * r, 2)
        ctx.fillStyle = '#bbd46788'
        ctx.fillRect(0, -k, 1, 2)
      }
      if (i % 5 === 4) {
        ctx.fillStyle = '#7049a8'
        ctx.fillRect(-3, -round(length) - 3, 7, 12)
        ctx.fillStyle = '#b394ff'
        ctx.fillRect(-2, -round(length) - 3, 5, 8)
        ctx.fillStyle = '#fbdbff'
        ctx.fillRect(0, -round(length) - 4, 2, 4)
      }
      ctx.restore()
    }
    ctx.restore()
  }
  function surface(t, player, fx, contacts) {
    for (const [key, [x, y]] of Object.entries(contacts)) {
      if (player.action === 'idle') continue
      if (lastFeet[key]) {
        if (key !== 'wheel' || hypot(x - lastFeet[key][0], y - lastFeet[key][1]) < 4) {
          contacts[key] = lastFeet[key]
          continue
        }
      }
      if (fx.water && inside(x, y, lake))
        ripples.push({ x, y, t, power: player.action === 'run' ? 1 : 0.6 })
      else if (fx.tracks) {
        prints.save()
        prints.translate(x, y)
        prints.scale(1, 0.4)
        prints.rotate(atan2(player.vy, player.vx))
        prints.fillStyle = '#f0fbff99'
        prints.fillRect(-6, -3, 13, 7)
        prints.fillStyle = '#192342ab'
        if (key === 'wheel') prints.fillRect(-6, -2, 13, 4)
        else {
          prints.fillRect(-6, -3, 4, 6)
          prints.fillRect(0, -3, 6, 6)
        }
        prints.restore()
      }
    }
    lastFeet = contacts
    if (fx.tracks) {
      ctx.globalAlpha = fx.tracks
      ctx.drawImage(prints.canvas, 0, 0)
      ctx.globalAlpha = 1
    }
    while (ripples.length && t - ripples[0].t > 1) ripples.shift()
    ctx.save()
    if (fx.water) {
      const { x, y, w, h } = lake
      ctx.beginPath()
      ctx.ellipse(x, y, w / 2, h / 2, 0, 0, 2 * PI)
      ctx.clip()
      ctx.globalAlpha = fx.water * (h < 65 ? 0.6 : 0.18)
      ctx.fillStyle = '#18375d'
      ctx.fill()
      ctx.globalAlpha = fx.water * (h < 65 ? 0.58 : 0.12)
      for (let j = 0; j < h; j += 2) {
        const v = round(y - h / 2 + j)
        ctx.drawImage(
          ground.canvas,
          0,
          max(0, round(y - h / 2 - 60 - j * 1.3)),
          640,
          2,
          round(3 * sin(t + v * 2)),
          v,
          640,
          2,
        )
      }
    }
    if (fx.reflection || fx.water) {
      ctx.globalAlpha = 0.5 * (fx.reflection ?? fx.water)
      ctx.translate(round(player.x) - 192, round(player.y))
      ctx.scale(1, -0.68)
      ctx.drawImage(actor.canvas, 0, -236)
    }
    ctx.restore()
  }
  function wake(t, amount) {
    ctx.save()
    ctx.fillStyle = ctx.strokeStyle = '#cfffff'
    for (const wave of ripples) {
      const d = t - wave.t
      const r = wave.power * (3 + 37 * d)
      ctx.globalAlpha = (amount ?? 0) * (1 - d)
      ctx.beginPath()
      ctx.ellipse(wave.x, wave.y, r, 0.24 * r, 0, 0, PI * 2)
      ctx.stroke()
      if (d < 0.4)
        for (let i = 0; i < 14; i++) {
          ctx.fillRect(
            round(wave.x + cos(i * 2.4) * r),
            round(wave.y + sin(i) * r * 0.4 - wave.power * sin(d * 7.85) * (9 + i)),
            1,
            2,
          )
        }
    }
    ctx.restore()
  }
  return (t, dt, fx, { player }) => {
    const x = round(player.x),
      y = round(player.y),
      pan = (320 - x) / 320
    landscape(t, pan, fx)
    if (lighting && fx.atmosphere) lighting.behind(t, pan, fx.atmosphere)
    const scale = travelScale(field, y) * (1 - 0.48 * (fx.scale ?? 0))
    actor.clearRect(0, 0, 384, 301)
    const contacts = {}
    if (knight) {
      const p = knight(player, t, dt, fx.reflection ?? 0, scale)
      actor.drawImage(p.image, 0, 0, 384, p.split, 192 - p.center, 236 - p.line, 384, p.split)
      for (const [foot, [u, v]] of Object.entries(p.contacts))
        contacts[foot] = [x + u - p.center, y + v - p.line]
    } else {
      const p = hero(192, 236, 72 * scale, player.direction, player.action, player.phase, actor)
      for (const foot of p.contacts) {
        const [u, v] = p.points[foot]
        contacts[foot] = [x + (u - p.pivot[0]) * scale, y + (v - p.pivot[1]) * scale]
      }
    }
    if (lighting && fx.atmosphere) lighting.actor(actor, x, y, pan, fx.atmosphere)
    surface(t, player, fx, contacts)
    if (fire && y >= fire.y) hearth(t, fx)
    if (brush && y >= brush.y) foliage(t, dt, player, fx.plants)
    mask.globalCompositeOperation = 'copy'
    mask.drawImage(actor.canvas, 0, 0)
    mask.globalCompositeOperation = 'source-in'
    mask.fillStyle = '#120e25'
    mask.fillRect(0, 0, 384, 301)
    if (fx.sunset) {
      ctx.save()
      ctx.globalAlpha = 0.58 * fx.sunset
      ctx.transform(1, 0, (sun.x - x) * 0.005, -0.46, x, y)
      ctx.drawImage(mask.canvas, -192, -236)
      ctx.restore()
    }
    glow(x, y, 29 * scale, 5 * scale, '#090927', 0.86)
    const light = max(
      fx.sunset ?? 0,
      fire ? fx.fire * clamp(1 - hypot(fire.x - x, fire.y - y) / 150) : 0,
    )
    if (light) {
      mask.fillStyle = '#ffd663'
      mask.fillRect(0, 0, 384, 301)
      ctx.globalAlpha = light
      ctx.drawImage(mask.canvas, x - 192 + Math.sign((fx.sunset ? sun : fire).x - x) * 2, y - 237)
      ctx.globalAlpha = 1
    }
    ctx.drawImage(actor.canvas, x - 192, y - 236)
    wake(t, fx.water)
    if (fire && y < fire.y) hearth(t, fx)
    if (brush && y < brush.y) foliage(t, dt, player, fx.plants)
    if (art.front) ctx.drawImage(art.front, -40 + round(pan * 39), -22, 720, 405)
    if (fx.snow)
      for (let i = 0; i < 161; i++) {
        ctx.globalAlpha = fx.snow * (0.37 + (i % 7) * 0.09)
        ctx.fillStyle = '#effaff'
        const d = (i % 3) + 1
        ctx.fillRect(
          round((i * 73 + 690 + sin(i + t) * 10 + t * 11) % 680) - 20,
          round((i * 37 + t * (17 + 12 * d)) % 360),
          d,
          d,
        )
      }
    ctx.globalAlpha = 1
    if (fx.fireflies)
      for (let i = 0; i < 44; i++) {
        const u = round(((i * 137) % 640) + sin(i + t * 0.7) * 13),
          v = round(202 + sin(i * 31.3 + t * 0.39) * 108)
        const strength = fx.fireflies * max(0, sin(i * 3 + t)) ** 2
        const purple = fx.atmosphere && atmosphere?.profile === 'crystal'
        glow(u, v, 10, 9, purple ? '#ee69fe' : '#a4fc57', strength * 0.56)
        glow(u, v, 2, 2, purple ? '#ffeaff' : '#ffff94', strength)
      }
    if (fx.vignette) {
      ctx.globalAlpha = fx.vignette
      ctx.fillStyle = edge
      ctx.fillRect(0, 0, 640, 360)
    }
  }
}
