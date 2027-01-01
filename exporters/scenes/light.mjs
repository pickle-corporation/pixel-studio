import { decodeImage } from '../../core/png.mjs'

const clamp = (x) => Math.min(1, Math.max(0, x))
function mix(p, i, r, g, b, a) {
  p[i] = Math.round(p[i] + (Math.min(255, r) - p[i]) * a)
  p[i + 1] = Math.round(p[i + 1] + (Math.min(255, g) - p[i + 1]) * a)
  p[i + 2] = Math.round(p[i + 2] + (Math.min(255, b) - p[i + 2]) * a)
}

function dusk(p, i, x, y, fx) {
  const r = p[i],
    g = p[i + 1],
    b = p[i + 2]
  const air =
    Math.max(
      clamp(Math.min(r - 180, g - 169, b - 124) / 35),
      clamp(Math.min(b - 180, g - 145, b - r) / 58),
    ) * clamp((192 - y) / 12)
  const exposure = clamp(1.05 - Math.abs(264 - x) / 600 - Math.max(y - 256, 0) / 195)
  const lum = (r * 0.31 + g * 0.58 + b * 0.11) * exposure
  const top = clamp(y / 176)
  const d = Math.hypot(x - 156, y - 152)
  mix(
    p,
    i,
    air * (221 + top * 34) + (1 - air) * (18 + lum * 1.22 + r * 0.18),
    air * (88 + top * 113) + (1 - air) * (10 + lum * 0.77),
    air * (90 + top * 19) + (1 - air) * (43 + lum * 0.16 + b * 0.15),
    fx.sunset,
  )
  mix(p, i, 255, 207, 106, clamp(1 - d / 165) * air * fx.sunset)
  mix(p, i, 255, 254, 205, clamp(29 - d) * air * fx.sunset)
  const leaf =
    clamp((g - b - 12) / 46) * clamp((g - r + 26) / 32) * clamp((162 - y) / 65) * (1 - air)
  mix(p, i, 255, 187, 49, leaf * clamp(1 - d / 360) * fx.leaves * 0.82)
}

function haze(p, i, x, y, fx) {
  const slope = Math.abs((x * 680) / 640 - 365)
  const depth = clamp(1 - ((y * 380) / 360 + slope * 0.42 - 72) / 392)
  const sky = clamp((p[i + 2] - p[i + 1] + 10) / 45)
  const distance = clamp(depth * 0.94 + sky * 0.25)
  mix(
    p,
    i,
    108 + distance * 87,
    170 + distance * 57,
    239 + distance * 14,
    fx.haze * 0.8 * distance ** 1.65,
  )
}

function harbor(scene) {
  const { pixels, width, height } = decodeImage(
    Buffer.from(scene.artwork['titan-land'], 'base64'),
    'harbor',
  )
  return (p, i, x, y, fx) => {
    if (!p[i + 3]) return
    const silver = clamp((p[i + 2] - p[i] + 28) / 45) * clamp((p[i + 1] - 46) / 100)
    const u = clamp(0.65 - (0.48 * x) / 640 + 0.11 * Math.sin(y * 0.08))
    const v = clamp(0.22 + 0.55 * ((y / 360) % 0.5) + 0.07 * Math.sin(x * 0.057))
    const j = (Math.floor(v * (height - 1)) * width + Math.floor(u * (width - 1))) * 4
    mix(p, i, pixels[j], pixels[j + 1], pixels[j + 2], silver * 0.6 * fx.reflection)
  }
}

export function lightPass(scene, key) {
  const fx = scene.effects
  if (key === 'grove-woods' && fx.sunset) return dusk
  if (key === 'summit-land' && fx.haze) return haze
  if (key === 'titan-mech' && fx.reflection) return harbor(scene)
  if (key === 'snow-land' && fx.contrast) return (p, i) => mix(p, i, 7, 15, 62, 0.27 * fx.contrast)
  if (key === 'sanctum-ruins' && fx.rays)
    return (p, i, x, y) => {
      const u = x + y * 0.7 - 418
      const shaft = clamp(1 - Math.abs(u) / 75) ** 2
      mix(
        p,
        i,
        255,
        253,
        196,
        fx.rays * shaft * (0.42 + 0.12 * Math.cos(u * 0.3)) * clamp((320 - y) / 78),
      )
    }
}

export function grade({ width, height, pixels }, pass, effects) {
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      pass(pixels, (y * width + x) * 4, (x * 640) / width, (y * 360) / height, effects)
}
