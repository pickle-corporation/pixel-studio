const { round: R, sin, PI } = Math
export function travel(route, t) {
  const {
    start: [x0, y0],
    horizon,
    scale,
    shift,
    bend,
    depth,
    cycles,
  } = route
  const u = t / (cycles * 1.12),
    factor = 1 / (1 + depth * u),
    q = (1 - factor) / (1 - 1 / (1 + depth))
  return {
    x: R(x0 + shift * q - bend * sin(q * PI * 1.15)),
    y: R(horizon + (y0 - horizon) * factor),
    scale: factor * scale,
  }
}

export function walk(route) {
  const frames = Array.from({ length: route.cycles * 32 }, (_, i) => ({
    x: (i % 22) * 80,
    y: Math.floor(i / 22) * 88,
    pivot: [40, 81],
    ms: 35,
    position: travel(route, i * 0.035),
  }))
  return { frames }
}
