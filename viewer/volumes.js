function showVolume(asset) {
  const { model, materials, engine } = asset.volume
  const { size, parts, steps, origin } = model,
    max = steps.at(-1),
    variants = asset.variants
  const live = engine === 'spritekiln' ? null : volumeRuntime(plyEngine, model, materials)
  const panel = $('volumeLab'),
    views = $('volViews'),
    strip = $('volStrip'),
    yaw = $('volYaw'),
    lid = $('volAngle'),
    part = $('volPart'),
    output = $('volOutput')
  const labels = {
    Outline: 'Outline',
    Case: 'Body',
    Lock: 'Lock',
    Treasure: 'Treasure',
    Lid: 'Lid',
  }
  const wrap = (n) => ((Math.round(n) % 360) + 360) % 360,
    limit = (n) => Math.max(0, Math.min(max, Math.round(n)))
  const dir = (n) => Math.round(wrap(n) / 45) % 8
  const nearest = (n) =>
    steps.reduce((k, s, i) => (Math.abs(s - n) < Math.abs(steps[k] - n) ? i : k), 0)
  let heading = 45,
    angle = max,
    snap = !live,
    pivot = false,
    spinning = false,
    opening = 0,
    last,
    request
  let stripKey, drag
  const mark = (id, on) => $(id).setAttribute('aria-pressed', String(on))
  const blank = () => {
    const ctx = scratch()
    ctx.canvas.width = ctx.canvas.height = size
    return ctx
  }
  const raw = blank(),
    ids = blank(),
    capture = blank()
  const frame = (v, d, j) => (max ? v.clips[2 + 2 * d].frames[j] : v.clips[0].frames[d])
  function pose(v, h, a) {
    if (v.id !== 'spritekiln' && !snap) {
      const [pixels, mask] = live.draw(h, a, v.id === 'painted')
      return { pixels: new Uint8ClampedArray(pixels.buffer), mask, yaw: h, angle: a }
    }
    const f = frame(v, dir(h), nearest(a))
    for (const [g, img] of [
      [raw, v.image],
      [ids, v.parts],
    ]) {
      g.clearRect(0, 0, size, size)
      g.drawImage(img, f.x, f.y, size, size, 0, 0, size, size)
    }
    const mask = ids.getImageData(0, 0, size, size).data
    return {
      pixels: raw.getImageData(0, 0, size, size).data,
      mask,
      yaw: f.yaw,
      angle: f.angle,
      packed: true,
    }
  }
  function draw(g, v, guide) {
    const p = pose(v, heading, angle)
    const filter = part.selectedIndex - 1
    if (filter >= 0)
      for (let i = 0; i < size * size; i++)
        if (p.mask[p.packed ? 4 * i : i] !== filter) p.pixels.fill(0, 4 * i, 4 * i + 4)
    g.putImageData(new ImageData(p.pixels, size, size), 0, 0)
    if (guide && pivot) {
      g.fillStyle = '#ffcb74'
      const [x, y] = origin
      g.fillRect(x - 4, y, 9, 1)
      g.fillRect(x, y - 4, 1, 9)
    }
    return p
  }
  const thumbs = Array.from({ length: 8 }, (_, d) => {
    const button = document.createElement('button'),
      g = blank()
    button.append(g.canvas, d * 45 + '°')
    button.onclick = () => {
      stop()
      heading = d * 45
      render()
    }
    return { button, g }
  })
  strip.replaceChildren(...thumbs.map((t) => t.button))
  const featured = Math.max(
    0,
    variants.findIndex((v) => v.id === 'painted'),
  )
  const cards = Array.from({ length: Math.min(variants.length, 2) }, (_, i) => {
    const fig = document.createElement('figure'),
      bar = document.createElement('figcaption'),
      pick = document.createElement('select'),
      info = document.createElement('small'),
      g = blank()
    pick.replaceChildren(...variants.map((v) => new Option(v.title, v.id)))
    pick.selectedIndex = i ? (featured === variants.length - 1 ? 0 : variants.length - 1) : featured
    pick.setAttribute('aria-label', i ? 'Right view' : 'Left view')
    pick.disabled = variants.length === 1
    let previous = pick.selectedIndex
    pick.onchange = () => {
      const other = cards[1 - i]
      if (other && other.pick.value === pick.value) other.choose(previous)
      previous = pick.selectedIndex
      output.selectedIndex = pick.selectedIndex
      render()
    }
    bar.append(pick, info)
    fig.append(bar, g.canvas)
    g.canvas.setAttribute('aria-label', 'Drag to rotate or open')
    g.canvas.onpointerdown = (e) => {
      if (drag || e.button !== 0) return
      stop()
      render()
      g.canvas.setPointerCapture(e.pointerId)
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        h: heading,
        a: angle,
        s: Math.max(150, g.canvas.getBoundingClientRect().width),
      }
    }
    g.canvas.onpointermove = (e) => {
      if (e.pointerId !== drag?.id) return
      heading = wrap(drag.h + ((e.clientX - drag.x) * 360) / drag.s)
      angle = limit(drag.a + ((drag.y - e.clientY) * max * 2) / drag.s)
      render()
    }
    g.canvas.onlostpointercapture = () => {
      drag = null
    }
    return {
      fig,
      pick,
      info,
      g,
      choose(index) {
        previous = pick.selectedIndex = index
      },
    }
  })
  views.replaceChildren(...cards.map((c) => c.fig))
  function render() {
    const d = dir(heading),
      j = nearest(angle)
    yaw.value = snap ? d : heading
    lid.value = snap ? j : angle
    $('volDegrees').textContent = (snap ? 45 * d : heading) + '°'
    $('volOpening').textContent = (snap ? steps[j] : angle) + '°'
    for (const { pick, info, g } of cards) {
      const p = draw(g, variants[pick.selectedIndex], true)
      info.textContent = p.yaw + '°' + (max ? ' · ' + p.angle + '°' : '')
    }
    const v = variants[output.selectedIndex]
    const key = v.id + '-' + j
    thumbs.forEach(({ button, g }, i) => {
      button.setAttribute('aria-pressed', String(i === d))
      if (key === stripKey) return
      const f = frame(v, i, j)
      g.clearRect(0, 0, size, size)
      g.drawImage(v.image, f.x, f.y, size, size, 0, 0, size, size)
    })
    stripKey = key
    $('volSpin').textContent = spinning ? 'Pause' : 'Rotate'
    $('volOpen').textContent = opening
      ? 'Pause'
      : (snap ? steps[j] : angle) >= max
        ? 'Close'
        : 'Open'
    mark('volSnap', snap)
    mark('volPivot', pivot)
    mark('volSpin', spinning)
    mark('volOpen', !!opening)
  }
  function mode() {
    yaw.max = snap ? 7 : 359
    lid.max = snap ? steps.length - 1 : max
    $('volHint').textContent = snap
      ? 'All views follow the atlas poses.'
      : 'Drag horizontally to rotate' + (max ? ', vertically to open.' : '.')
    render()
  }
  function stop() {
    spinning = false
    opening = 0
    cancelAnimationFrame(request)
  }
  function play(turn) {
    const was = turn ? spinning : opening
    stop()
    if (was) {
      render()
      return
    }
    const start = snap ? dir(heading) * 45 : heading,
      from = snap ? steps[nearest(angle)] : angle
    if (turn) spinning = true
    else opening = from === max ? -1 : 1
    const lower = steps.findLastIndex((n) => n <= from)
    const initial = lower + (from - steps[lower]) / ((steps[lower + 1] ?? from + 1) - steps[lower])
    const time = (ms) => (snap ? Math.floor(elapsed / ms) : elapsed / ms)
    let elapsed = 0
    last = performance.now()
    function tick(now) {
      elapsed += Math.max(0, Math.min(120, now - last)) * Number($('volSpeed').value)
      last = now
      if (turn) heading = wrap(start + time(240) * 45)
      else {
        const phase = Math.min(steps.length - 1, Math.max(0, initial + opening * time(80)))
        const idx = Math.floor(phase),
          fraction = phase - idx
        const target = steps[idx] + ((steps[idx + 1] ?? steps[idx]) - steps[idx]) * fraction
        angle = limit(target)
        if ((opening === 1 && phase === steps.length - 1) || (opening === -1 && phase === 0))
          opening = 0
      }
      render()
      if (spinning || opening) request = requestAnimationFrame(tick)
    }
    render()
    request = requestAnimationFrame(tick)
  }
  function reset() {
    stop()
    heading = 45
    angle = max
    part.selectedIndex = 0
    pivot = false
    snap = !live
    mode()
  }
  panel.hidden = false
  $('volName').textContent = asset.title
  $('volSpecs').textContent =
    size +
    ' × ' +
    size +
    ' px · 8 directions · ' +
    steps.length * 8 +
    ' poses · ' +
    variants[0].clips.length +
    ' clips'
  $('volSnap').disabled = !live
  $('volHinge').hidden = !max
  $('volBg').onchange = () => (views.className = $('volBg').value)
  $('volBg').onchange()
  $('volSpin').onclick = () => play(true)
  $('volOpen').onclick = () => play(false)
  $('volReset').onclick = reset
  $('volPivot').onclick = () => {
    pivot = !pivot
    render()
  }
  $('volSnap').onclick = () => {
    stop()
    heading = dir(heading) * 45
    angle = steps[nearest(angle)]
    snap = !snap
    mode()
  }
  yaw.oninput = () => {
    stop()
    heading = +yaw.value * (snap ? 45 : 1)
    render()
  }
  lid.oninput = () => {
    stop()
    angle = snap ? steps[+lid.value] : +lid.value
    render()
  }
  part.replaceChildren(
    new Option('All parts'),
    ...['Outline', ...parts].map((p) => new Option(labels[p] || p)),
  )
  part.onchange = render
  options('volOutput', variants)
  output.selectedIndex = featured
  output.onchange = render
  $('volSave').onclick = () => {
    const v = variants[output.selectedIndex],
      p = draw(capture, v, false)
    const a = document.createElement('a')
    a.href = capture.canvas.toDataURL()
    a.download = [asset.id, v.title.toLowerCase(), p.yaw, p.angle].join('-') + '.png'
    a.click()
  }
  reset()
  return () => {
    stop()
    panel.hidden = true
    views.replaceChildren()
    strip.replaceChildren()
  }
}
