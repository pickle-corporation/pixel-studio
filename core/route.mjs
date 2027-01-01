import { canStand, joinRoute, steerRoute, travelScale } from './ground.mjs'
import { advance, createMotion, projection } from './motion.mjs'

export function traceRoute(field, running) {
  const player = createMotion(...field.spawn)
  const clear = (x, y) => canStand(field, x, y)
  const passes = (field.trees ?? []).map(({ source, x, y }) => ({
    source,
    x,
    y,
    behind: false,
    front: false,
  }))
  const brushed = new Set()
  let target = joinRoute(field, player),
    reached = 0
  const fps = 60,
    maxSeconds = 600
  for (let frame = 0; frame < maxSeconds * fps; frame++) {
    const input = steerRoute(field, player, target, projection)
    if (input.target !== target) reached++
    if (reached > field.route.length) return { passes, brushed }
    target = input.target
    advance(player, input.dx, input.dy, running, 1 / fps, clear, travelScale(field, player.y))
    if (!reached) continue
    for (const flower of field.flowers ?? [])
      if (Math.abs(player.x - flower.x) < 5 && Math.abs(player.y - flower.y) < 8)
        brushed.add(flower)
    for (const tree of passes)
      if (Math.abs(player.x - tree.x) <= 3) tree[player.y < tree.y ? 'behind' : 'front'] = true
  }
  throw new Error(
    `Auto ${running ? 'run' : 'walk'} could not reach route[${target}] at [${field.route[target]}] within ten minutes`,
  )
}
