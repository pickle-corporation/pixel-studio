import { depthSprites } from '../../core/generated-art.mjs'

const { min, max, round } = Math
function layer(file, x, y, w, h, rate, alpha, options = {}) {
  return {
    file,
    x: round(x),
    y: round(y),
    w,
    h,
    rate,
    alpha,
    drift: 0,
    speed: 1,
    phase: 0,
    pulse: 0,
    r: 1,
    g: 1,
    b: 1,
    ...options,
  }
}

// Average a patch of sky so isolated bright pixels cannot attract a light.
function highlight({ pixels, width, height }, backWidth) {
  let peak = 0,
    total = 0,
    n = 0,
    source
  if (width < 8 || height < 10) return
  const dx = max(1, round(width / 320)),
    dy = max(1, round(height / 144))
  for (let y = max(2 * dy, round(0.1 * height)); y < height * 0.69; y += dy * 3)
    for (let x = 3 * dx; x < width - 3 * dx; x += dx * 3) {
      let r = 0,
        g = 0,
        b = 0
      for (let j = -2; j <= 2; j++)
        for (let i = -2; i <= 2; i++) {
          const k = 4 * ((y + j * dy) * width + x + i * dx)
          r += pixels[k]
          g += pixels[k + 1]
          b += pixels[k + 2]
        }
      const weight = 25 * 255
      r /= weight
      g /= weight
      b /= weight
      const luma = r * 0.21 + g * 0.72 + b * 0.07
      total += luma
      n++
      if (luma > peak) {
        peak = luma
        source = { x: (x * backWidth) / width, y: (y * 360) / height - 30, r, g, b }
      }
    }
  if (peak < 0.51 || peak - total / n < 0.08) return
  return { ...source, strength: min(1, (peak - total / n) * 3) }
}
function lighting(world, plan, source) {
  const light = highlight(source, world.backWidth)
  if (!light) return
  const { x, y, r, g, b, strength } = light
  const rate = world.parallax ? (world.backWidth - 512) / world.span : 0
  const tint = { r, g, b, speed: 1.35 }
  world.back.push(
    layer('glow', x - 141, y - 114, 282, 228, rate, 0.49 * strength, { ...tint, pulse: 0.075 * strength }),
    layer('glow', x - 156, y - 21, 312, 42, rate, 0.4 * strength, {
      ...tint,
      pulse: 0.09 * strength,
      phase: 0.6,
    }),
  )
  if (plan.rays)
    world.back.push(
      layer('rays', x - 218, y - 68, 336, 242, rate, 0.32 * strength, {
        ...tint,
        drift: 5,
        pulse: 0.07 * strength,
        speed: 0.71,
      }),
    )
}

export function stageDepth(world, plan, source, art, hasProps, texture) {
  const sprites = art && plan.parallax ? depthSprites(art, plan.front, texture) : []
  let seed = plan.seed
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  if (sprites.length) {
    const far = (world.backWidth - 512) / world.span
    const place = (index, x, y, w, rate, alpha, drift, speed) => {
      const f = sprites[index]
      w = max(1, min(w, round((120 * f.w) / f.h)))
      const h = max(1, round((w * f.h) / f.w))
      world.back.push(layer(f.file, x, y, w, h, rate, alpha, { drift, speed, phase: random() * 2 * Math.PI }))
    }
    const ridge = far + (1 - far) * 0.39
    for (let x = 75; x < world.span * ridge + 512; x += 450 + random() * 140)
      place(2, x, 188 + random() * 13, 182, ridge, 0.53, 0, 0)
    const cloud = far * 0.56
    for (let x = -46; x < world.span * cloud + 512; x += 350 + random() * 90)
      place(0, x, 8 + random() * 28, 172, cloud, 0.69, 4, 0.48)
    const flight = far + (1 - far) * 0.24
    for (let x = 242; x < world.span * flight + 512; x += 468 + random() * 84)
      place(1, x, 16 + random() * 40, 86, flight, 0.94, 7, 1.05)
  }
  if (plan.light) lighting(world, plan, source)
  if (!plan.front) return
  const near = sprites.slice(3)
  if (hasProps) near.splice(2, 0, { file: 'near', w: 128, h: 128 })
  if (!near.length) return
  // Stagger the moments when foreground objects cross the center of the camera.
  let i = 0
  for (let camera = -136; camera < world.span + 172; camera += 182 + random() * 60) {
    const f = near[i % near.length],
      rate = i % 2 ? 1.19 : 1.44
    const h = min(round((i % 2 ? 96 : 132) * (1 + random() * 0.17)), round((191 * f.h) / f.w))
    const w = round((h * f.w) / f.h)
    const visible = round(h * (0.77 + random() * 0.12))
    const x = i === 0 ? 48 - w : 256 + camera * rate - w / 2
    world.front.push(
      layer(f.file, x, 288 - visible, w, h, rate, 0.98, {
        r: 0.69,
        g: 0.62,
        b: 0.81,
        drift: 1.5,
        speed: 0.8,
        phase: random() * 2 * Math.PI,
      }),
    )
    i++
  }
}
