const $ = (id) => document.getElementById(id)
const { shots } = JSON.parse($('records').textContent)
const screenCanvas = $('screen'),
  ctx = screenCanvas.getContext('2d')
const { width: w, height: h } = screenCanvas
const toggled = (id, on) => $(id).setAttribute('aria-pressed', String(on))
let selected = 0,
  engine = 'godot',
  diff = false,
  zoom = false,
  generation = 0,
  ref,
  native,
  heat,
  active
function draw() {
  if (!active) return
  const x = zoom ? Math.round(active.focus[0] - w / 6) : 0
  const y = zoom ? Math.min(h - Math.floor(h / 3), Math.round(active.focus[1] - h / 6)) : 0
  const show = (canvas) =>
    ctx.drawImage(canvas, x, y, zoom ? w / 3 : w, zoom ? h / 3 : h, 0, 0, w, h)
  ctx.imageSmoothingEnabled = false
  const pct = Number($('split').value) / 1000
  show(diff ? heat : native)
  if (!diff) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, Math.round(w * pct), h)
    ctx.clip()
    show(ref)
    ctx.restore()
  }
  $('stage').classList.toggle('zoom', zoom)
  $('seam').style.left = pct * 100 + '%'
  $('seam').hidden = $('split').hidden = diff
  $('left').textContent = diff ? 'Difference ×64' : 'Pixel Studio'
  $('right').textContent = engine === 'godot' ? 'Godot 4.8' : 'Unity 6'
  $('hint').textContent = diff
    ? 'Black pixels match. Channel differences are amplified 64 times.'
    : 'Drag the divider to compare the same pose. Use ↑ and ↓ to change shots.'
  toggled('diff', diff)
  toggled('wipe', !diff)
  toggled('zoom', zoom)
}
function buffer() {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
async function load() {
  const request = ++generation
  const shot = shots[selected],
    metric = shot[engine]
  const img = $('shots').children[selected].querySelector('img')
  const packed = Uint8Array.from(atob(metric.bytes), (c) => c.charCodeAt(0))
  const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer())
  await img.decode()
  if (request !== generation) return
  if (bytes.length !== w * h * 4 || img.naturalWidth !== w || img.naturalHeight !== h)
    throw Error('Size mismatch')
  ref = buffer()
  native = buffer()
  heat = buffer()
  const g = ref.getContext('2d')
  g.drawImage(img, 0, 0)
  const color = g.getImageData(0, 0, w, h),
    compare = g.createImageData(w, h)
  let max = 0,
    total = 0
  for (let i = 0; i < bytes.length; i++) {
    const a = color.data[i],
      b = (a + bytes[i]) & 255
    const d = Math.abs(b - a)
    max = Math.max(max, d)
    total += d
    compare.data[i] = i % 4 === 3 ? 255 : d * 64
    color.data[i] = b
  }
  native.getContext('2d').putImageData(color, 0, 0)
  heat.getContext('2d').putImageData(compare, 0, 0)
  active = shot
  const mean = total / (3 * w * h)
  $('maximum').textContent = max + ' / 255'
  $('average').textContent = mean.toLocaleString('en-US', {
    minimumFractionDigits: 4,
    maximumFractionDigits: 6,
  })
  $('status').textContent = max <= 1 ? '✓ Match' : 'Mismatch'
  $('status').style.color = max <= 1 ? 'var(--mint)' : 'var(--amber)'
  for (const k of ['godot', 'unity']) toggled(k, k === engine)
  Array.from($('shots').children).forEach((el, i) =>
    el.setAttribute('aria-pressed', String(i === selected)),
  )
  draw()
}
function update() {
  load().catch((e) => {
    $('status').textContent = 'Unchecked'
    $('hint').textContent = e.message
  })
}
shots.forEach((s, i) => {
  const b = document.createElement('button'),
    img = new Image(),
    title = document.createElement('span'),
    time = document.createElement('small')
  img.src = 'data:image/png;base64,' + s.png
  img.alt = ''
  title.textContent = s.title
  time.textContent = (s.ms / 1000).toFixed(3) + ' s'
  title.append(time)
  b.append(img, title)
  b.onclick = () => {
    selected = i
    update()
  }
  $('shots').append(b)
})
for (const key of ['godot', 'unity'])
  $(key).onclick = () => {
    engine = key
    update()
  }
$('split').oninput = draw
$('zoom').onclick = () => {
  zoom = !zoom
  draw()
}
$('wipe').onclick = () => {
  diff = false
  $('split').value = 500
  draw()
}
$('diff').onclick = () => {
  diff = !diff
  draw()
}
$('save').onclick = () => {
  if (!active) return
  const a = document.createElement('a')
  a.download = 'rowan-' + active.id + '-' + engine + '.png'
  a.href = native.toDataURL()
  a.click()
}
document.addEventListener('keydown', (e) => {
  if (e.target === $('split') || !['ArrowUp', 'ArrowDown'].includes(e.key)) return
  e.preventDefault()
  selected = (selected + (e.key === 'ArrowDown' ? 1 : -1) + shots.length) % shots.length
  update()
})
update()
