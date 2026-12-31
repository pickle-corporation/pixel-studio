'use strict'
const $ = (id) => document.getElementById(id)
const project = JSON.parse($('data').textContent)
$('project').textContent = project.title
$('count').textContent = project.assets.length
document.title = project.title + ' · Pixel Studio'
const labels = {
  objects: 'Object',
  buildings: 'Building',
  effects: 'Effect',
  scenes: 'Scene',
  characters: 'Character',
  tilesets: 'Tiles',
}
const modes = document.querySelectorAll('article nav button')
const ctx = $('image').getContext('2d')
const scratch = () =>
  document.createElement('canvas').getContext('2d', { willReadFrequently: true })
const layers = [scratch(), scratch(), scratch()]
let current,
  mode,
  frame,
  playing,
  elapsed,
  last,
  markers = false,
  ready = false
const active = (right) => current.variants[$(right ? 'right' : 'left').selectedIndex]
const clip = (right) => active(right).clips[$('clip').selectedIndex]
const single = () => current.variants.length === 1
const fmt = new Intl.NumberFormat('en-US')
const shown = (id, on) => ($(id).hidden = !on)

function options(id, values) {
  $(id).replaceChildren(...values.map((entry, i) => new Option(entry.title || entry.id, i)))
}
function resize() {
  if (!current || !$('series').hidden) return
  const [w, h] = current.size,
    host = $('viewport')
  const s = Number($('zoom').value) || Math.min(host.clientWidth / w, host.clientHeight / h)
  $('picture').classList.toggle('compact', w * s < 280 || h * s < 140)
  $('picture').style.width = Math.max(1, Math.floor(w * s)) + 'px'
  $('picture').style.height = Math.max(1, Math.floor(h * s)) + 'px'
}
function preview(canvas, a) {
  const img = a.effect ? a.variants[0] : a.variants.at(-1),
    frames = img.clips[0].frames
  const f = a.effect
    ? frames[effects.definitions.find((d) => d.key.toLowerCase() === a.effect.preset).best]
    : frames.length > 1
      ? frames[Math.floor(frames.length / 3)]
      : frames[0]
  const [w, h] = a.size
  canvas.width = 102
  canvas.height = 92
  const zoom = a.kind === 'scenes' ? Math.max(102 / w, 92 / h) : Math.min(102 / w, 92 / h)
  const c = canvas.getContext('2d')
  c.imageSmoothingEnabled = false
  if (a.panorama) {
    for (const layer of img.layers)
      c.drawImage(layer.image, (102 - w * zoom) / 2, (92 - h * zoom) / 2, w * zoom, h * zoom)
    return
  }
  c.drawImage(
    img.image,
    f.x,
    f.y,
    w,
    h,
    (102 - w * zoom) / 2,
    (92 - h * zoom) / 2,
    w * zoom,
    h * zoom,
  )
}
let closePanel = () => {}
function select(index) {
  closePanel()
  document.querySelector('article').hidden = false
  shown('series', false)
  $('overview').setAttribute('aria-pressed', false)
  current = project.assets[index]
  if (
    current.panorama ||
    current.volume ||
    current.effect ||
    current.rig ||
    current.assembly ||
    current.map ||
    current.terrain
  ) {
    playback(false)
    document.querySelector('article').hidden = true
    Array.from($('list').children).forEach((el, i) => el.setAttribute('aria-pressed', i === index))
    if (current.panorama) closePanel = showPanorama(current)
    else if (current.volume) closePanel = showVolume(current)
    else if (current.effect) closePanel = showEffects(current)
    else if (current.map) closePanel = showMap(current)
    else if (current.terrain) closePanel = showTiles(current)
    else closePanel = current.rig ? showCharacter(current) : showAssembly(current)
    return
  }
  shown('sourceInfo', !!current.provenance)
  $('sourceInfo').open = false
  if (current.provenance) {
    const p = current.provenance
    $('prompt').textContent =
      'Original · ' +
      p.sourceSize.join(' × ') +
      ' px\nGuide · ' +
      (p.reference?.file || 'None') +
      '\n\n' +
      p.prompt
  }
  document.querySelector('article h1').textContent = current.title
  const [w, h] = current.size
  $('dimensions').textContent =
    w + ' × ' + h + ' px  ·  ' + current.variants.length + (single() ? ' version' : ' versions')
  Array.from($('list').children).forEach((el, i) => el.setAttribute('aria-pressed', i === index))
  options('left', current.variants)
  options('right', current.variants)
  $('right').selectedIndex = current.variants.length - 1
  options('clip', active(false).clips)
  document.querySelector('article nav').hidden = single()
  shown('right', !single())
  $('left').disabled = single()
  for (const c of [...layers, ctx]) {
    c.canvas.width = w
    c.canvas.height = h
  }
  mode = single() ? 'left' : 'split'
  $('slider').value = 500
  $('zoom').value = 0
  $('viewport').scrollTo(0, 0)
  resize()
  changeClip()
}
function changeClip() {
  const count = clip(false).frames.length
  frame = 0
  elapsed = 0
  shown('transport', count > 1 || active(false).clips.length > 1)
  for (const name of ['play', 'prev', 'next', 'seek', 'frame']) shown(name, count > 1)
  $('seek').max = count - 1
  playback(count > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches)
  render()
}
function playback(on) {
  playing = on
  last = performance.now()
  $('play').textContent = on ? 'Ⅱ' : '▶'
}
function jump(i) {
  playback(false)
  const n = clip(false).frames.length
  frame = (i + n) % n
  elapsed = 0
  render()
}
function toggle() {
  if (!current || clip(false).frames.length <= 1) return
  if (!playing && !clip(false).loop && frame === clip(false).frames.length - 1) jump(0)
  playback(!playing)
}
function tick(now) {
  if (playing && !document.hidden) {
    const { frames, loop } = clip(false)
    elapsed += Math.max(0, Math.min(250, now - last))
    const old = frame
    while (elapsed >= frames[frame].ms) {
      elapsed -= frames[frame].ms
      if (frame === frames.length - 1 && !loop) {
        playback(false)
        elapsed = 0
        break
      }
      frame = (frame + 1) % frames.length
    }
    if (frame !== old) render()
  }
  last = now
  requestAnimationFrame(tick)
}
function compare(w, h) {
  const [a, b, diff] = layers
  const result = a.getImageData(0, 0, w, h),
    p = result.data,
    q = b.getImageData(0, 0, w, h).data
  let changed = 0
  for (let i = 0; i < p.length; i += 4) {
    if (p[i] !== q[i] || p[i + 1] !== q[i + 1] || p[i + 2] !== q[i + 2] || p[i + 3] !== q[i + 3]) {
      changed++
      p[i] = 255
      p[i + 1] = 85
      p[i + 2] = 139
      p[i + 3] = 255
    } else p[i + 3] = Math.floor(p[i + 3] * 0.28)
  }
  diff.putImageData(result, 0, 0)
  return changed
}
function mark(c, f, w) {
  const radius = Math.max(1, Math.round(w / 135))
  const cross = ([x, y], color) => {
    c.fillStyle = color
    c.fillRect(Math.floor(x) - radius, Math.floor(y), radius * 2 + 1, 1)
    c.fillRect(Math.floor(x), Math.floor(y) - radius, 1, radius * 2 + 1)
  }
  if (f.pivot) cross(f.pivot, '#ffb644')
  for (const [key, pt] of Object.entries(f.points || {}))
    cross(pt, f.contacts?.includes(key) ? '#ff518f' : '#65ffdc')
}
function render() {
  const [w, h] = current.size
  const frames = [false, true].map((side, i) => {
    const f = clip(side).frames[frame],
      c = layers[i]
    c.clearRect(0, 0, w, h)
    c.drawImage(active(side).image, f.x, f.y, w, h, 0, 0, w, h)
    return f
  })
  const diff = single() ? 0 : compare(w, h)
  $('delta').textContent = single()
    ? 'One version'
    : fmt.format(diff) +
      ' different pixels · ' +
      ((diff * 100) / (w * h)).toLocaleString('en-US', { maximumFractionDigits: 2 }) +
      ' %'
  const hasMarkers = frames.some((f) => f.pivot || Object.keys(f.points || {}).length)
  $('markers').disabled = !hasMarkers || mode === 'diff'
  $('markers').setAttribute('aria-pressed', markers && !$('markers').disabled)
  if (markers && !$('markers').disabled) frames.forEach((f, i) => mark(layers[i], f, w))
  const f = frames[mode === 'right' ? 1 : 0]
  $('details').textContent =
    markers && !$('markers').disabled
      ? 'Gold · pivot   Mint · anchor   Pink · contact'
      : clip(false).frames.length === 1
        ? 'Still image'
        : f.ms + ' ms · ' + (clip(false).loop ? 'Loop' : 'Play once')
  $('frame').textContent = frame + 1 + ' / ' + clip(false).frames.length
  $('seek').value = frame
  $('la').textContent = active(false).title
  $('lb').textContent = active(true).title
  for (const button of modes) button.setAttribute('aria-pressed', button.dataset.mode === mode)
  for (const name of ['seam', 'slider']) shown(name, mode === 'split')
  shown('la', mode === 'left' || mode === 'split')
  shown('lb', mode === 'right' || mode === 'split')
  composite()
}
function composite() {
  const [w, h] = current.size
  ctx.clearRect(0, 0, w, h)
  if (mode === 'split') {
    const ratio = $('slider').value / 1000
    const cut = Math.round(w * ratio)
    $('seam').style.left = ratio * 100 + '%'
    if (cut > 0) ctx.drawImage(layers[0].canvas, 0, 0, cut, h, 0, 0, cut, h)
    if (cut < w) ctx.drawImage(layers[1].canvas, cut, 0, w - cut, h, cut, 0, w - cut, h)
  } else ctx.drawImage(layers[mode === 'diff' ? 2 : mode === 'right' ? 1 : 0].canvas, 0, 0)
}
for (const button of modes)
  button.onclick = () => {
    mode = button.dataset.mode
    render()
  }
$('slider').oninput = composite
$('back').onchange = () => ($('viewport').className = $('back').value)
$('zoom').onchange = resize
$('prev').onclick = () => jump(frame - 1)
$('next').onclick = () => jump(frame + 1)
$('play').onclick = toggle
$('seek').oninput = () => jump(Number($('seek').value))
$('clip').onchange = changeClip
$('left').onchange = $('right').onchange = render
$('markers').onclick = () => {
  markers = !markers
  render()
}
$('save').onclick = () => {
  const a = document.createElement('a')
  a.href = $('image').toDataURL()
  a.download = current.id + '-' + clip(false).id + '-' + mode + '-' + (frame + 1) + '.png'
  a.click()
}
document.addEventListener('keydown', (e) => {
  if (
    !ready ||
    current?.panorama ||
    current?.volume ||
    current?.effect ||
    current?.rig ||
    current?.assembly ||
    current?.map ||
    current?.terrain ||
    !$('series').hidden ||
    e.metaKey ||
    e.altKey ||
    e.ctrlKey ||
    ['INPUT', 'SELECT'].includes(e.target.tagName)
  )
    return
  if (e.code === 'Space' && clip(false).frames.length > 1) {
    e.preventDefault()
    toggle()
  }
  if (e.key === 'ArrowLeft') jump(frame - 1)
  if (e.key === 'ArrowRight') jump(frame + 1)
})
function initSeries() {
  const style = project.style
  const entries = project.assets
    .map((asset, index) => ({ asset, index }))
    .filter((row) => row.asset.provenance)
  let mapped = true,
    native = false
  $('styleTitle').textContent = style.name
  $('format').textContent =
    entries.length +
    ' object' +
    (entries.length === 1 ? '' : 's') +
    '  ·  ' +
    style.format.join(' × ') +
    ' px  ·  Margin of ' +
    style.padding +
    ' px'
  $('profile').textContent = [
    'Default reference · ' + (project.anchor?.id || style.reference || 'None'),
    style.language,
    style.camera,
    style.silhouette,
    style.lighting,
  ].join('\n\n')
  $('colorCount').textContent = 'Palette of ' + style.palette.length + ' colors'
  for (const color of style.palette) {
    const button = document.createElement('button')
    button.title = color
    button.setAttribute('aria-label', color)
    button.style.backgroundColor = color
    button.onfocus =
      button.onmouseover =
      button.onclick =
        () => {
          $('hex').textContent = color.toUpperCase()
        }
    $('swatches').append(button)
  }
  function fit() {
    for (const canvas of $('cards').querySelectorAll('canvas')) {
      const parent = canvas.parentElement
      const scale = Math.min(
        (parent.clientWidth - 16) / canvas.width,
        (parent.clientHeight - 16) / canvas.height,
      )
      const z = native ? 1 : Math.max(1, Math.floor(scale))
      canvas.style.width = canvas.width * z + 'px'
      canvas.style.height = canvas.height * z + 'px'
    }
  }
  function renderCards() {
    $('sample').setAttribute('aria-pressed', !mapped)
    $('mapped').setAttribute('aria-pressed', mapped)
    $('cards').replaceChildren()
    entries.forEach(({ asset, index }, i) => {
      const variant = asset.variants[mapped ? 1 : 0],
        m = variant.metrics
      const card = document.createElement('button')
      card.innerHTML =
        '<div class="artboard"><canvas></canvas><span class="mono"></span></div><div class="legend"><div class="between"><strong></strong><span class="indicator"></span></div><small></small></div>'
      const canvas = card.querySelector('canvas')
      canvas.width = asset.size[0]
      canvas.height = asset.size[1]
      canvas.getContext('2d').drawImage(variant.image, 0, 0)
      card.querySelector('.mono').textContent = String(i + 1).padStart(2, '0')
      card.querySelector('strong').textContent = asset.title
      const indicator = card.querySelector('.indicator')
      indicator.classList.toggle('warn', !m.pass)
      indicator.textContent = m.pass
        ? '✓ Match'
        : !m.checks.palette
          ? 'Off palette'
          : 'Check'
      card.querySelector('small').textContent =
        fmt.format(m.colors) +
        ' colors · ' +
        (m.outside ? fmt.format(m.outside) + ' px off palette' : 'Baseline at y = ' + m.box[3])
      card.onclick = () => select(index)
      $('cards').append(card)
    })
    fit()
  }
  $('sample').onclick = () => {
    mapped = false
    renderCards()
  }
  $('mapped').onclick = () => {
    mapped = true
    renderCards()
  }
  $('native').onclick = () => {
    native = !native
    $('native').setAttribute('aria-pressed', native)
    fit()
  }
  shown('overview', true)
  $('overview').onclick = () => {
    closePanel()
    playback(false)
    document.querySelector('article').hidden = true
    shown('series', true)
    $('overview').setAttribute('aria-pressed', true)
    for (const button of $('list').children) button.setAttribute('aria-pressed', false)
    renderCards()
  }
  $('overview').click()
  new ResizeObserver(fit).observe($('cards'))
}
async function start() {
  if (!project.assets.length) {
    $('empty').textContent =
      'This project is empty. Add an asset and rebuild the viewer.'
    return
  }
  await Promise.all(
    project.assets.flatMap((a) =>
      a.variants.map(async (v) => {
        v.image = new Image()
        v.image.src = 'data:image/png;base64,' + v.png
        await v.image.decode()
        if (v.layers)
          await Promise.all(
            v.layers.map(async (layer) => {
              layer.image = new Image()
              layer.image.src = 'data:image/png;base64,' + layer.png
              await layer.image.decode()
            }),
          )
        if (a.panorama) {
          await Promise.all(
            (a.panorama.studies ?? [])
              .flatMap((s) => [s, s.preview].filter(Boolean))
              .map(async (study) => {
                study.image = new Image()
                study.image.src = 'data:image/png;base64,' + study.png
                await study.image.decode()
              }),
          )
          await Promise.all(
            ['material', 'fill'].map(async (key) => {
              const image = new Image()
              image.src = 'data:image/png;base64,' + a.panorama[key]
              await image.decode()
              a.panorama[key] = image
            }),
          )
        }
        if (v.mask) {
          v.parts = new Image()
          v.parts.src = 'data:image/png;base64,' + v.mask
          await v.parts.decode()
        }
      }),
    ),
  )
  if (project.assets.some((a) => a.map || a.terrain)) await loadMapImages()
  if (project.assets.length <= 5 && project.assets.every((a) => a.effect))
    $('list').classList.add('fxList')
  project.assets.forEach((a, i) => {
    const button = document.createElement('button'),
      thumb = document.createElement('canvas')
    preview(thumb, a)
    const label = document.createElement('span'),
      type = document.createElement('small')
    type.textContent = labels[a.kind]
    label.append(a.title, type)
    button.append(thumb, label)
    button.onclick = () => select(i)
    $('list').append(button)
  })
  shown('empty', false)
  document.querySelector('article').hidden = false
  if (project.assets.some((a) => a.provenance)) initSeries()
  else {
    const index = project.assets.findIndex((asset) => location.hash === '#asset-' + asset.id)
    select(index < 0 ? 0 : index)
  }
  if ($('fxCatalog')) initCatalog()
  new ResizeObserver(resize).observe($('viewport'))
  ready = true
  requestAnimationFrame(tick)
}
start().catch((e) => {
  $('empty').textContent = 'Load failed · ' + e.message
  console.error(e)
})
