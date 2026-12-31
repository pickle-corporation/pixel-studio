'use strict'

// Draw at one pixel per three CSS pixels, with a stable horizon on resize.
function landscape() {
  const sky = document.getElementById('sky')
  const hills = document.getElementById('hills')
  const pines = document.getElementById('pines')
  const w = Math.ceil(sky.clientWidth / 3)
  const h = Math.ceil(sky.clientHeight / 3)
  for (const layer of [sky, hills, pines]) {
    layer.width = w
    layer.height = h
  }
  let g = sky.getContext('2d')
  let seed = 937
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function box(x, y, width, height, color) {
    g.fillStyle = color
    g.fillRect(Math.floor(x), Math.floor(y), Math.ceil(width), Math.ceil(height))
  }
  const gradient = g.createLinearGradient(0, 0, 0, h * 0.84)
  ;['#0b0925', '#171540', '#353379', '#684c9b', '#cc779f', '#ffc390'].forEach((color, i) =>
    gradient.addColorStop(i / 5, color),
  )
  box(0, 0, w, h, gradient)
  for (let i = 0; i < (w * h) / 296; i++) {
    const x = rand() * w,
      y = rand() * h * 0.61
    const light = rand()
    if (light > 0.949) {
      const color = rand() > 0.5 ? '#ffce74' : '#7efad3'
      box(x - 1, y, 3, 1, color)
      box(x, y - 1, 1, 3, color)
    }
    box(x, y, 1, 1, light > 0.7 ? '#fff8df' : light > 0.42 ? '#a29dd7' : '#6a68ac')
  }
  for (let i = 0; i < w / 9; i++) {
    const x = rand() * w,
      y = h * (0.34 + rand() * 0.41)
    const length = rand() * w * 0.18
    box(x, y, length, 1, '#ffd3c52f')
    for (let n = 0; n < length * 0.16; n++) {
      const offset = rand() * length
      box(x + offset, y - rand() * 3, length * 0.19, 2, '#d58ec12e')
    }
  }
  function pine(x, y, height, color) {
    box(x, y - height, 1, height, color)
    for (let row = 1; row < height * 0.9; row++) {
      const span = Math.floor((row * 0.22 + 1) * (0.58 + (0.4 * (row % 6)) / 5))
      box(x - span, y - height + row, span * 2 + 1, 1, color)
      if (row % 6 === 5) box(x - span - 1, y - height + row + 1, span * 2 + 3, 1, color)
    }
  }
  // Stagger the ridgelines so the tree tops on either side stay visible.
  const ranges = ['#624980', '#44366f', '#28265a', '#17173d', '#0d0b28']
  ranges.forEach((color, layer) => {
    if (layer === 2) g = hills.getContext('2d')
    let noise = 0
    for (let x = 0; x < w; x++) {
      const edge = Math.abs(x / w - 0.5) * 2
      noise = noise * 0.91 + rand() * 1.7 - 0.85
      const top =
        h *
          (0.73 +
            0.065 * layer -
            0.13 * edge * edge +
            0.031 * Math.sin(x / 22 + 3 * layer) +
            0.014 * Math.sin(x / 8 + layer)) +
        noise
      box(x, top, 1, h, color)
      if (layer >= 2 && rand() < 0.19) pine(x, top + 4, 5 + Math.floor(rand() * layer * 3), color)
    }
  })
  g = pines.getContext('2d')
  for (const side of [0, 1]) {
    for (let i = 0; i < 9; i++) {
      const u = rand() * 0.22
      pine(
        w * (side ? 1 - u : u),
        h + 9,
        Math.floor(h * (0.5 - 1.6 * u) * (0.65 + 0.45 * rand())),
        '#090822',
      )
    }
  }
  for (let i = 0; i < w / 5; i++) {
    const x = rand() * w,
      y = h * (0.86 + 0.14 * rand())
    box(x, y, 1, 1, rand() > 0.5 ? '#65d6bf' : '#f3af55')
  }
}

const media = matchMedia('(prefers-reduced-motion: reduce)')
const clips = JSON.parse(document.getElementById('clips').textContent)
async function preview(canvas) {
  const id = canvas.dataset.clip
  const {
    size: [w, h],
    frames,
  } = clips[id]
  const image = new Image()
  image.src = canvas.dataset.src
  await image.decode()
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const button = canvas.closest('.tile')
  let frame = -1
  function draw(index) {
    if (index === frame) return
    frame = index
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(image, ...frames[index], w, h, 0, 0, w, h)
    canvas.dataset.ready = 'true'
  }
  let started
  function tick() {
    if (document.hidden) return
    const time = performance.now()
    const active = !media.matches && button.matches(':hover,:focus-visible')
    started = active ? (started ?? time) : null
    const elapsed = time - started
    if (id === 'marlow') draw(media.matches ? 0 : Math.floor(time / 150) % frames.length)
    if (id === 'ring') draw(active ? 20 + ((8 + Math.floor(elapsed / 42)) % 54) : 28)
    if (id === 'chest') {
      const end = frames.length - 1
      const t = active ? Math.floor(elapsed / 95) % (end * 2 + 10) : 0
      draw(Math.min(end, Math.abs(t - end)))
    }
  }
  tick()
  const timer = setInterval(tick, 42)
  window.addEventListener('pagehide', (e) => {
    if (!e.persisted) clearInterval(timer)
  })
}
landscape()
window.addEventListener('resize', landscape)
document.querySelectorAll('canvas[data-clip]').forEach(preview)
for (const tile of document.querySelectorAll('button.tile')) {
  const panel = document.getElementById(tile.getAttribute('aria-controls'))
  tile.onclick = () => panel.showModal()
  panel.querySelector('button').onclick = () => panel.close()
  panel.addEventListener('click', (event) => {
    if (event.target !== panel) return
    const r = panel.getBoundingClientRect()
    if (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    )
      panel.close()
  })
}
