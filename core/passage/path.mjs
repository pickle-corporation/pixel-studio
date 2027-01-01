import { decodeImage } from '../png.mjs'
import { check } from '../io.mjs'

// Find two parallel edges enclosing the requested open path. Vote across
// vertical slices so a single bright landmark cannot attract the whole fit.
export function fitPath(bytes) {
  const { width, height, pixels } = decodeImage(bytes, 'landscape', 8000000)
  check(
    width >= 640 && height >= 360 && Math.abs(width / height - 16 / 9) < 0.08,
    'Use a 16:9 landscape of at least 640 by 360',
  )
  const columns = Array.from({ length: 44 }, (_, i) => {
    const x = 50 + 20 * i,
      at = (y) => 4 * (Math.floor((y * height) / 540) * width + Math.floor((x * width) / 960))
    const distance = (a, b) =>
      Math.min(
        95,
        Math.abs(pixels[a] - pixels[b]) * 0.3 +
          Math.abs(pixels[a + 1] - pixels[b + 1]) * 0.5 +
          Math.abs(pixels[a + 2] - pixels[b + 2]) * 0.2,
      )
    const edge = new Float32Array(540)
    for (let y = 6; y < 534; y++)
      edge[y] = distance(at(y - 3), at(y + 3)) + 0.65 * distance(at(y - 6), at(y + 6))
    return { x, edge }
  })
  let best = -Infinity,
    result = [189, 0.25]
  for (let step = 0; step <= 32; step++) {
    const slope = 0.16 + step * 0.005
    const scores = new Float32Array(345)
    for (const { x, edge } of columns) {
      const offset = Math.round((x - 480) * slope)
      for (let y = 60; y < 340; y++) scores[y] += Math.min(93, edge[100 + y + offset] || 0) / columns.length
    }
    for (let center = 168; center <= 262; center += 2) {
      for (let half = 26; half <= 56; half += 2) {
        const peak = (y) => (scores[y - 2] + scores[y] * 2 + scores[y + 2]) * 0.25
        const contrast =
          peak(center - half) + peak(center + half) - 0.25 * (peak(center - 10) + peak(center + 10))
        const value =
          contrast -
          0.37 * Math.abs(center - 209) -
          0.24 * Math.abs(half - 40) -
          105 * Math.abs(slope - 0.25)
        const intercept = center + 100 - 480 * slope
        if (value > best && intercept >= 161 && intercept <= 260 && intercept + 885 * slope < 507) {
          best = value
          result = [Math.round(intercept), Number(slope.toFixed(3))]
        }
      }
    }
  }
  return result
}
