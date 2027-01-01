export const directions = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne']
export const projection = 0.405
export const actions = {
  idle: { count: 8, ms: 200, stride: 0 },
  walk: { count: 16, ms: 70, stride: 52 },
  run: { count: 16, ms: 40, stride: 78 },
}

function contactFraction(state, x, y, canMove) {
  let clear = 0,
    blocked = 1
  for (let i = 0; i < 10; i++) {
    const mid = (clear + blocked) / 2
    if (canMove(state.x + x * mid, state.y + y * mid * projection)) clear = mid
    else blocked = mid
  }
  return clear
}

export function createMotion(x, y) {
  return { x, y, vx: 0, vy: 0, direction: 's', action: 'idle', phase: 0 }
}

// Positions are projected pixels. Velocity, heading and stride use ground units.
export function advance(state, dx, dy, run, dt, canMove = () => true, pace = 1) {
  if (!(dt > 0 && Number.isFinite(dt))) return state
  const input = Math.hypot(dx, dy)
  const action = input ? (run ? 'run' : 'walk') : state.action
  const { stride: baseStride, count, ms } = actions[action === 'idle' ? 'walk' : action]
  const stride = baseStride * pace
  const period = (count * ms) / 1000
  const speed = stride / period
  const scale = speed / Math.max(1, input)
  const acceleration = speed / (input ? 0.12 : 0.08)
  // Even a full-speed run samples collisions at least once per pixel.
  const steps = Math.ceil(dt * 125 * Math.max(1, pace))
  const seconds = dt / steps
  let distance = 0

  for (let i = 0; i < steps; i++) {
    const ax = dx * scale - state.vx
    const ay = dy * scale - state.vy
    const change = Math.hypot(ax, ay)
    const blend = change ? Math.min(1, (acceleration * seconds) / change) : 1
    const ramp = Math.min(seconds, change / acceleration)
    state.vx += ax * blend
    state.vy += ay * blend
    let x = state.vx * seconds - (ax * blend * ramp) / 2
    let y = state.vy * seconds - (ay * blend * ramp) / 2

    if (!x && !y) {
      if (!input) break
      continue
    }
    let blocked = false
    if (!canMove(state.x + x, state.y + y * projection)) {
      if (x && y && canMove(state.x + x, state.y)) {
        y = state.vy = 0
      } else if (x && y && canMove(state.x, state.y + y * projection)) {
        x = state.vx = 0
      } else {
        blocked = true
        state.vx = state.vy = 0
        const fraction = contactFraction(state, x, y, canMove)
        if (!fraction) break
        x *= fraction
        y *= fraction
      }
    }
    state.x += x
    state.y += y * projection
    distance += Math.hypot(x, y)
    const octant = Math.round((Math.atan2(y, x) * 4) / Math.PI)
    state.direction = directions[(octant + 8) % 8]
    if (blocked) break
  }
  state.action = state.vx || state.vy ? action : 'idle'
  state.phase =
    (state.phase +
      (distance ? distance / stride : (dt * 1000) / (actions.idle.count * actions.idle.ms))) %
    1
  return state
}
