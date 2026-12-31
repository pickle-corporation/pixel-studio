function showCharacter(asset) {
  const {
    rig,
    variants,
    size: [w, h],
  } = asset
  const directions = { s: 'S', se: 'SE', e: 'E', ne: 'NE', n: 'N', nw: 'NW', w: 'W', sw: 'SW' }
  const names = {
    leftFoot: 'Left foot',
    rightFoot: 'Right foot',
    leftHand: 'Left hand',
    rightHand: 'Right hand',
    caseCenter: 'Briefcase',
    glassCenter: 'Magnifier',
    nose: 'Gaze',
    fedora: 'Hat',
    head: 'Head',
    chest: 'Torso',
    pelvis: 'Hips',
    hem: 'Coat hem',
  }
  const footName = { leftFoot: 'L', rightFoot: 'R' }
  let action = rig.actions.find((a) => a.id === 'walk') ?? rig.actions[0],
    direction = 'se',
    index = 0,
    timer
  let running = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const look = () => variants[$('gear').selectedIndex]
  const getClip = (v = look(), d = direction) =>
    v.clips.find((c) => c.action === action.id && c.direction === d)
  const activeClip = () => getClip()
  const pressed = (el, on) => el.setAttribute('aria-pressed', on)
  const buffer = scratch(),
    mask = scratch()
  for (const c of [buffer, mask]) {
    c.canvas.width = w
    c.canvas.height = h
  }
  const scale = 8
  const [sprite, diagram] = ['figure', 'bones'].map((id) => {
    const canvas = $(id)
    canvas.width = w * scale
    canvas.height = h * scale
    const ctx = canvas.getContext('2d')
    ctx.scale(scale, scale)
    ctx.imageSmoothingEnabled = false
    return ctx
  })
  $('character').hidden = false
  $('rigName').textContent = asset.title
  $('rigSize').textContent =
    w + ' × ' + h + ' px  ·  ' + variants[0].clips.length + ' clips  ·  8 directions'
  options('gear', variants)
  $('rightView').replaceChildren(
    new Option('Skeleton', 'rig'),
    ...variants.map((v, i) => new Option(v.title, i)),
  )
  const sockets = new Set(
    variants.flatMap((v) => v.clips.flatMap((c) => c.frames.flatMap((f) => Object.keys(f.points)))),
  )
  $('socket').replaceChildren(
    new Option('Pivot', ''),
    ...[...sockets].map((k) => new Option(names[k] || k, k)),
  )
  if (sockets.has('rightHand')) $('socket').value = 'rightHand'
  function buttons(id, list, label, click) {
    $(id).replaceChildren(
      ...list.map((item, i) => {
        const b = document.createElement('button')
        b.textContent = label(item, i)
        b.onclick = () => click(item, i)
        return b
      }),
    )
    return Array.from($(id).children)
  }
  const actions = buttons(
    'actions',
    rig.actions,
    (a) => a.title,
    (a) => {
      action = a
      index = 0
      running = !matchMedia('(prefers-reduced-motion: reduce)').matches
      update()
    },
  )
  const faces = buttons(
    'facings',
    Object.keys(directions),
    (d) => directions[d],
    (d) => {
      direction = d
      update()
    },
  )
  const thumbs = faces.map((button, i) => {
    const thumb = document.createElement('canvas')
    thumb.width = w
    thumb.height = h
    button.prepend(thumb)
    return { ctx: thumb.getContext('2d'), d: Object.keys(directions)[i] }
  })
  const inputs = rig.layers.map((l) => {
    const label = document.createElement('label'),
      input = document.createElement('input')
    input.type = 'checkbox'
    input.checked = true
    input.onchange = paint
    label.append(input, l.title)
    return label
  })
  $('parts').replaceChildren(...inputs)
  $('resetLayers').onclick = () => {
    for (const l of inputs) l.firstChild.checked = true
    paint()
  }
  function frameImage(v, f) {
    buffer.clearRect(0, 0, w, h)
    buffer.drawImage(v.image, f.x, f.y, w, h, 0, 0, w, h)
    const visible = inputs.map((l) => l.firstChild.checked)
    if (!visible.every(Boolean)) {
      mask.clearRect(0, 0, w, h)
      mask.drawImage(v.parts, f.x, f.y, w, h, 0, 0, w, h)
      const ids = mask.getImageData(0, 0, w, h).data
      const data = buffer.getImageData(0, 0, w, h)
      for (let i = 0; i < ids.length; i += 4) if (!visible[ids[i] - 1]) data.data[i + 3] = 0
      buffer.putImageData(data, 0, 0)
    }
    return buffer.canvas
  }
  function bones(c, f) {
    c.lineWidth = 0.32
    c.strokeStyle = '#99e7db'
    for (const chain of rig.chains) {
      c.beginPath()
      for (const key of chain) if (f.points[key]) c.lineTo(...f.points[key])
      c.stroke()
    }
    function dot([x, y], radius, color) {
      c.beginPath()
      c.arc(x, y, radius, 0, 2 * Math.PI)
      c.fillStyle = color
      c.fill()
      c.strokeStyle = '#0a1a24'
      c.lineWidth = 0.2
      c.stroke()
    }
    for (const p of Object.values(f.points)) dot(p, 0.58, '#b3ffea')
    const key = $('socket').value,
      point = key ? f.points[key] : f.pivot
    dot(f.pivot, 0.8, '#ffd292')
    for (const contact of f.contacts) dot(f.points[contact], 1, '#ff838a')
    if (point) {
      c.beginPath()
      c.arc(...point, 1.65, 0, Math.PI * 2)
      c.strokeStyle = '#ffcf83'
      c.lineWidth = 0.38
      c.stroke()
    }
    $('xyz').textContent = point
      ? 'X ' +
        point[0].toFixed(1) +
        '  Y ' +
        point[1].toFixed(1) +
        (key ? '  Z ' + f.depth[key].toFixed(1) : '')
      : 'Missing from this pose'
  }
  function paint() {
    const v = look(),
      clip = activeClip(),
      f = clip.frames[index]
    const right = $('rightView').value,
      rigView = right === 'rig'
    $('readout').hidden = !rigView
    const other = rigView ? v : variants[Number(right)]
    inputs.forEach((l, i) => {
      const key = rig.layers[i].id
      l.firstChild.disabled = v.remove.includes(key) && other.remove.includes(key)
    })
    $('compareName').textContent = rigView ? 'Skeleton' : other.title
    $('look').textContent = v.title + ' · ' + directions[direction]
    for (const [ctx, model] of [
      [sprite, v],
      [diagram, other],
    ]) {
      const pose = getClip(model).frames[index]
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = '#06122070'
      ctx.beginPath()
      ctx.ellipse(...pose.pivot, w * 0.21, h * 0.047, 0, 0, 2 * Math.PI)
      ctx.fill()
      const overlay = ctx === diagram && rigView
      ctx.globalAlpha = overlay ? 0.46 : 1
      ctx.drawImage(frameImage(model, pose), 0, 0)
      ctx.globalAlpha = 1
      if (overlay) bones(ctx, pose)
    }
    thumbs.forEach(({ ctx, d }, i) => {
      const seq = getClip(v, d).frames
      const pose = seq[Math.min(index, seq.length - 1)]
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(frameImage(v, pose), 0, 0)
      pressed(faces[i], direction === d)
    })
    $('rigPlay').textContent = running ? 'Ⅱ' : '▶'
    $('poseTime').textContent = index + 1 + ' / ' + clip.frames.length + ' · ' + f.ms + ' ms'
    $('foot').textContent = 'Contact ' + (f.contacts.map((k) => footName[k] || k).join(' + ') || '—')
    $('foot').title =
      'Maximum anchor drift during contact in this clip · ' + clip.maxContactDriftPx + ' px'
    $('event').textContent = f.events.join(' · ') || '—'
    Array.from($('strip').children).forEach((button, i) => pressed(button, i === index))
  }
  function play() {
    clearTimeout(timer)
    paint()
    if (!running) return
    const { frames, loop } = activeClip()
    timer = setTimeout(
      () => {
        if (!document.hidden) {
          if (index + 1 === frames.length && !loop) running = false
          else index = (index + 1) % frames.length
        }
        play()
      },
      frames[index].ms / Number($('speed').value),
    )
  }
  function seek(i) {
    running = false
    const n = activeClip().frames.length
    index = (i + n) % n
    play()
  }
  function update() {
    const { frames } = activeClip()
    index = Math.min(index, frames.length - 1)
    actions.forEach((b, i) => pressed(b, action === rig.actions[i]))
    const strip = buttons(
      'strip',
      frames,
      (_, i) => i + 1,
      (_, i) => seek(i),
    )
    strip.forEach((button, i) => {
      button.dataset.event = !!frames[i].events.length
      button.title = [frames[i].ms + ' ms', ...frames[i].events].join(' · ')
    })
    play()
  }
  $('gear').onchange = update
  $('rightView').onchange = $('socket').onchange = paint
  $('speed').onchange = play
  $('rigBack').onclick = () => seek(index - 1)
  $('rigNext').onclick = () => seek(index + 1)
  $('rigPlay').onclick = () => {
    const clip = activeClip()
    if (!running && !clip.loop && index === clip.frames.length - 1) index = 0
    running = !running
    play()
  }
  function keyboard(e) {
    if (e.target.matches('input,select') || e.ctrlKey || e.altKey || e.metaKey) return
    if (e.code === 'Space') {
      e.preventDefault()
      $('rigPlay').click()
    }
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      e.preventDefault()
      seek(index + (e.code === 'ArrowLeft' ? -1 : 1))
    }
  }
  document.addEventListener('keydown', keyboard)
  update()
  return () => {
    clearTimeout(timer)
    document.removeEventListener('keydown', keyboard)
    $('character').hidden = true
  }
}
