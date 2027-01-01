import { deflateSync } from 'node:zlib'
import { animationDocument } from '../../core/animation-aseprite.mjs'
import { decodeRGBA } from '../../core/png.mjs'
import { json } from '../../core/io.mjs'

export function fieldFiles(asset) {
  const { png, ...actor } = asset.variants[0]
  const bytes = Buffer.from(png, 'base64')
  const sheet = decodeRGBA(bytes, actor.id)
  const [w, h] = actor.size
  const cels = [],
    tags = [],
    stops = [0]
  for (const clip of actor.clips) {
    const first = cels.length
    for (const { x, y, ms } of clip.frames) {
      const frame = Buffer.alloc(w * h * 4)
      for (let row = 0; row < h; row++) {
        const start = ((y + row) * sheet.width + x) * 4
        sheet.pixels.copy(frame, row * w * 4, start, start + w * 4)
      }
      cels.push([frame])
      stops.push(stops.at(-1) + ms)
    }
    tags.push({ first, last: cels.length - 1, loop: true, key: clip.id })
  }
  const writer = animationDocument({ w, h, cels, tags, stops, parts: [actor.title] })
  let data = writer.next()
  while (!data.done) data = writer.next(deflateSync(data.value))
  const prefix = 'reviews/characters/' + actor.id + '/'
  return [
    { file: prefix + 'sheet.png', bytes },
    { file: prefix + 'sheet.json', bytes: Buffer.from(json(actor)) },
    { file: prefix + 'rowan.aseprite', bytes: Buffer.from(data.value) },
  ]
}
