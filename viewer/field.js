const $ = (id) => document.getElementById(id)
const project = JSON.parse($('data').textContent)
const {
  field,
  size,
  variants: [actor],
} = project.assets[0]
$('back').hidden = !project.back
$('title').textContent = project.title
const screen = $('screen'),
  ctx = screen.getContext('2d')
async function load(data) {
  const img = new Image()
  img.src = 'data:image/png;base64,' + data
  await img.decode()
  return img
}
const [forest, atlas, ...trees] = await Promise.all([
  load(field.background),
  load(actor.png),
  ...field.trees.map((tree) => load(tree.png)),
])
const [w, h] = actor.size,
  [px, py] = actor.pivot
const clips = new Map(actor.clips.map((c) => [c.id, c]))
const get = (action, direction) => clips.get(action + '-' + direction)
const current = (clip, phase) =>
  clip.frames[Math.floor(clip.frames.length * phase) % clip.frames.length]
let player,
  camera,
  auto = false,
  run = false,
  view = 'scene',
  facing = 'se',
  action = 'run',
  phase = 0,
  playing = true,
  time = 0
let target = 0
const movement = fieldInput(screen, manual, () => view === 'scene')
const pressed = (button, on) => button.setAttribute('aria-pressed', String(on))
const lighting = createLighting({ ctx, size, field, actor, atlas, forest, trees })
function reset() {
  lighting.reset()
  player = createMotion(...field.spawn)
  player.direction = 'se'
  camera = null
  target = 0
  movement.stop()
}
function ui() {
  for (const button of document.querySelectorAll('[data-view]'))
    pressed(button, view === button.dataset.view)
  for (const button of document.querySelectorAll('[data-action]'))
    pressed(button, action === button.dataset.action)
  for (const button of $('compass').children) pressed(button, facing === button.dataset.facing)
  $('status').style.visibility = view === 'grid' ? 'hidden' : 'visible'
  $('roam').hidden = view !== 'scene'
  $('inspect').hidden = view === 'scene'
  $('compass').hidden = view === 'grid'
  $('play').textContent = playing ? 'Pause' : 'Play'
  $('frame').max = get(action, facing).frames.length - 1
  pressed($('run'), run)
  pressed($('auto'), auto)
  screen.width = view === 'scene' ? (innerWidth < 600 ? 312 : 480) : 640
  screen.height = view === 'scene' ? 270 : 360
  screen.setAttribute(
    'aria-label',
    view === 'scene'
      ? 'Rowan in the forest'
      : view === 'grid'
        ? 'Rowan in eight directions'
        : 'Rowan close-up',
  )
  camera = null
}
reset()
for (const d of ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']) {
  const button = document.createElement('button')
  button.textContent = d.toUpperCase()
  button.dataset.facing = d
  button.onclick = () => {
    facing = d
    ui()
  }
  $('compass').append(button)
}
for (const button of document.querySelectorAll('[data-view]'))
  button.onclick = () => {
    if (view === 'scene') {
      facing = player.direction
      action = player.action === 'idle' ? 'run' : player.action
      phase = player.phase
    }
    view = button.dataset.view
    movement.stop()
    ui()
  }
for (const button of document.querySelectorAll('[data-action]'))
  button.onclick = () => {
    action = button.dataset.action
    phase = 0
    ui()
  }
$('play').onclick = () => {
  playing = !playing
  ui()
}
$('frame').oninput = (e) => {
  playing = false
  phase = Number(e.target.value) / get(action, facing).frames.length
  ui()
}
$('reset').onclick = () => {
  auto = run = false
  reset()
  ui()
}
$('run').onclick = () => {
  run = !run
  pressed($('run'), run)
}
$('auto').onclick = () => {
  auto = !auto
  if (auto) target = joinRoute(field, player)
  pressed($('auto'), auto)
}
if (!document.fullscreenEnabled) $('full').hidden = true
$('full').onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen()
document.onfullscreenchange = () => {
  $('full').textContent = document.fullscreenElement ? 'Exit' : 'Fullscreen'
}
window.addEventListener('resize', ui)
function manual() {
  auto = false
  pressed($('auto'), false)
}
const clear = (x, y) => canStand(field, x, y)
function step(dt) {
  const { dx, dy, shift } = movement.read()
  const running = run || shift
  if (auto) {
    const input = steerRoute(field, player, target, projection)
    target = input.target
    return advance(player, input.dx, input.dy, running, dt, clear)
  }
  advance(player, dx, dy, running, dt, clear)
}
function sprite(f, x, y, s) {
  ctx.drawImage(
    atlas,
    f.x,
    f.y,
    w,
    h,
    Math.round(x - px * s),
    Math.round(y - py * s),
    Math.round(w * s),
    Math.round(h * s),
  )
}
function scene(dt) {
  step(dt)
  const W = screen.width,
    H = screen.height
  camera = framing(size, [W, H], player, dt, camera)
  const [cx, cy] = camera.map(Math.round)
  const x = Math.round(player.x),
    y = Math.round(player.y)
  const frame = current(get(player.action, player.direction), player.phase)
  ctx.save()
  ctx.translate(-cx, -cy)
  ctx.imageSmoothingEnabled = false
  lighting.draw(frame, x, y, depthScale(size, y), time, dt, cx, cy, player)
  ctx.restore()
  $('status').textContent = player.action.toUpperCase() + '  ·  ' + player.direction.toUpperCase()
}
const views = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']
function inspect(dt) {
  const clip = get(action, facing),
    count = clip.frames.length
  if (playing)
    phase = (phase + (dt * Number($('rate').value) * 1000) / (count * clip.frames[0].ms)) % 1
  const i = Math.floor(phase * count)
  $('count').textContent = i + 1 + ' / ' + count
  $('frame').value = i
  $('status').textContent =
    action.toUpperCase() + '  ·  ' + (view === 'grid' ? 'ALL' : facing.toUpperCase())
  ctx.imageSmoothingEnabled = false
  ctx.fillStyle = '#192036'
  ctx.fillRect(0, 0, 640, 360)
  ctx.fillStyle = '#232c47'
  for (let y = 0; y < 360; y += 16)
    for (let x = y % 32 ? 16 : 0; x < 640; x += 32) ctx.fillRect(x, y, 16, 16)
  ctx.textAlign = 'center'
  ctx.font = '20px Jersey'
  if (view === 'grid') {
    views.forEach((d, k) => {
      const x = (k % 4) * 160 + 80,
        y = 150 + 176 * Math.floor(k / 4)
      sprite(get(action, d).frames[i], x, y, 1.8)
      ctx.fillStyle = '#acf7d5'
      ctx.fillText(d.toUpperCase(), x, y + 21)
    })
  } else sprite(clip.frames[i], 320, 317, 4)
}
screen.onclick = (e) => {
  if (view !== 'grid') return
  const r = screen.getBoundingClientRect()
  facing =
    views[
      Math.floor((4 * (e.clientX - r.left)) / r.width) +
        4 * Math.floor((2 * (e.clientY - r.top)) / r.height)
    ] || facing
  view = 'close'
  ui()
}
ui()
let last = performance.now()
function tick(now) {
  const dt = Math.max(0, Math.min(0.06, (now - last) / 1000))
  last = now
  time += dt
  if (view === 'scene') scene(dt)
  else inspect(dt)
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
