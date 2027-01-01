function createVelocity({ ctx, art, riderPivot }) {
  const { PI, sin, round } = Math
  const surface = (w, h) => {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    return canvas.getContext('2d')
  }
  let seed = 59
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function bar(c, color, x, y, w, h) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function glow(c, x, y, w, h, color) {
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.translate(x, y)
    c.scale(w, h)
    const halo = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    halo.addColorStop(0, color)
    halo.addColorStop(1, color.slice(0, 7) + '00')
    bar(c, halo, -1, -1, 2, 2)
    c.restore()
  }

  const skyline = surface(664, 267)
  skyline.imageSmoothingQuality = 'high'
  skyline.drawImage(art['velocity-bay'], 0, 0, 664, 267)
  const towers = surface(1152, 165)
  for (let x = 20; x < 1110; x += 64 + round(random() * 205)) {
    const height = 50 + round(random() * 108)
    for (let j = 0; j < 3; j++) {
      const w = 17 + round(random() * 23)
      const y = 165 - round(height * (j === 1 ? 1 : random() * 0.66))
      const left = x + j * 21 - 12
      bar(towers, ['#302458', '#211948', '#181942'][j], left, y, w, 165 - y)
      bar(towers, '#d34771', left + w - 2, y, 2, 165 - y)
      if (j === 1) {
        bar(towers, '#332258', left + 6, y - 14, 2, 14)
        bar(towers, '#fff0bd', left + 6, y - 14, 2, 2)
        glow(towers, left + 7, y - 13, 9, 9, '#ff352aa0')
        bar(towers, '#eb4194', left + w - 6, y + 3, 2, 34)
      }
      for (let u = 3; u < w - 5; u += 5)
        for (let v = y + 6; v < 164; v += 5)
          if (random() > 0.4)
            bar(
              towers,
              ['#9261ae', '#ffbc87', '#69a9fa', '#4b4c91'][Math.floor(random() * 4)],
              left + u,
              v,
              3,
              2,
            )
    }
  }

  const rail = surface(896, 235)
  for (let x = 0; x < 896; x += 448) {
    bar(rail, '#170f33', x + 23, 45, 6, 190)
    bar(rail, '#854179', x + 28, 45, 2, 190)
    for (let j = 0; j < 14; j++) bar(rail, '#191031', x + 23 + j * 2, 45 - j, 9, 4)
    bar(rail, '#170f33', x + 50, 30, 44, 5)
    bar(rail, '#65f5ff', x + 54, 35, 38, 2)
    glow(rail, x + 74, 37, 46, 15, '#45ffff80')
  }
  for (let x = 0; x < 896; x += 56) {
    bar(rail, '#181834', x + 6, 204, 5, 28)
    bar(rail, '#95416f', x + 10, 204, 1, 28)
  }
  bar(rail, '#171430', 0, 202, 896, 6)
  bar(rail, '#ffa078', 0, 201, 896, 1)
  bar(rail, '#16142c', 0, 217, 896, 18)
  bar(rail, '#544580', 0, 218, 896, 2)
  for (let x = 0; x < 896; x += 112) {
    bar(rail, '#6d476a', x, 222, 1, 14)
    bar(rail, '#ff3b76', x + 20, 223, 38, 4)
    bar(rail, '#fff4af', x + 20, 224, 38, 1)
    glow(rail, x + 39, 225, 58, 12, '#fe1b6999')
  }

  const road = surface(1024, 146)
  const paving = road.createLinearGradient(0, 0, 0, 146)
  paving.addColorStop(0, '#241738')
  paving.addColorStop(0.35, '#413465')
  paving.addColorStop(1, '#101629')
  bar(road, paving, 0, 0, 1024, 146)
  for (let i = 0; i < 3600; i++) {
    const x = round(random() * 1024)
    const y = round(random() * 146)
    bar(road, i % 2 ? '#0c09263f' : '#806ab438', x, y, 1 + round(random() * 20), 1)
  }
  bar(road, '#b68191', 0, 10, 1024, 2)
  for (let x = 0; x < 1024; x += 256) {
    bar(road, '#9c8ac6', x + 10, 76, 128, 5)
    bar(road, '#fee4c4', x + 10, 76, 128, 2)
    bar(road, '#101328', x + 164, 0, 3, 146)
    bar(road, '#ffbb72', x + 60, 10, 8, 3)
    bar(road, '#48dbeb', x + 190, 96, 17, 4)
    glow(road, x + 198, 98, 36, 10, '#009acc8a')
  }
  function strip(c, y, ratio, maxBlur) {
    const { width, height } = c.canvas
    const frames = [c.canvas]
    for (let r = 1; r <= 2 * maxBlur; r *= 2) {
      const buffer = surface(width, height)
      buffer.globalCompositeOperation = 'lighter'
      buffer.globalAlpha = 0.5
      for (const dx of [-Math.floor(r / 2), Math.ceil(r / 2)]) {
        buffer.drawImage(frames.at(-1), dx, 0)
        buffer.drawImage(frames.at(-1), dx > 0 ? dx - width : dx + width, 0)
      }
      frames.push(buffer.canvas)
    }
    const mixed = surface(640, height)
    return (distance, blur) => {
      const x = -round((distance * ratio) % width)
      const level = Math.log2(1 + blur * (4 * maxBlur - 1))
      const index = Math.floor(level)
      const paint = (image) => {
        mixed.drawImage(image, x, 0)
        if (x + width < 640) mixed.drawImage(image, x + width, 0)
      }
      mixed.clearRect(0, 0, 640, height)
      mixed.globalCompositeOperation = 'lighter'
      mixed.globalAlpha = 1 - (level - index)
      paint(frames[index])
      if (level > index) {
        mixed.globalAlpha = level - index
        paint(frames[index + 1])
      }
      ctx.drawImage(mixed.canvas, 0, y)
    }
  }
  const horizon = strip(skyline, -5, 1, 1)
  const buildings = strip(towers, 80, 0.14, 4)
  const barrier = strip(rail, 10, 0.72, 16)
  const asphalt = strip(road, 214, 1, 32)
  const curb = surface(896, 34)
  for (let x = 0; x < 896; x += 224) {
    bar(curb, '#090b25', x, 20, 224, 14)
    bar(curb, '#9a5083', x, 20, 224, 2)
    bar(curb, '#423262', x + 7, 22, 208, 3)
    bar(curb, '#171635', x + 12, 27, 204, 4)
    bar(curb, '#0f0b23', x + 75, 12, 49, 22)
    bar(curb, '#322642', x + 79, 10, 40, 4)
    bar(curb, '#ee4050', x + 82, 13, 35, 7)
    bar(curb, '#ffefac', x + 83, 13, 34, 3)
    glow(curb, x + 100, 17, 58, 14, '#ff4936c4')
    bar(curb, '#24bcca', x + 145, 24, 53, 2)
  }
  const foreground = strip(curb, 326, 1.36, 8)
  const posts = surface(1136, 55)
  for (const x of [30, 452]) {
    bar(posts, '#080721', x, 12, 56, 43)
    bar(posts, '#2e214c', x + 3, 7, 48, 42)
    bar(posts, '#16132b', x + 6, 10, 46, 45)
    bar(posts, '#090724', x + 18, 12, 38, 43)
    bar(posts, '#b7456c', x, 7, 49, 2)
    bar(posts, '#de2b65', x + 7, 15, 37, 8)
    bar(posts, '#ffb474', x + 7, 15, 37, 4)
    glow(posts, x + 24, 18, 42, 18, '#ff134bae')
  }
  const markers = strip(posts, 305, 1.66, 16)
  const mist = surface(640, 245)
  const haze = mist.createLinearGradient(0, 130, 0, 243)
  haze.addColorStop(0, '#ff9e7b00')
  haze.addColorStop(0.64, '#ff9c8852')
  haze.addColorStop(1, '#a399ff81')
  bar(mist, haze, 0, 130, 640, 115)
  glow(mist, 478, 149, 160, 90, '#ff792559')
  const puddle = surface(640, 125)
  function reflection(y, length, alpha, t) {
    const depth = puddle.canvas.height
    puddle.drawImage(ctx.canvas, 0, y - depth, 640, depth, 0, 0, 640, depth)
    for (let i = 0; i < length; i++) {
      const current = sin(i * 24.73 + 2 * t)
      const drift = round((1.5 + i * 0.12) * (current + sin(i * 57.17 - t)))
      const row = depth - 1 - Math.floor((i * depth) / length)
      ctx.globalAlpha = alpha * (1 - i / length) * (0.72 + 0.28 * current)
      const spread = Math.abs(drift)
      ctx.drawImage(puddle.canvas, 0, row, 640, 1, drift - spread, y + i, 640 + 2 * spread, 1)
    }
    ctx.globalAlpha = 1
  }
  const rain = Array.from({ length: 112 }, () => [
    random() * 740,
    random() * 340,
    0.3 + random() * 0.7,
  ])
  const spray = Array.from({ length: 76 }, () => [random(), random(), random()])
  function rainfall(t, travel, velocity) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const [u, v, z] of rain) {
      const sx = round((u - ((travel * z * 0.7) % 730) + 730) % 730) - 24
      const sy = round((v + t * z * 320) % 340)
      ctx.globalAlpha = 0.22 * z
      ctx.fillStyle = '#98ccff'
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(sx + 1 + z * 2, sy)
      ctx.lineTo(sx - velocity * z * 0.009, sy + z * 4)
      ctx.fill()
    }
    ctx.restore()
  }
  function splash(t, blur, speed) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const lift = speed / 1230
    ctx.globalAlpha = lift
    glow(ctx, 9, 163, 73, 18, '#84baff47')
    for (const [phase, h, d] of spray) {
      const age = (phase + t * (1.9 + d)) % 1
      const rear = d < 0.77
      const u = round((rear ? 47 : 234) - age * lift * (rear ? 90 : 40) * (1 + d))
      const v = round(172 - 4 * age * (1 - age) * lift * (rear ? 32 : 11) * h - 3 * d)
      ctx.globalAlpha = lift * (1 - age) * 0.86
      bar(ctx, rear && v < 158 ? '#ff8e9e' : '#8bd9ff', u, v, 1 + round(blur * age * 10), 1)
    }
    ctx.restore()
  }

  const bike = surface(288, 192)
  bike.imageSmoothingQuality = 'high'
  bike.drawImage(art['velocity-bike'], 0, 0, 288, 192)
  const ink = '#090c1a'
  const orange = '#fe5708'
  const shapes = new Map()
  function paint(c, path, color, outline, width = 2) {
    if (!shapes.has(path)) shapes.set(path, new Path2D(path))
    const shape = shapes.get(path)
    c.fillStyle = color
    c.fill(shape)
    if (outline) {
      c.strokeStyle = outline
      c.lineWidth = width
      c.stroke(shape)
    }
  }
  bike.globalCompositeOperation = 'destination-out'
  paint(bike, 'M68 0H190V60L183 65L176 70L164 74V85H134L114 73L91 66L84 64L69 70Z', ink)
  bike.globalCompositeOperation = 'source-over'
  paint(bike, 'M115 76L132 71L166 70L166 84L137 86Z', '#c4b29d', ink)
  paint(bike, 'M124 75L158 69L168 68L170 72L140 79Z', '#fff1d9')
  const gear = surface(211, 118)
  gear.translate(0, 14)
  gear.lineJoin = 'round'
  gear.lineCap = 'round'
  function suit(hip, waist, chest, shoulder, knee) {
    function panel(color, outline, ...points) {
      gear.beginPath()
      for (const [x, y] of points) gear.lineTo(x, y)
      gear.closePath()
      gear.fillStyle = color
      gear.fill()
      if (outline) {
        gear.strokeStyle = outline
        gear.lineWidth = 3
        gear.stroke()
      }
    }
    panel(
      '#161932',
      ink,
      hip(-14, 0),
      hip(-7, -12),
      waist(-13, -7),
      waist(-3, -10),
      chest(-4, -12),
      chest(5, -13),
      chest(18, -10),
      shoulder(13, -6),
      shoulder(12, 5),
      shoulder(1, 14),
      waist(7, 12),
      hip(13, 5),
    )
    panel(
      '#353859',
      null,
      hip(-8, -9),
      waist(-13, -7),
      waist(-3, -10),
      chest(-4, -12),
      chest(7, -12),
      chest(-3, -7),
      waist(-2, -3),
    )
    panel('#86417a', null, hip(-11, -5), hip(-6, -13), waist(-11, -4), hip(-4, -8))
    panel(
      '#fd7c2d',
      null,
      hip(-7, -11),
      waist(-13, -8),
      waist(-3, -11),
      chest(-4, -13),
      chest(8, -13),
      chest(-1, -10),
      waist(-2, -8),
      waist(-12, -5),
    )
    panel(
      '#0d0e20',
      null,
      hip(-1, -9),
      waist(2, -3),
      chest(3, -4),
      waist(12, 3),
      shoulder(-2, 12),
      waist(7, 11),
      hip(16, 3),
      hip(3, 0),
    )
    panel('#191b34', null, waist(-8, 0), waist(-2, 7), waist(5, 11), waist(-1, 11), waist(-11, 1))
    panel(
      orange,
      null,
      hip(0, -11),
      waist(1, -5),
      chest(1, -8),
      chest(12, -7),
      chest(3, -4),
      waist(4, -1),
      hip(4, -7),
    )
    panel(
      '#84427b',
      null,
      chest(-5, -9),
      chest(2, -12),
      chest(12, -10),
      chest(17, -6),
      chest(4, -9),
    )
    panel(
      '#22223e',
      ink,
      hip(-9, -2),
      hip(-3, -7),
      hip(8, -3),
      knee(0, -9),
      knee(3, -3),
      knee(-7, 1),
      hip(0, 12),
      hip(-9, 6),
    )
    panel('#383958', null, hip(-7, -1), hip(-2, -5), hip(2, -3), hip(-2, 3))
    panel(orange, null, hip(2, -7), hip(4, -1), knee(-6, -6), knee(-7, -1), hip(-1, 1), hip(-2, -3))
    panel(
      '#262941',
      ink,
      knee(-6, -5),
      knee(2, -9),
      knee(8, -5),
      knee(8, 3),
      knee(1, 9),
      knee(-4, 8),
    )
    panel('#39395d', null, knee(-4, -4), knee(2, -7), knee(6, -4), knee(1, -4), knee(-4, 4))
  }
  function helmet(t, tilt) {
    gear.translate(147, 40)
    gear.rotate(tilt)
    gear.translate(-147, -40)
    paint(gear, 'M139 31L147 26L162 37L160 56L142 49Z', '#191f36', ink)
    paint(
      gear,
      'M136 22Q165 16 176 28Q185 35 182 47L178 54L170 63L146 40L146 35L151 35Z',
      '#ddcbb5',
      ink,
    )
    paint(gear, 'M140 23L158 21Q177 21 182 41L166 34L158 31Z', '#fff3de')
    paint(gear, 'M136 23L153 21Q178 17 183 40Q175 20 145 24L158 30Z', orange)
    paint(gear, 'M154 22L160 22L171 33L167 32Z', '#313453')
    paint(gear, 'M154 37L162 45L165 51L159 46Z', '#e95c1a')
    paint(gear, 'M163 34L183 43L179 54L171 61L172 55L163 44Z', ink)
    paint(gear, 'M169 39L182 45L178 54L170 48Z', '#00acbb')
    paint(gear, 'M174 42L181 45L178 52L174 49Z', '#10faff')
    const glint = round(176 + 2 * sin(t * 3.2))
    bar(gear, '#edffff', glint, 45, 1, 5)
    glow(gear, 178, 47, 12, 10, '#0bedff38')
  }
  function sleeve(x, y, u, v, w, color) {
    gear.strokeStyle = color
    gear.lineWidth = w
    gear.beginPath()
    gear.moveTo(x, y)
    gear.lineTo(u, v)
    gear.stroke()
  }
  function arm(x, y, bank) {
    const dx = 167 - x,
      dy = 78 - y
    const span = Math.hypot(dx, dy)
    const forearm = 35 + bank * 1.35
    const along = (span ** 2 + 27 ** 2 - forearm ** 2) / (2 * span)
    const bend = Math.sqrt(Math.max(0, 27 ** 2 - along ** 2))
    const u = x + (along * dx - bend * dy) / span
    const v = y + (along * dy + bend * dx) / span
    sleeve(x, y, x + 1, y + 1, 25, ink)
    sleeve(x, y, u, v, 19, ink)
    sleeve(u, v, 167, 78, 16, ink)
    sleeve(x, y, x + 1, y + 1, 20, '#272b46')
    sleeve(x, y, u, v, 14, '#21233d')
    sleeve(x - 4, y - 1, u - 4, v - 2, 5, '#39395d')
    sleeve(x - 4, y - 6, x, y - 8, 2, '#8e476f')
    sleeve(u - 4, v - 6, u + 4, v - 8, 2, ink)
    sleeve(u, v, 167, 78, 12, '#20233b')
    sleeve(x, y - 7, x + 6, y - 2, 5, orange)
    sleeve(x + 6, y - 2, (x + u) / 2 + 4, (y + v) / 2, 5, orange)
    sleeve((x + u) / 2 + 4, (y + v) / 2, u + 2, v - 3, 4, '#e74512')
    sleeve(u + 2, v - 3, 165, 76, 4, orange)
    paint(gear, 'M164 72L171 71L174 79L170 84H163Z', '#222742', ink)
  }
  function spring(rate) {
    let value = 0,
      velocity = 0
    return (target, dt) => {
      if (!dt) return value
      const offset = value - target
      const impulse = velocity + rate * offset
      const damping = Math.exp(-rate * dt)
      velocity = (velocity - rate * dt * impulse) * damping
      value = target + (offset + impulse * dt) * damping
      return value
    }
  }
  const corner = spring(15),
    gaze = spring(27),
    brace = spring(19)
  const pelvis = spring(19),
    lean = spring(12),
    neck = spring(16)
  const pavement = (d) => sin(d / 79) * sin(d / 133) + 0.39 * sin(d / 37) + 0.13 * sin(d / 23)
  function pose(t, dt, turn, target) {
    const bank = corner(steering / 151, dt)
    const look = gaze(turn * 0.6 + (steering / 151) * 0.4, dt)
    const load = brace((target - speed) / 780, dt)
    const tuck = lean((speed - 780) / 780 + load * 0.52, dt)
    const breath = sin(t * 2.35) + 0.24 * sin(t * 4.9)
    const front = (pavement(distance + 187) * speed) / 1230
    const rear = (pavement(distance) * speed) / 1230
    const lift = pelvis(rear * 1.6 + front * 0.5, dt)
    const hipX = 88 - 2.2 * load - 1.2 * tuck
    const hipY = 72 - lift - bank
    const lumbar = -0.61 + 0.17 * tuck + 0.07 * bank + 0.03 * breath
    const spine = -0.28 + 0.22 * tuck + 0.04 * bank - 0.07 * load + 0.042 * front
    const waistX = hipX + 27 * Math.cos(lumbar)
    const waistY = hipY + 27 * sin(lumbar)
    const sx = waistX + 29 * Math.cos(spine) + 2.4 * bank + 2.2 * load
    const sy = waistY + 29 * sin(spine)
    const point = (x, y) => (u, v) => [x + u, y + v]
    gear.clearRect(0, -14, 211, 118)
    suit(
      point(hipX, hipY),
      point(waistX, waistY + 3.8 * tuck),
      point(sx - 13, sy - 3),
      point(sx, sy),
      point(124 + bank * 1.3, 94 + bank * 1.4 - lift * 0.45),
    )
    const height = neck(sy - 49 + 0.7 * breath, dt)
    gear.save()
    gear.translate(sx - 138 + 3.1 * tuck - 1.6 * load, height * 0.72 - 1 + look * 2 - 0.9 * load)
    helmet(t, -0.089 * tuck + 0.103 * look + 0.04 * load - 0.014 * breath)
    gear.restore()
    arm(sx, sy, bank)
  }

  const rotor = surface(48, 48)
  function circle(r, color) {
    rotor.beginPath()
    rotor.arc(0, 0, r, 0, 2 * PI)
    rotor.fillStyle = color
    rotor.fill()
  }
  rotor.translate(24, 24)
  circle(24, '#11152a')
  circle(21, '#373458')
  circle(19, '#141327')
  for (let i = 0; i < 5; i++) {
    rotor.rotate((2 * PI) / 5)
    rotor.fillStyle = '#806b8e'
    rotor.beginPath()
    rotor.moveTo(-2, -2)
    rotor.lineTo(-7, -19)
    rotor.lineTo(-3, -21)
    rotor.lineTo(3, -2)
    rotor.fill()
    bar(rotor, '#76ffff', -5, -23, 8, 2)
    bar(rotor, '#504566', 1, -16, 2, 5)
  }
  circle(9, '#121528')
  circle(6, '#64779c')
  circle(4, '#091028')
  circle(2, '#56effe')
  const spin = surface(48, 48)
  spin.globalCompositeOperation = 'lighter'
  function city(t, distance, blur) {
    ctx.save()
    ctx.imageSmoothingEnabled = false
    ctx.translate(0, -30)
    horizon(12 + speed / 135, blur)
    buildings(distance, blur)
    ctx.drawImage(mist.canvas, 0, 0)
    for (let k = 0; k < 4; k++) {
      const u = (k * 250 + 1000 - ((distance * 0.09 + t * 9) % 1000)) % 1000
      glow(ctx, round(u) - 180, 193 + round(7 * sin(k * 23 + t)), 167, 14, '#ff817e40')
    }
    for (let i = 0; i < 9; i++) {
      const px = round((t * (95 + (i % 3) * 55) + 239 * i + 760 - ((distance * 0.4) % 760)) % 760)
      const y = 221 + (i % 3) * 3
      const color = i % 2 ? '#f74e78' : '#ffc187'
      const tail = ctx.createLinearGradient(px - 40 * blur - 3, 0, px, 0)
      tail.addColorStop(0, color + '00')
      tail.addColorStop(1, color)
      bar(ctx, tail, px - 44, y, 44, 1)
      glow(ctx, px, y, 6, 3, color + '90')
    }
    barrier(distance, blur)
    ctx.translate(0, 30)
    asphalt(distance, blur)
    reflection(215, 117, 0.85, t)
    ctx.restore()
  }
  function rider(t, x, y, scale, blur) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    ctx.translate(0, -174)
    ctx.fillStyle = '#08061bbb'
    ctx.beginPath()
    ctx.ellipse(135, 173, 151, 6, 0, 0, 2 * PI)
    ctx.fill()
    for (const axle of [50, 237]) {
      ctx.beginPath()
      ctx.ellipse(axle, 174, 33, 3, 0, 0, 2 * PI)
      ctx.fill()
    }
    glow(ctx, 144, 177, 115, 10, '#006fff7a')
    glow(ctx, 238, 176, 77, 6, '#2ffaff8c')
    glow(ctx, 42, 176, 73, 6, '#ff235b77')
    glow(ctx, 6, 80, 138, 8, '#ff15387c')
    const tail = ctx.createLinearGradient(-0.14 * speed, 0, 36, 0)
    tail.addColorStop(0, '#ff164600')
    tail.addColorStop(1, '#ff254bcd')
    ctx.save()
    ctx.globalAlpha = blur
    bar(ctx, tail, -160, 80, 196, 2)
    bar(ctx, tail, -110, 82, 146, 1)
    ctx.restore()
    glow(ctx, 309, 165, 104, 13, '#32dfffae')
    ctx.drawImage(bike.canvas, 0, 0)
    ctx.drawImage(gear.canvas, 0, -14)
    glow(ctx, 236, 89, 39, 10, '#00e9ffac')
    glow(ctx, 39, 80, 38, 10, '#ff103ca6')
    const samples = 1 + Math.ceil(blur * 18)
    spin.clearRect(0, 0, 48, 48)
    spin.globalAlpha = 1 / samples
    for (let i = 0; i < samples; i++) {
      spin.save()
      spin.translate(24, 24)
      spin.rotate(distance / 39 - (i * blur * 1.16) / samples)
      spin.drawImage(rotor.canvas, -24, -24)
      spin.restore()
    }
    for (const axle of [50, 237]) ctx.drawImage(spin.canvas, axle - 24, 110)
    splash(t, blur, speed)
    ctx.restore()
  }

  let speed = 880,
    distance = 0,
    lane = 284,
    steering = 0
  if (riderPivot)
    return (t, dt, velocity, travel, turn) => {
      speed = velocity
      distance = travel
      steering = turn * 151
      pose(t, dt, turn, speed)
      rider(t, riderPivot[0] - 144, riderPivot[1], 1, Math.min(1, speed / 1130))
    }
  return (t, dt, fx, input) => {
    const target =
      input.dx < 0
        ? 0
        : input.run
          ? 1230
          : input.auto
            ? 960 + sin(t * 0.97) * 210
            : input.dx > 0
              ? 1060
              : 780
    speed += (target - speed) * (1 - Math.exp(-dt * 3.5))
    distance += speed * dt
    const turn = input.auto
      ? Math.max(-1, Math.min(1, (279 + 41 * sin(t * 1.35) - lane) / 22))
      : input.dy
    steering += (turn * 151 - steering) * (1 - Math.exp(-dt * 15))
    lane = Math.max(232, Math.min(327, lane + steering * dt))
    if (lane === 232 || lane === 327) steering = 0
    const blur = Math.min(1, speed / 1130) * fx.speed
    const scale = 1 + (lane - 284) / 360
    const x = round(133 + (speed - 780) * 0.068 - (scale - 1) * 144)
    const y = round(lane)
    ctx.imageSmoothingEnabled = false
    pose(t, dt, turn, target)
    city(t, distance, blur)
    rider(t, x, y, scale, blur)
    reflection(y, 63, 0.78, t)
    rainfall(t, distance, speed)
    foreground(distance, blur)
    markers(distance, blur)
  }
}
