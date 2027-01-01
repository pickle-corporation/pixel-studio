export function canStand(field, x, y) {
  const { bounds, rocks } = field
  if (x < bounds[0][0] || x > bounds.at(-1)[0]) return false
  const i = bounds.findIndex((p, j) => j > 0 && p[0] >= x)
  const a = bounds[i - 1],
    b = bounds[i]
  const t = (x - a[0]) / (b[0] - a[0])
  if (y < a[1] + (b[1] - a[1]) * t || y > a[2] + (b[2] - a[2]) * t) return false
  return !rocks.some(([u, v, w, h]) => ((x - u) / w) ** 2 + ((y - v) / h) ** 2 < 1)
}

export function framing(size, viewport, state, dt, previous) {
  const target = [state.x + state.vx * 0.32, state.y - 38 + state.vy * 0.08]
  return target.map((value, i) => {
    const position = Math.max(0, Math.min(size[i] - viewport[i], value - viewport[i] / 2))
    return previous ? position + (previous[i] - position) * Math.exp(-dt * 6) : position
  })
}

export function travelScale(field, y) {
  if (!field.perspective) return field.pace ?? 1
  const { horizon, unit } = field.perspective
  return (y - horizon) / unit
}

export function depthScale(size, y) {
  return 0.78 + (0.32 * y) / size[1]
}

export function joinRoute(field, player) {
  let closest = Infinity,
    index = 0
  for (const [i, [x, y]] of field.route.entries()) {
    const dx = x - player.x,
      dy = y - player.y
    const length = Math.ceil(Math.hypot(dx, dy))
    if (length >= closest) continue
    let k = 1
    while (
      k <= length &&
      canStand(field, player.x + (dx * k) / length, player.y + (dy * k) / length)
    )
      k++
    if (k > length) {
      closest = length
      index = i
    }
  }
  return index
}

export function steerRoute(field, player, target, projection) {
  const [x, y] = field.route[target]
  const dx = x - player.x,
    dy = (y - player.y) / projection
  if (Math.hypot(dx, dy) < 10) target = (target + 1) % field.route.length
  return { dx, dy, target }
}
