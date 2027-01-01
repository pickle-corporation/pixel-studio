export function createFlame(flame, rand) {
  const { sin } = Math
  const pixels = flame.createImageData(80, 86)
  const palette = [
    [237, 57, 9, 147],
    [255, 83, 10, 218],
    [255, 126, 11, 245],
    [255, 168, 18, 255],
    [255, 209, 46, 255],
    [255, 232, 99, 255],
    [255, 250, 184, 255],
  ]
  const noise = Float32Array.from({ length: 65536 }, () => rand() - 0.5)
  function field(x, y) {
    const u = Math.floor(x),
      v = Math.floor(y)
    const a = x - u,
      b = y - v
    const l = (v & 255) * 256,
      h = ((v + 1) & 255) * 256
    return (
      (1 - b) * ((1 - a) * noise[l + (u & 255)] + a * noise[l + ((u + 1) & 255)]) +
      b * ((1 - a) * noise[h + (u & 255)] + a * noise[h + ((u + 1) & 255)])
    )
  }
  function burn(t) {
    const frame = Math.floor(22 * t) / 22
    pixels.data.fill(0)
    for (let j = 0; j < 85; j++) {
      const n = j / 80
      const curl = field(8 * frame - j / 13, frame * 0.8) * (4 + n * 19) + n * 7
      for (let i = 4; i < 76; i++) {
        const u = (i - 40 - curl) / (1 - 0.35 * n)
        const turbulence =
          field(u / 8, frame * 6 - j / 13) * 0.56 +
          field(u / 4, frame * 9 - j / 7) * 0.3 +
          field(i / 2, frame * 13 - j / 3) * 0.1
        const heat =
          1.12 -
          0.039 * Math.abs(u) -
          n * 1.35 +
          turbulence +
          0.08 * sin(u * 0.62) -
          Math.max(0, 7 - j) * 0.087
        if (heat > 0)
          pixels.data.set(palette[Math.min(6, Math.floor(heat * 8))], 4 * ((85 - j) * 80 + i))
      }
    }
    flame.putImageData(pixels, 0, 0)
  }
  return burn
}
