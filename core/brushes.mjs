import { encodeRGBA } from './png.mjs'
import { createFlame } from '../viewer/flame.js'

function brush(width, height, opacity) {
  const pixels = Buffer.alloc(width * height * 4, 255)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = ((x + 0.5) * 2) / width - 1
      const v = ((y + 0.5) * 2) / height - 1
      const alpha = opacity(u, v, Math.hypot(u, v))
      pixels[(y * width + x) * 4 + 3] = Math.round(255 * Math.max(0, Math.min(1, alpha)))
    }
  }
  return encodeRGBA({ width, height, pixels })
}

function fire() {
  const width = 24 * 80,
    height = 86
  const pixels = Buffer.alloc(width * height * 4)
  let seed = 49,
    frame = 0
  const burn = createFlame(
    {
      createImageData: (w, h) => ({ data: Buffer.alloc(w * h * 4) }),
      putImageData({ data }) {
        for (let y = 0; y < height; y++)
          data.copy(pixels, 4 * (width * y + frame * 80), 320 * y, 320 * (y + 1))
      },
    },
    () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  )
  for (; frame < 24; frame++) burn((frame + 0.5) / 22)
  return encodeRGBA({ width, height, pixels })
}

export function brushes() {
  return {
    flame: fire(),
    glow: brush(128, 128, (x, y, r) => Math.max(0, 1 - r) ** 2),
    oval: brush(64, 64, (x, y, r) => (1 - r) * 32),
    ring: brush(96, 48, (x, y, r) => 1 - Math.abs(r - 0.91) * 15),
    vignette: brush(256, 144, (x, y, r) => Math.max(0, r - 0.36) ** 2 * 0.8),
    rays: brush(320, 180, (x, y) => {
      const u = x + y * 0.53
      const beam = Math.max(
        0,
        0.52 + 0.32 * Math.sin(16 * u) + 0.15 * Math.sin(45 * u) + 0.13 * Math.cos(88 * u),
      )
      return Math.max(0, 1 - y * y) * Math.max(0, 1 - x * x) * beam ** 3
    }),
  }
}
