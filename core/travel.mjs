import { pose, directions, width, height, pivot, actions } from './models/traveler.mjs'
import { encodeRGBA } from './png.mjs'
export function travelAtlas(backpack = true) {
  const clips = []
  const columns = 16,
    w = width * columns,
    h = height * directions.length * Object.keys(actions).length
  const pixels = Buffer.alloc(w * h * 4)
  for (const [action, { count, ms, stride }] of Object.entries(actions))
    for (const direction of directions) {
      const frames = []
      const y = clips.length * height
      for (let i = 0; i < count; i++) {
        const x = i * width,
          frame = pose(direction, action, i / count, backpack)
        for (let row = 0; row < height; row++)
          frame.pixels.copy(pixels, 4 * ((y + row) * w + x), 4 * row * width, 4 * (row + 1) * width)
        frames.push({ x, y, ms, pivot, points: frame.points, contacts: frame.contacts })
      }
      clips.push({ id: action + '-' + direction, action, direction, stride, loop: true, frames })
    }
  return {
    id: 'rowan',
    title: 'Rowan',
    size: [width, height],
    pivot,
    directions,
    clips,
    png: encodeRGBA({ width: w, height: h, pixels }).toString('base64'),
  }
}
