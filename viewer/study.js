const $ = (id) => document.getElementById(id)
const { title, hint, actor, artwork, effects, levels, field, size, components, subject, atmosphere } =
  JSON.parse($('data').textContent)
const canvas = document.querySelector('canvas'),
  ctx = canvas.getContext('2d')
const poster = location.search === '?poster'
if (poster) document.body.classList.add('poster')
document.title = title + ' · Pixel Studio'
document.querySelector('h1').textContent = title
canvas.setAttribute('aria-label', title + '. ' + hint)
$('hint').textContent = hint
const art = {}
await Promise.all(
  Object.entries(actor ? { ...artwork, atlas: actor.png } : artwork).map(async ([name, png]) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + png
    await image.decode()
    art[name] = image
  }),
)
const clips = actor && new Map(actor.clips.map((c) => [c.id, c.frames]))
function hero(x, y, height, direction, action, phase, context = ctx) {
  const frames = clips.get(action + '-' + direction)
  const frame = frames[Math.floor((phase - Math.floor(phase)) * frames.length)]
  const scale = height / 72
  const [w, h] = actor.size
  const [px, py] = frame.pivot
  context.drawImage(
    art.atlas,
    frame.x,
    frame.y,
    w,
    h,
    Math.round(x - scale * px),
    Math.round(y - scale * py),
    Math.round(w * scale),
    Math.round(h * scale),
  )
  return { ...frame, scale }
}
const keys = Object.keys(effects)
const defaults = Object.fromEntries(keys.map((k) => [k, levels[k] ?? 1]))
const fx = { ...defaults }
const amount = $('amount')
const input = { run: false, auto: false }
let player, target
let active,
  draw,
  time = 0,
  paused = false
const pressed = (button, on) => button.setAttribute('aria-pressed', String(on))
function controls() {
  amount.value = Math.round((fx[active] ?? 0) * 100)
  document.querySelector('output').value = amount.value + '%'
  pressed($('before'), fx[active] === 0)
  pressed($('after'), fx[active] === 1)
  pressed($('auto'), input.auto)
  pressed($('run'), input.run)
  $('run').textContent = field ? 'Run' : 'Boost'
  $('pause').textContent = paused ? 'Play' : 'Pause'
}
function select() {
  active = keys.find((k) => '#' + k === location.hash) ?? keys[0]
  for (const a of document.querySelectorAll('nav a')) {
    if (a.hash === '#' + active) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  }
  if (!active) {
    $('compare').style.display = 'none'
    document.querySelector('p').textContent = ''
    return
  }
  const [label, description] = effects[active]
  amount.setAttribute('aria-label', label)
  document.querySelector('p').textContent = description
  controls()
}
for (const key of keys) {
  const link = document.createElement('a')
  link.href = '#' + key
  link.textContent = effects[key][0]
  document.querySelector('nav').append(link)
}
window.onhashchange = select
select()
function set(value) {
  fx[active] = value
  controls()
}
amount.oninput = () => set(Number(amount.value) / 100)
$('before').onclick = () => set(0)
$('after').onclick = () => set(1)
$('pause').onclick = () => {
  paused = !paused
  controls()
}
$('run').onclick = () => {
  input.run = !input.run
  controls()
}
$('auto').onclick = () => {
  input.auto = !input.auto
  controls()
}
$('full').hidden = !document.fullscreenEnabled
$('full').onclick = () => $('stage').requestFullscreen()
const movement = fieldInput(canvas, manual)
function reset() {
  movement.stop()
  input.run = input.auto = false
  if (field) {
    player = createMotion(...field.spawn)
    player.direction = field.facing ?? 'se'
    target = null
  }
  paused = false
  time = 0
  Object.assign(fx, defaults)
  ctx.imageSmoothingEnabled = false
  draw = createScene({ ctx, art, hero, actor, field, size, clips, components, subject, atmosphere })
  controls()
}
$('reset').onclick = reset
function manual() {
  if (input.auto) {
    input.auto = false
    controls()
  }
}
function step(dt, dx, dy, run) {
  if (!input.auto) target = null
  if (!dt || !field) return
  if (input.auto) {
    const steer = steerRoute(field, player, target ?? joinRoute(field, player), projection)
    target = steer.target
    dx = steer.dx
    dy = steer.dy
  }
  advance(player, dx, dy, run, dt, (x, y) => canStand(field, x, y), travelScale(field, player.y))
}
reset()
let last = performance.now()
function tick(now) {
  const dt = paused ? 0 : Math.min(0.05, Math.max(0, (now - last) / 1000))
  last = now
  time += dt
  ctx.save()
  const { dx, dy, shift } = movement.read()
  const run = shift || input.run
  step(dt, dx, dy, run)
  draw(time, dt, fx, { ...input, run, dx, dy, player })
  ctx.restore()
  if (!poster) requestAnimationFrame(tick)
}
tick(last)
