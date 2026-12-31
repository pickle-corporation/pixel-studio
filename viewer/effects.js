const effectOptions = new WeakMap()
let dockImage
function showEffects(asset, pinned = null, autoplay = false) {
  const panel = $('fx'),
    views = $('fxViews'),
    seek = $('fxSeek'),
    note = $('fxNote')
  const d = effects.definitions.find((item) => item.key.toLowerCase() === asset.effect.preset)
  const fields = {
    color: $('fxColor'),
    power: $('fxPower'),
    ms: $('fxMs'),
    scale: $('fxScale'),
    seed: $('fxSeed'),
  }
  const browsing = asset.catalogItem === true
  const variants = pinned
    ? [{ id: 'reference', title: 'A · ' + pinned.title }, ...asset.variants]
    : asset.variants
  const cards = variants.map((v) => {
    const fig = document.createElement('figure'),
      caption = document.createElement('figcaption'),
      canvas = document.createElement('canvas')
    caption.textContent =
      browsing && v.id !== 'reference' ? (pinned ? 'B · ' : '') + asset.title : v.title
    fig.append(caption, canvas)
    if (variants.length > 1) {
      canvas.tabIndex = 0
      canvas.setAttribute('role', 'button')
      canvas.setAttribute('aria-label', 'Zoom in or out ' + v.title)
      canvas.onclick = () => {
        const solo = views.classList.toggle('solo')
        cards.forEach((c) => (c.fig.hidden = solo && c.fig !== fig))
      }
      canvas.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          canvas.click()
        }
      }
    } else canvas.style.cursor = 'default'
    return { fig, canvas, ctx: canvas.getContext('2d'), engine: v.id, temp: scratch() }
  })
  panel.hidden = false
  views.replaceChildren(...cards.map((c) => c.fig))
  views.classList.remove('solo')
  $('fxTitle').textContent = asset.title
  $('fxBg').querySelector('[value=dock]').disabled = !project.effectBackdrop
  options('fxEngine', asset.variants)
  $('fxEngine').hidden = browsing
  $('fxMs').min = Math.max(240, d.n)
  $('fxColor').title = d.catalog ? 'White restores the original palette' : 'Primary color'
  seek.max = d.n
  let frame = d.best,
    elapsed = 0,
    request,
    last,
    playing = false,
    closed = false
  const mainCard = cards.at(-1)
  function paint() {
    const bg = $('fxBg').value
    views.classList.toggle('grid', bg === 'grid')
    seek.value = frame + 1
    $('fxNumber').textContent = frame + 1 + ' / ' + d.n
    for (const { ctx: g, seq, temp, engine } of cards) {
      const base = engine === 'reference' ? seq : d
      const step =
        engine === 'reference' ? Math.round((frame * (seq.n - 1)) / Math.max(1, d.n - 1)) : frame
      const { x, y, w, h } = seq
      const { width, height } = g.canvas
      const px = Math.max(x, base.x),
        py = Math.max(y, base.y)
      g.clearRect(0, 0, width, height)
      g.imageSmoothingEnabled = false
      if (bg === 'dock' && dockImage?.naturalWidth) {
        const sw = dockImage.width,
          sh = dockImage.height
        const scale = Math.min(1, sw / width, sh / height)
        g.drawImage(
          dockImage,
          Math.round(Math.max(0, Math.min(sw - width * scale, sw * 0.45 - px * scale))),
          Math.round(Math.max(0, Math.min(sh - height * scale, sh * 0.504 - py * scale))),
          width * scale,
          height * scale,
          0,
          0,
          width,
          height,
        )
      }
      temp.putImageData(new ImageData(seq.frames[step], w, h), 0, 0)
      g.drawImage(temp.canvas, px - x, py - y)
      if ($('fxPivot').getAttribute('aria-pressed') === 'true') {
        g.fillStyle = '#ffcb6b'
        g.fillRect(px - 5, py, 11, 1)
        g.fillRect(px, py - 5, 1, 11)
      }
    }
  }
  function update() {
    const settings = Object.fromEntries(
      Object.entries(fields).map(([k, el]) => [k, k === 'color' ? el.value : el.valueAsNumber]),
    )
    if (!fields.seed.checkValidity()) {
      fields.seed.reportValidity()
      return
    }
    const previous = effectOptions.get(asset)
    const sequences = cards.map(({ engine, seq }) => {
      if (engine === 'reference') return pinned
      if (seq && ['seed', 'power', 'scale', 'color'].every((k) => previous[k] === settings[k])) {
        const stops = Array.from({ length: d.n + 1 }, (_, i) => Math.round((i * settings.ms) / d.n))
        return { ...seq, settings, ms: settings.ms, stops }
      }
      return effects.generate(engine, d.index, settings)
    })
    effectOptions.set(asset, settings)
    cards.forEach((card, i) => {
      card.seq = sequences[i]
      const base = card.engine === 'reference' ? card.seq : d
      card.canvas.width = Math.max(base.w, card.seq.w)
      card.canvas.height = Math.max(base.h, card.seq.h)
      card.temp.canvas.width = card.seq.w
      card.temp.canvas.height = card.seq.h
    })
    const s = mainCard.seq
    elapsed = s.stops[frame]
    last = performance.now()
    $('fxInfo').textContent =
      s.w + ' × ' + s.h + ' px · ' + s.n + ' frames · ' + (d.loop ? 'Loop' : 'One-shot')
    note.textContent = browsing
      ? pinned
        ? 'Settings and export apply to B. Both effects play in sync.'
        : 'Pin this effect to compare it with another.'
      : cards.length === 1
        ? 'Looping preview. Exports have a transparent background.'
        : 'Select an effect to enlarge it. Exports have a transparent background.'
    paint()
  }
  function sync(settings) {
    for (const [k, el] of Object.entries(fields)) {
      el.value = settings[k]
      el.onchange = update
      if (el.type === 'range') {
        el.oninput = () =>
          (el.previousElementSibling.textContent =
            k === 'ms' ? (+el.value / 1000).toLocaleString('en-US') + ' s' : el.value + ' %')
        el.oninput()
      }
    }
    update()
  }
  function tick(t) {
    const seq = mainCard.seq
    elapsed = (elapsed + Math.min(200, Math.max(0, t - last)) * Number($('fxSpeed').value)) % seq.ms
    last = t
    const next = effects.indexAt(seq, elapsed)
    if (next !== frame) {
      frame = next
      paint()
    }
    request = requestAnimationFrame(tick)
  }
  function play(value) {
    playing = value
    cancelAnimationFrame(request)
    $('fxPlay').textContent = value ? 'Pause' : 'Play'
    last = performance.now()
    if (value) request = requestAnimationFrame(tick)
  }
  function jump(i) {
    play(false)
    frame = (i + d.n) % d.n
    elapsed = mainCard.seq.stops[frame]
    paint()
  }
  $('fxPlay').onclick = () => play(!playing)
  $('fxPrev').onclick = () => jump(frame - 1)
  $('fxNext').onclick = () => jump(frame + 1)
  $('fxPivot').onclick = (e) => {
    e.target.setAttribute('aria-pressed', e.target.getAttribute('aria-pressed') !== 'true')
    paint()
  }
  seek.oninput = () => jump(+seek.value - 1)
  $('fxBg').onchange = paint
  $('fxReset').onclick = () => {
    frame = d.best
    sync(asset.effect.settings)
  }
  $('fxSave').onclick = async () => {
    if (!fields.seed.reportValidity()) return
    if (browsing) play(false)
    const s = browsing ? mainCard.seq : cards[$('fxEngine').selectedIndex].seq
    const format = $('fxFormat').value
    const name =
      format === 'json' && browsing
        ? asset.id
        : asset.id + '-' + (s.engine === 'studio' ? 'studio' : 'catalog')
    $('fxSave').disabled = true
    note.textContent = 'Preparing file…'
    try {
      let blob
      if (format === 'aseprite') {
        const writer = animationDocument(s)
        let step = writer.next()
        while (!step.done && !closed) step = writer.next(await deflateEffect(step.value))
        if (closed) return
        blob = new Blob([step.value], { type: 'application/octet-stream' })
      } else if (format === 'json') {
        const doc = {
          id: asset.id,
          title: asset.title,
          kind: 'effects',
          size: [d.w, d.h],
          effect: { preset: asset.effect.preset, engine: s.engine, settings: s.settings },
        }
        blob = new Blob([JSON.stringify(doc, null, 2) + '\n'], { type: 'application/json' })
      } else blob = await effectPNG(effects.atlas(s))
      if (closed) return
      const a = document.createElement('a')
      a.download = name + '.' + format
      a.href = URL.createObjectURL(blob)
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 30000)
      note.textContent = 'File ready · ' + a.download
    } catch (e) {
      if (!closed) note.textContent = 'Export failed · ' + e.message
    } finally {
      if (!closed) $('fxSave').disabled = false
    }
  }
  $('fxSave').disabled = false
  sync(effectOptions.get(asset) ?? asset.effect.settings)
  play(autoplay && !matchMedia('(prefers-reduced-motion: reduce)').matches)
  if (project.effectBackdrop) {
    if (!dockImage) {
      dockImage = new Image()
      dockImage.src = 'data:image/png;base64,' + project.effectBackdrop
    }
    dockImage.onload = paint
  }
  return () => {
    closed = true
    cancelAnimationFrame(request)
    panel.hidden = true
    if (dockImage) dockImage.onload = null
  }
}

async function deflateEffect(raw) {
  const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

// Bypass canvas premultiplication when exporting soft edges.
async function effectPNG({ width, height, pixels }) {
  const chunk = (type, bytes) => {
    const data = new Uint8Array(12 + bytes.length),
      view = new DataView(data.buffer)
    view.setUint32(0, bytes.length)
    data.set(new TextEncoder().encode(type), 4)
    data.set(bytes, 8)
    let crc = -1
    for (const byte of data.subarray(4, -4)) {
      crc ^= byte
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
    }
    view.setUint32(data.length - 4, ~crc)
    return data
  }
  const header = new Uint8Array(13),
    view = new DataView(header.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  header.set([8, 6], 8)
  const stride = width * 4,
    raw = new Uint8Array((stride + 1) * height)
  for (let y = 0; y < height; y++)
    raw.set(pixels.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1)
  const compressed = await deflateEffect(raw)
  return new Blob(
    [
      Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
      chunk('IHDR', header),
      chunk('IDAT', compressed),
      chunk('IEND', new Uint8Array()),
    ],
    { type: 'image/png' },
  )
}
