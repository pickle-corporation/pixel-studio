function showAssembly(asset) {
  const {
    size: [w, h],
    assembly: { controls, initial, pivot, mode },
    variants,
  } = asset
  const volume = variants.find((v) => v.id === 'volume')
  const swing = volume?.transitions[0]
  const bit = swing ? 1 << controls.findIndex((c) => c.id === swing.control) : 0
  const clip = (v, id) => v.clips.find((c) => c.id === id)
  const last = swing ? clip(volume, swing.clip).frames.length - 1 : 0
  const inside = volume && clip(volume, 'inside')
  const pressed = (el, on) => el.setAttribute('aria-pressed', String(on))
  const label = { layers: 'Layers', volume: 'Volume', both: 'Both' }
  let selected = mode,
    bits = initial,
    step = bits & bit ? last : 0,
    cut = false,
    grid = false,
    diff = false,
    native = false,
    timer
  $('assembly').hidden = false
  $('shopName').textContent = asset.title
  $('shopSize').textContent =
    w + ' × ' + h + ' px  ·  ' + 2 ** controls.length + ' states  ·  pivot ' + pivot.join(', ')
  $('degrees').max = last
  function button(host, text, fn) {
    const el = document.createElement('button')
    el.textContent = text
    el.onclick = fn
    host.append(el)
    return el
  }
  function makePlate(v) {
    const el = document.createElement('section')
    el.className = 'plate'
    el.dataset.view = v.id
    el.innerHTML =
      '<div class="between"><strong></strong><small></small></div><div class="shopView"><canvas></canvas></div><details><summary></summary><div></div></details>'
    el.querySelector('strong').append(v.title)
    const count = el.querySelector('small')
    const list = el.querySelector('details div')
    const toggles = v.layers.map((l) => {
      const row = document.createElement('label')
      const input = document.createElement('input')
      input.type = 'checkbox'
      input.checked = true
      input.onchange = paint
      row.append(input, l.title)
      list.append(row)
      return input
    })
    const canvas = el.querySelector('canvas'),
      ctx = canvas.getContext('2d', { willReadFrequently: true })
    canvas.width = w
    canvas.height = h
    canvas.setAttribute('aria-label', asset.title + ' · ' + v.title)
    return { el, v, ctx, toggles, count }
  }
  const plates = variants.map(makePlate)
  $('plates').replaceChildren(...plates.map((p) => p.el))
  $('shopModes').replaceChildren()
  $('shopModes').hidden = mode !== 'both'
  const choices = ['layers', 'volume', 'both'].map((key) =>
    button($('shopModes'), label[key], () => {
      selected = key
      if (key === 'layers') {
        cut = false
        stop()
      }
      paint()
    }),
  )
  $('switches').replaceChildren()
  const switches = controls.map((c, i) => {
    const el = document.createElement('div'),
      options = document.createElement('span')
    el.append(c.title, options)
    $('switches').append(el)
    const mask = 1 << i
    return [c.off, c.on].map((text, j) =>
      button(options, text, () => {
        cut = false
        if (mask === bit) move(Boolean(j))
        else {
          bits = j ? bits | mask : bits & ~mask
          paint()
        }
      }),
    )
  })
  function getPose(v) {
    if (v.id === 'volume') {
      if (cut) return inside.frames[0]
      if (swing) {
        const t = v.transitions.find((s) => s.from === (bits & ~bit))
        return clip(v, t.clip).frames[step]
      }
    }
    return v.clips[bits].frames[0]
  }
  function renderPlate({ el, v, ctx, toggles, count }) {
    el.hidden = selected !== 'both' && v.id !== selected
    if (el.hidden) return
    const f = getPose(v)
    const viewport = ctx.canvas.parentElement
    const fit = Math.min(viewport.clientWidth / w, viewport.clientHeight / h)
    const scale = native ? 1 : fit >= 2 ? Math.floor(fit) : fit
    ctx.canvas.style.width = Math.round(w * scale) + 'px'
    ctx.canvas.style.height = Math.round(h * scale) + 'px'
    const visible = toggles.filter((t) => t.checked).length
    el.querySelector('summary').textContent =
      'Visible layers · ' + visible + ' / ' + toggles.length
    ctx.clearRect(0, 0, w, h)
    if (diff) {
      const base = v.clips[initial].frames[0]
      ctx.drawImage(v.image, base.x, base.y, w, h, 0, 0, w, h)
    }
    const ref = diff ? ctx.getImageData(0, 0, w, h).data : null
    ctx.clearRect(0, 0, w, h)
    v.layers.forEach((l, i) => {
      if (toggles[i].checked) ctx.drawImage(l.image, f.x, f.y, w, h, 0, 0, w, h)
    })
    if (diff) {
      const out = ctx.getImageData(0, 0, w, h)
      const before = new Uint32Array(ref.buffer),
        after = new Uint32Array(out.data.buffer)
      let changes = 0
      for (let j = 0; j < before.length; j++) {
        if (before[j] !== after[j]) {
          out.data.set([255, 106, 144, 255], j * 4)
          changes++
        } else out.data[4 * j + 3] *= 0.38
      }
      ctx.putImageData(out, 0, 0)
      count.textContent = fmt.format(changes) + ' changed pixels'
    } else
      count.textContent =
        cut && v.id === 'volume'
          ? 'Interior'
          : v.checks.length === 1
            ? '1 verified transition'
            : v.checks.length + ' verified transitions'
    if (grid) {
      const [x, y] = asset.assembly.gridOrigin ?? pivot
      ctx.save()
      ctx.globalCompositeOperation = 'destination-over'
      ctx.strokeStyle = '#90e6ca55'
      ctx.lineWidth = 0.5
      for (let i = -h - w; i < h + w; i += w >= 128 ? 16 : 8)
        for (const sign of [-1, 1]) {
          ctx.beginPath()
          ctx.moveTo(0, y + i - (sign * x) / 2)
          ctx.lineTo(w, y + i + (sign * (w - x)) / 2)
          ctx.stroke()
        }
      ctx.restore()
      ctx.fillStyle = '#ffcd75'
      ctx.fillRect(pivot[0] - 3, pivot[1], 7, 1)
      ctx.fillRect(pivot[0], pivot[1] - 3, 1, 7)
    }
  }
  function paint() {
    $('plates').classList.toggle('solo', selected !== 'both')
    choices.forEach((b, i) => pressed(b, ['layers', 'volume', 'both'][i] === selected))
    switches.forEach((pair, i) =>
      pair.forEach((b, j) => pressed(b, Number(!!(bits & (1 << i))) === j)),
    )
    $('hinge').hidden = !swing || selected === 'layers'
    $('sectionView').hidden = !inside || selected === 'layers'
    $('degrees').value = step
    $('degrees').disabled = $('swing').disabled = cut
    if (swing && !cut) $('angle').textContent = getPose(volume).angle + '°'
    pressed($('sectionView'), cut)
    pressed($('shopDiff'), diff)
    pressed($('shopGrid'), grid)
    pressed($('shopScale'), native)
    plates.forEach(renderPlate)
    const note = $('shopNote')
    note.classList.toggle('warn', diff || cut)
    note.textContent = diff
      ? 'Pink highlights changes from the initial state, including hidden layers.'
      : cut
        ? 'The cutaway reveals parts behind the facade.'
        : grid
          ? 'The gold cross marks the pivot. Use the grid to check slopes and ground contact.'
          : swing && selected === 'both'
            ? 'The door rotates through ' +
              (last + 1) +
              ' poses. Other parts stay in place.'
            : selected === 'layers'
              ? 'Hiding a drawn layer reveals only what was painted underneath.'
              : 'Each control changes its linked parts.'
  }
  function stop() {
    clearTimeout(timer)
    step = bits & bit ? last : 0
  }
  function move(open) {
    clearTimeout(timer)
    const target = open ? last : 0
    bits = open ? bits | bit : bits & ~bit
    if (selected === 'layers' || matchMedia('(prefers-reduced-motion: reduce)').matches)
      step = target
    function advance() {
      paint()
      if (step !== target)
        timer = setTimeout(() => {
          step += Math.sign(target - step)
          advance()
        }, getPose(volume).ms)
    }
    advance()
  }
  $('degrees').oninput = () => {
    clearTimeout(timer)
    step = Number($('degrees').value)
    bits = step >= last / 2 ? bits | bit : bits & ~bit
    paint()
  }
  $('swing').onclick = () => move(!(bits & bit))
  $('sectionView').onclick = () => {
    stop()
    cut = !cut
    paint()
  }
  $('shopGrid').onclick = () => {
    grid = !grid
    paint()
  }
  $('shopScale').onclick = () => {
    native = !native
    paint()
  }
  $('shopDiff').onclick = () => {
    diff = !diff
    paint()
  }
  $('shopReset').onclick = () => {
    bits = initial
    selected = mode
    cut = diff = grid = native = false
    stop()
    for (const p of plates) {
      for (const input of p.toggles) input.checked = true
      p.el.querySelector('details').open = false
    }
    paint()
  }
  paint()
  const observer = new ResizeObserver(paint)
  for (const p of plates) observer.observe(p.ctx.canvas.parentElement)
  return () => {
    stop()
    observer.disconnect()
    $('assembly').hidden = true
  }
}
