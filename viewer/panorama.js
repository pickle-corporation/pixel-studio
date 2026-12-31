function showPanorama(asset) {
  const panel = $('pano'),
    player = $('panoPlayer'),
    canvas = $('panoCanvas')
  const config = asset.panorama,
    v = asset.variants[0],
    frames = v.clips[0].frames
  const studies = config.studies
  let edited = false
  const take = studies?.find((s) => s.id === config.selected)
  const link = $('panoNative')
  link.hidden = !config.proof
  link.href = asset.id + '-engines.html'
  let mode = 'one'
  const duration = frames.length * frames[0].ms
  const timeline = $('panoTime'),
    layer = $('panoLayer'),
    auto = $('panoAuto'),
    cut = $('panoCut')
  const format = (n) => (n / 1000).toFixed(2)
  const controller = new AbortController()
  const on = (target, event, fn) =>
    target.addEventListener(event, fn, { signal: controller.signal })
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    preserveDrawingBuffer: true,
  })
  let prog,
    paused = false,
    split = false,
    elapsed = 0,
    last,
    request
  const controls = {},
    textures = []
  on($('panoTouch'), 'click', () => {
    edited = !edited
    refresh()
  })
  panel.hidden = false
  for (const el of panel.querySelectorAll('button,select,input')) el.disabled = false
  $('panoError').hidden = true
  $('panoName').textContent = asset.title
  for (const key of ['walkerModes', 'walkerNext', 'walkerPrev']) $(key).hidden = false
  $('panoCompare').textContent = 'Compare lighting'
  $('panoCompare').title = 'Compare the base scene and dynamic lighting'
  document
    .querySelectorAll('#walkerModes button')
    .forEach((button) => on(button, 'click', () => choose(button.dataset.view)))
  {
    for (const [id, delta] of [
      ['walkerPrev', -1],
      ['walkerNext', 1],
    ])
      on($(id), 'click', () => {
        const i = Math.min(frames.length - 1, Math.floor(elapsed / frames[0].ms))
        elapsed = ((i + delta + frames.length) % frames.length) * frames[0].ms
        playback(true)
      })
  }
  $('panoSpecs').textContent =
    asset.size.join(' × ') +
    ' px · 5 layers · ' +
    frames.length +
    ' poses · ' +
    format(duration) +
    ' s'
  canvas.width = asset.size[0]
  canvas.height = asset.size[1]
  player.style.setProperty('--ratio', canvas.width / canvas.height)
  timeline.max = duration
  $('panoSpeed').value = '1'
  layer.replaceChildren(
    ...['Full scene', ...v.layers.map((l) => l.name), 'Rowan', 'Surface map'].map(
      (n) => new Option(n),
    ),
  )
  const settings = [
    ['cam', 'Camera', 0, -100, 100],
    ['lum', 'Lanterns', 108, 0, 180],
    ['reflection', 'Reflections', 100, 0, 100],
    ['fog', 'Mist', 62, 0, 100],
    ['rain', 'Rain', 38, 0, 100],
    ['wind', 'Wind', 33, 0, 100],
  ]
  const inputs = {}
  function set(key, n) {
    const { input, output } = inputs[key]
    input.value = n
    output.value = input.value + ' %'
  }
  $('panoKnobs').replaceChildren(
    ...settings.map(([key, title, value, min, max]) => {
      const label = document.createElement('label'),
        row = document.createElement('span'),
        output = document.createElement('output'),
        input = document.createElement('input')
      row.className = 'between'
      row.append(title, output)
      Object.assign(input, { type: 'range', min, max, id: 'pano-' + key })
      input.setAttribute('aria-label', title)
      inputs[key] = { input, output }
      label.append(row, input)
      set(key, value)
      on(input, 'input', () => {
        if (key === 'cam') auto.checked = false
        set(key, input.value)
        draw()
      })
      return label
    }),
  )
  const value = (k) => +inputs[k].input.value / 100
  function shader(type, src) {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    return s
  }
  const vertex =
    '#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}'
  function texture(unit, img) {
    const tex = gl.createTexture()
    textures.push(tex)
    const target = gl.TEXTURE_2D
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(target, tex)
    for (let p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(target, p, img ? gl.NEAREST : gl.LINEAR)
    for (let p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(target, p, img ? gl.CLAMP_TO_EDGE : gl.REPEAT)
    if (img) gl.texImage2D(target, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
    else {
      let seed = 44111
      let noise = Uint8Array.from({ length: 65536 }, () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        return seed >>> 24
      })
      gl.texImage2D(target, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, noise)
    }
  }

  function attach(type, src) {
    const s = shader(type, src)
    gl.attachShader(prog, s)
    gl.deleteShader(s)
  }
  function init() {
    if (!gl) throw Error('This scene needs WebGL 2. Enable hardware acceleration.')
    prog = gl.createProgram()
    attach(gl.VERTEX_SHADER, vertex)
    attach(gl.FRAGMENT_SHADER, '@@PANORAMA_SHADER@@')
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog))
    gl.useProgram(prog)
    for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i++) {
      let { name } = gl.getActiveUniform(prog, i)
      controls[name] = gl.getUniformLocation(prog, name)
    }
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)

    const images = [...v.layers.map((l) => l.image), config.material, v.image, config.fill]
    ;[
      'horizon',
      'route',
      'pole',
      'oak',
      'garden',
      'material',
      'walker',
      'fillPlate',
      'field',
    ].forEach((name, i) => {
      texture(i, images[i])
      gl.uniform1i(controls[name], i)
    })
    take.texture = textures[6]
    if (take.preview) {
      texture(6, take.preview.image)
      take.preview.texture = textures.at(-1)
    }
    gl.activeTexture(gl.TEXTURE0 + 6)
    gl.uniform2f(controls.size, ...config.dimensions)
    gl.uniform2f(controls.res, canvas.width, canvas.height)
    gl.uniform2f(controls.lamp, ...config.light)
    gl.uniform1f(controls.skyline, config.horizon)
    gl.uniform1f(controls.moon, config.moon)
    gl.viewport(0, 0, canvas.width, canvas.height)
  }
  function draw() {
    const index = Math.min(frames.length - 1, Math.floor(elapsed / frames[0].ms))
    const f = frames[index],
      u = controls
    const camera = auto.checked ? Math.sin((elapsed * 2 * Math.PI) / duration) * 0.88 : value('cam')
    if (auto.checked) set('cam', Math.round(camera * 100))
    gl.uniform1f(u.cam, camera * config.camera)
    gl.uniform1f(u.scale, f.position.scale)
    gl.uniform1f(u.time, elapsed / 1000)
    gl.uniform1f(u.cut, split ? cut.value / 1000 : 0)
    gl.uniform1i(u.layer, layer.selectedIndex)
    for (const [key] of settings) if (key !== 'cam') gl.uniform1f(u[key], value(key))
    gl.uniform2f(u.foot, f.position.x, f.position.y)
    gl.uniform2f(u.pose, f.x, f.y)
    gl.uniform1i(u.detail, mode === 'close' ? 1 : mode === 'sprite' ? 2 : 0)
    {
      const actor = edited && take.preview ? take.preview : take
      const feet = actor.supports?.[index]
      gl.uniform3fv(u.soleL, feet?.[0] ?? [-1, -1, -1])
      gl.uniform3fv(u.soleR, feet?.[1] ?? [-1, -1, -1])
      gl.bindTexture(gl.TEXTURE_2D, actor.texture)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform4f(u.pane, 0, 0, canvas.width, canvas.height)
      gl.uniform2f(u.hand, ...(actor.lights?.[index] ?? f.points.light))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    timeline.value = Math.round(elapsed)
    $('panoClock').textContent = format(elapsed) + ' / ' + format(duration) + ' s'
    $('panoFrame').textContent = 'Pose ' + (index + 1) + ' / ' + frames.length
  }
  function choose(view) {
    mode = view
    split = false
    layer.selectedIndex = 0
    refresh()
  }
  function refresh() {
    $('panoTouch').hidden = !take.preview
    $('panoTouch').setAttribute('aria-pressed', String(edited))
    const [w, h] = mode === 'one' ? asset.size : [420, 660]
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    player.style.setProperty('--ratio', w / h)
    player.dataset.view = mode
    $('panoCompare').hidden = layer.hidden = mode === 'sprite'
    $('panoAuto').disabled = mode === 'sprite'
    document
      .querySelectorAll('#walkerModes button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === mode)))
    $('panoSplit').hidden = !split
    $('panoSeam').style.left = cut.value / 10 + '%'
    $('panoCompare').setAttribute('aria-pressed', String(split))
    $('panoPlay').textContent = paused ? 'Play' : 'Pause'
    $('panoHint').textContent = split
      ? 'Drag the divider to compare lighting at the same instant.'
      : layer.selectedIndex
        ? 'Isolated layer without dynamic lighting.'
        : 'Rowan walks towards the abbey. His lantern lights the path and reflects in the puddles.'
    if (edited) $('panoHint').textContent = 'Previewing the saved Aseprite edit.'
    for (const [key] of settings)
      inputs[key].input.disabled = mode === 'sprite' || (key !== 'cam' && layer.selectedIndex !== 0)
    draw()
  }
  function tick(now) {
    if (last != null && now - last < 1000 / 40) {
      request = requestAnimationFrame(tick)
      return
    }
    if (!paused && !document.hidden && last != null) {
      elapsed = (elapsed + Math.min(500, now - last) * Number($('panoSpeed').value)) % duration
      draw()
    }
    last = now
    if (!paused) request = requestAnimationFrame(tick)
  }
  function playback(stop) {
    cancelAnimationFrame(request)
    paused = stop
    last = null
    refresh()
    if (!paused) request = requestAnimationFrame(tick)
  }
  function reset() {
    auto.checked = true
    cut.value = 500
    layer.selectedIndex = 0
    split = false
    elapsed = 0
    $('panoSpeed').value = '1'
    for (const [key, , n] of settings) set(key, n)
    refresh()
  }
  function close() {
    controller.abort()
    cancelAnimationFrame(request)
    if (document.fullscreenElement === player) document.exitFullscreen()
    player.classList.remove('panoBig')
    for (const tex of textures) gl.deleteTexture(tex)
    if (prog) {
      gl.useProgram(null)
      gl.deleteProgram(prog)
    }
    panel.hidden = true
  }
  try {
    init()
  } catch (e) {
    $('panoError').textContent = e.message
    $('panoError').hidden = false
    for (const el of panel.querySelectorAll('button,select,input')) el.disabled = true
    return close
  }
  on($('panoCompare'), 'click', () => {
    layer.selectedIndex = 0
    split = !split
    refresh()
  })
  on(cut, 'input', refresh)
  on(layer, 'change', () => {
    split = false
    refresh()
  })
  on(auto, 'change', draw)
  on($('panoPlay'), 'click', () => playback(!paused))
  on($('panoStart'), 'click', () => {
    elapsed = 0
    draw()
  })
  on(timeline, 'input', () => {
    elapsed = +timeline.value
    playback(true)
  })
  on($('panoReset'), 'click', reset)
  on($('panoSave'), 'click', () => {
    const a = document.createElement('a')
    a.href = canvas.toDataURL()
    a.download =
      [
        asset.id,
        ...(edited && !$('panoTouch').hidden ? ['edit'] : []),
        mode,
        split ? 'comparison' : layer.selectedIndex ? 'layer-' + layer.selectedIndex : 'surfaces',
        Math.round(elapsed),
      ].join('-') + '.png'
    a.click()
  })
  on($('panoExit'), 'click', () => $('panoFull').click())
  on($('panoFull'), 'click', async () => {
    if (document.fullscreenElement === player) return document.exitFullscreen()
    if (player.classList.contains('panoBig')) return player.classList.remove('panoBig')
    try {
      await player.requestFullscreen()
    } catch {
      player.classList.add('panoBig')
    }
  })
  on(document, 'keydown', (e) => {
    if (e.key === 'Escape') player.classList.remove('panoBig')
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.matches('select,input,button') || e.repeat)
      return
    if (['ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault()
      $(e.code === 'ArrowLeft' ? 'walkerPrev' : 'walkerNext').click()
    }
    if (e.code === 'Space') {
      e.preventDefault()
      playback(!paused)
    }
    if (e.code === 'KeyF') $('panoFull').click()
  })
  on(document, 'visibilitychange', () => {
    last = null
  })
  reset()
  playback(false)
  return close
}
