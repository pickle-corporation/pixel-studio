import { grade, lightPass } from './light.mjs'
import { decodeImage, encodeRGBA } from '../../core/png.mjs'

const clamp = (v) => Math.max(0, Math.min(1, v))

function blur(input, output, length, lines, step, pitch, radius) {
  for (let line = 0; line < lines; line++) {
    for (let c = 0; c < 3; c++) {
      const start = pitch * line + c
      let sum = input[start] * (radius + 1)
      for (let k = 1; k <= radius; k++) sum += input[start + Math.min(length - 1, k) * step]
      for (let i = 0; i < length; i++) {
        output[start + step * i] = Math.round(sum / (2 * radius + 1))
        sum += input[start + Math.min(length - 1, i + radius + 1) * step]
        sum -= input[start + Math.max(0, i - radius) * step]
      }
    }
  }
}

function soften({ width, height, pixels }, strength, distantOnly) {
  const tmp = Buffer.alloc(pixels.length)
  const soft = Buffer.alloc(pixels.length)
  const r = Math.max(1, Math.round(width / 160))
  blur(pixels, tmp, width, height, 4, width * 4, r)
  blur(tmp, soft, height, width, width * 4, 4, r)
  for (let y = 0; y < height; y++) {
    const mix = strength * (distantOnly ? clamp((245 - (360 * y) / height) / 115) : 1)
    if (!mix) break
    for (let i = y * width * 4; i < (y + 1) * width * 4; i += 4)
      for (let c = i; c < i + 3; c++)
        pixels[c] = Math.round(pixels[c] + mix * (soft[c] - pixels[c]))
  }
}

function weather({ width, height, pixels }, zone, strength, truck) {
  const { x, y, w, h } = zone
  const dx = width / zone.width,
    dy = height / zone.height
  const ax = Math.max(0, Math.round(x * dx)),
    ay = Math.max(0, Math.round(y * dy))
  const bx = Math.min(width, Math.round((x + w) * dx)),
    by = Math.min(height, Math.round((y + h) * dy))
  const source = Buffer.from(pixels)
  let seed = 814
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function dab(u, v, color, alpha) {
    const right = Math.min(bx, Math.round((x + u + 1) * dx))
    const bottom = Math.min(by, Math.round((y + v + 1) * dy))
    const amount = strength * clamp(alpha)
    for (let j = Math.max(ay, Math.round((y + v) * dy)); j < bottom; j++) {
      for (let i = Math.max(ax, Math.round((x + u) * dx)); i < right; i++) {
        const k = (j * width + i) * 4
        if (pixels[k + 3] < 210) continue
        for (let c = 0; c < 3; c++)
          pixels[k + c] = Math.round(
            pixels[k + c] + amount * (((color >> (16 - 8 * c)) & 255) - pixels[k + c]),
          )
      }
    }
  }
  for (let v = 1; v < h - 1; v++) {
    for (let u = 1; u < w - 1; u++) {
      const i = Math.floor((x + u) * dx),
        j = Math.floor((y + v) * dy)
      if (i < ax || j < ay || i >= bx || j >= by) continue
      const k = (j * width + i) * 4
      if (pixels[k + 3] < 210) continue
      const red = source[k],
        green = source[k + 1]
      const channel = k + (red < green ? 1 : 0)
      const seam =
        source[channel] > 83 &&
        Math.min(source[channel - Math.ceil(dx) * 4], source[channel - Math.ceil(dy) * width * 4]) <
          source[channel] * 0.64
      const mud = clamp((v / h - 0.56 + 0.039 * Math.sin(u * 0.11) + 0.05 * rand()) * 5)
      if (truck && green > red * 1.35) dab(u, v, 0xb19272, 0.2 + 0.09 * rand())
      if (mud) dab(u, v, red + green < 86 ? 0x4f3027 : 0x975238, mud * (0.16 + 0.31 * rand()))
      if (rand() > (seam ? 0.085 : 0.0013)) continue
      const radius = 1 + rand() * 2.2
      for (let n = 0; n < radius * radius * 2; n++) {
        const a = rand() * 2 * Math.PI,
          d = radius * rand()
        const px = u + Math.round(Math.cos(a) * d),
          py = v + Math.round(Math.sin(a) * d * 0.74)
        if (rand() < 0.16) dab(px, py + 1, 0xffcb89, 0.63)
        dab(px, py, rand() < 0.6 ? 0x672b27 : 0xba512e, 0.76)
      }
      if (rand() < 0.22) for (let l = 1; l < 10; l++) dab(u, v + l, 0x923125, 0.58 - l * 0.058)
      if (rand() < 0.066)
        for (let l = 1; l < 12; l++) {
          const row = v - Math.round(l * 0.49)
          dab(u + l, row + 1, 0xffdeb3, 0.45)
          dab(u + l, row, 0x352438, 0.7)
        }
    }
  }
}

export function material(scene, layer, png) {
  const custom = layer.key === 'land'
  const truck = layer.key === 'relic-truck'
  const wear = (custom || truck || layer.key === 'titan-mech') && scene.effects.wear
  const focus = (custom || layer.key === 'spire-range') && scene.effects.focus
  const light = lightPass(scene, layer.key)
  if (!wear && !focus && !light) return png
  const image = decodeImage(png, layer.key)
  if (wear) {
    const {
      x = 320,
      y = 220,
      w = 120,
      h = 55,
    } = scene.components?.find((c) => c.kind === 'wear') ?? {}
    const width = truck ? 380 : 226,
      height = truck ? 190 : 310
    const zone = custom
      ? { x: x - w / 2 - layer.x, y: y - h / 2 - layer.y, w, h, width: layer.w, height: layer.h }
      : { x: 0, y: 0, w: width, h: height, width, height }
    weather(image, zone, wear, truck)
  }
  if (light) grade(image, light, scene.effects)
  if (focus) soften(image, focus, custom)
  return encodeRGBA(image)
}
