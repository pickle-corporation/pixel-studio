// A single offscreen WebGL context is reused when switching districts.
let lightEngine
function createLightEngine() {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    preserveDrawingBuffer: true,
  })
  if (!gl) return null
  const program = gl.createProgram()
  function attach(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  attach(
    gl.VERTEX_SHADER,
    '#version 300 es\nvoid main(){float x=gl_VertexID==1?3.:-1.;float y=gl_VertexID==2?3.:-1.;gl_Position=vec4(x,y,0.,1.);}',
  )
  attach(gl.FRAGMENT_SHADER, '@@LIGHT_SHADER@@')
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const uniforms = new Map()
  function loc(key) {
    if (!uniforms.has(key)) uniforms.set(key, gl.getUniformLocation(program, key))
    return uniforms.get(key)
  }
  const names = ['paint', 'surface', 'shape', 'mirrorMap', 'actor']
  names.forEach((name, i) => {
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST)
    gl.uniform1i(loc(name), i)
  })
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
  function bind(pictures, actor, { lamps, windows }) {
    const { paint, surface, shape, mirror } = pictures
    canvas.width = paint.width
    canvas.height = paint.height
    gl.viewport(0, 0, canvas.width, canvas.height)
    ;[paint, surface, shape, mirror, actor?.image ?? paint].forEach((image, i) => {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    })
    gl.uniform1i(loc('lampCount'), lamps.length)
    gl.uniform1i(loc('windowCount'), windows.length)
    if (lamps.length) gl.uniform2fv(loc('lamps[0]'), lamps.flat())
    if (windows.length) gl.uniform3fv(loc('windows[0]'), windows.flat())
    gl.uniform2fv(loc('frameSize'), actor?.size ?? [0, 0])
  }
  function render(front, pass, params, vectors) {
    gl.uniform1uiv(loc('front[0]'), front)
    gl.uniform1i(loc('pass'), pass)
    for (const [name, value] of Object.entries(params)) gl.uniform1f(loc(name), value)
    for (const [name, value] of Object.entries(vectors)) gl.uniform2fv(loc(name), value)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    return canvas
  }
  return { bind, render }
}

// Seeded drops, anchored to the map. Only water and walkable surfaces receive splashes.
function shower(g, w, h, seed) {
  let state = seed >>> 0
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const drops = Array.from({ length: Math.ceil((w * h) / 390) }, () => [
    rand() * (w + 120),
    rand() * (h + 140),
    rand(),
    rand(),
  ])
  return (t, wet, meta, cut) => {
    if (!wet) return
    g.save()
    g.beginPath()
    g.rect(cut, 0, w - cut, h)
    g.clip()
    for (let i = 0; i < drops.length * wet; i++) {
      const [u, v, r, k] = drops[i],
        wind = 58 + Math.sin(t * 0.72) * 5
      const x =
        Math.floor(
          (u + w + 120 - ((t * wind * (0.9 + r * 0.4)) % (w + 120)) + 4 * Math.sin(t + k * 9)) %
            (w + 120),
        ) - 50
      const y = Math.floor((v + t * (220 + 156 * r)) % (h + 140)) - 85
      if (y >= -12 && y < h && x >= 0 && x < w && (i % 4 || meta[4 * (y * w + x)] <= 60)) {
        g.globalAlpha = (0.1 + r * 0.23) * (0.55 + 0.45 * wet)
        g.fillStyle = k > 0.82 ? '#e4faff' : '#98c9e8'
        const len = Math.floor(3 + r * 8)
        for (let j = 0; j < len; j += 4)
          g.fillRect(x - Math.floor(j / 4), y + j, 1, Math.min(4, len - j))
      }
      if (i % 2) continue
      const sx = Math.floor((u * w) / (w + 120)),
        sy = Math.floor((v * h) / (h + 140))
      const phase = (t * (1.1 + k * 0.4) + r * 15) % 1,
        kind = meta[4 * (sy * w + sx)]
      if (phase > 0.45 || kind > 60) continue
      const width = Math.floor(1 + phase * (kind ? 9 : 17))
      g.globalAlpha = (0.46 - phase) * 0.82
      g.fillStyle = kind ? '#b8dafa' : '#79e5f4'
      g.fillRect(sx - width, sy, 2, 1)
      g.fillRect(sx + width, sy, 2, 1)
      g.fillRect(sx - Math.floor(width / 2), sy + Math.floor(width / 3), width + 1, 1)
      if (!kind) g.fillRect(sx - Math.floor(width / 2), sy - Math.floor(width / 3), width + 1, 1)
    }
    g.restore()
  }
}

// Row bits go from left to right, starting at the pixel just below the palm.
const lanternRows = [
  '011111110',
  '011111110',
  '022222220',
  ...Array(5).fill('022333220'),
  '022222220',
  '001111100',
  '000000000',
]
const lanternColors = ['#14142a', '#c98542', '#ffa135', '#fff9d6']

function drawLantern(g, x, y, mask, front, meta) {
  const { width, height } = g.canvas
  for (let r = 0; r < 11; r++) {
    const py = y + r - 5
    if (py < 0 || py >= height) continue
    for (let c = 0; c < 9; c++) {
      const px = x + c - 4
      if (px < 0 || px >= width || mask?.[r] & (1 << c)) continue
      const owner = meta[4 * (py * width + px) + 2]
      if (front && front[owner >> 5] & (1 << (owner & 31))) continue
      g.fillStyle = lanternColors[lanternRows[r][c]]
      g.fillRect(px, py, 1, 1)
    }
  }
}

function showSurfaces(asset, actor, g, refresh) {
  const data = asset.surfaces,
    canvas = g.canvas
  const [w, h] = asset.size
  const ui = $('lightTemplate').content.cloneNode(true)
  $('mapModes').before(ui.querySelector('#lightNav'))
  $('mapControls').before(ui.querySelector('#lightControls'))
  const nav = $('lightNav'),
    controls = $('lightControls')
  const lampControls = $('lampControls'),
    tools = $('shadeTools')
  $('mapControls').append(lampControls, tools)
  const api = {
    active: false,
    close() {
      $('mapStudio').classList.remove('lit')
      nav.remove()
      controls.remove()
      lampControls.remove()
      tools.remove()
      canvas.onpointerdown = canvas.ondblclick = null
    },
  }
  let engine
  try {
    engine = lightEngine ??= createLightEngine()
  } catch (e) {
    console.error(e)
  }
  if (!engine) {
    nav.textContent = 'Dynamic lighting requires WebGL 2 · Map available'
    controls.hidden = lampControls.hidden = tools.hidden = true
    return api
  }
  const front = new Uint32Array(8),
    rain = shower(g, w, h, asset.map.seed)
  let { hour } = data,
    wet = data.rain / 100,
    mirror = true,
    lamp = true,
    free,
    cycle = false,
    pass = 0,
    split = false,
    loaded,
    meta
  const mark = (id, on) => $(id).setAttribute('aria-pressed', on)
  function clock() {
    const minutes = Math.floor(hour * 60 + 1e-8) % 1440
    $('sunTime').textContent =
      String(Math.floor(minutes / 60)).padStart(2, '0') +
      ':' +
      String(minutes % 60).padStart(2, '0')
    $('sunHour').value = minutes
    for (const b of controls.querySelectorAll('[data-hour]'))
      b.setAttribute('aria-pressed', !cycle && Number(b.dataset.hour) === hour)
  }
  function update() {
    clock()
    $('rainLevel').value = Math.round(wet * 100)
    $('rainValue').textContent = $('rainLevel').value + ' %'
    mark('sunCycle', cycle)
    mark('wetMirror', mirror)
    mark('mobileLight', lamp)
    mark('splitLight', split)
    $('returnLamp').disabled = !free
    $('returnLamp').textContent = free ? 'Reattach' : actor ? 'In hand' : 'Centered'
    $('lightSplit').hidden = !split
    $('lightPass').value = pass
    for (const id of ['wetMirror', 'splitLight', 'mobileLight', 'rainLevel', 'sunHour', 'sunCycle'])
      $(id).disabled = pass !== 0
    refresh()
  }
  function view(on) {
    api.active = on
    controls.hidden = lampControls.hidden = tools.hidden = !on
    $('mapStudio').classList.toggle('lit', on)
    mark('planView', !on)
    mark('litView', on)
    canvas.style.cursor = on ? 'crosshair' : 'default'
    update()
  }
  $('planView').onclick = () => view(false)
  $('litView').onclick = () => view(true)
  $('sunHour').oninput = (e) => {
    hour = e.target.value / 60
    cycle = false
    update()
  }
  for (const b of controls.querySelectorAll('[data-hour]'))
    b.onclick = () => {
      cycle = false
      pass = 0
      hour = +b.dataset.hour
      update()
    }
  $('rainLevel').oninput = (e) => {
    wet = e.target.value / 100
    update()
  }
  $('sunCycle').onclick = () => {
    cycle = !cycle
    update()
  }
  $('mobileLight').onclick = () => {
    lamp = !lamp
    update()
  }
  $('returnLamp').onclick = () => {
    free = null
    lamp = true
    pass = 0
    update()
  }
  $('wetMirror').onclick = () => {
    mirror = !mirror
    update()
  }
  $('splitLight').onclick = () => {
    split = !split
    update()
  }
  $('sunCut').oninput = refresh
  $('lightPass').onchange = (e) => {
    pass = +e.target.value
    split = false
    update()
  }
  $('saveLight').onclick = () => {
    const a = document.createElement('a')
    a.href = canvas.toDataURL()
    a.download =
      asset.id +
      '-' +
      $('sunTime').textContent +
      '-' +
      $('lightPass').selectedOptions[0].textContent +
      '.png'
    a.click()
  }
  function move(e) {
    const rect = canvas.getBoundingClientRect()
    free = [
      Math.min(w - 1, Math.max(0, Math.floor(((e.clientX - rect.left) * w) / rect.width))),
      Math.min(h - 1, Math.max(0, Math.floor(((e.clientY - rect.top) * h) / rect.height))),
    ]
    pass = 0
    lamp = true
    update()
  }
  canvas.onpointerdown = (e) => {
    if (api.active) {
      canvas.setPointerCapture(e.pointerId)
      move(e)
    }
  }
  canvas.ondblclick = () => {
    if (api.active) $('returnLamp').click()
  }
  api.pointer = (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) move(e)
  }
  api.advance = (dt) => {
    if (cycle) {
      hour = (hour + dt / 1250) % 24
      clock()
    }
  }
  api.draw = (p, mode, time, frame, isAhead) => {
    if (loaded !== mode) {
      const pics = data.modes[mode]
      engine.bind(pics, actor, data)
      const mask = scratch()
      mask.canvas.width = w
      mask.canvas.height = h
      mask.drawImage(pics.surface, 0, 0)
      meta = mask.getImageData(0, 0, w, h).data
      loaded = mode
    }
    front.fill(0)
    asset.map.objects.forEach((o, j) => {
      if (isAhead(o, p)) front[(j + 1) >> 5] |= 1 << ((j + 1) & 31)
    })
    const foot = [p.px, p.py],
      hero = frame ? foot.map((v, i) => Math.round(v - frame.pivot[i])) : foot
    const mobile =
      free ??
      (frame?.hand
        ? [hero[0] + Math.round(frame.hand[0]), hero[1] + Math.round(frame.hand[1]) + 6]
        : [p.px, p.py - 18])
    const [x, y] = mobile
    // Occlusion affects the brass and glass only. Light travels independently.
    const powered = lamp && x >= 0 && x < w && y >= 0 && y < h
    const cut = split ? Math.floor((w * $('sunCut').value) / 100) : 0
    const n = (1 + Math.cos((Math.PI * hour) / 12)) * 0.5,
      night = n * n * (3 - 2 * n),
      dusk = (4 * n * (1 - n)) ** 3
    const image = engine.render(
      front,
      pass,
      { time, night, dusk, wet, strength: +powered, reflections: +mirror, cut },
      { mobile, foot, hero, offset: frame ? [frame.x, frame.y] : [0, 0] },
    )
    g.drawImage(image, 0, 0)
    if (pass) return
    if (powered) drawLantern(g, x, y, free ? null : frame?.lampMask, free ? null : front, meta)
    rain(time, wet, meta, cut)
    if (split) {
      g.fillStyle = '#ffe2a0'
      g.fillRect(cut, 0, 1, h)
    }
  }
  api.start = () => view(true)
  return api
}
