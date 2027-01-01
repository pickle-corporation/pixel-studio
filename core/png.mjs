import { crc32, inflateSync, deflateSync } from 'node:zlib'
import { check } from './io.mjs'

// V5.0 accepts non-interlaced RGB and RGBA PNGs with 8 bits per channel.
function unpack(bytes, file, maxPixels = 33554432) {
  const fail = (why) => file + ' · PNG ' + why
  check(bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a', fail('invalid'))
  let width,
    height,
    stride,
    end = false,
    i = 8
  const data = []
  while (i + 12 <= bytes.length) {
    const n = bytes.readUInt32BE(i)
    const type = bytes.toString('latin1', i + 4, i + 8)
    const next = i + n + 12
    check(
      next <= bytes.length &&
        crc32(bytes.subarray(i + 4, next - 4)) === bytes.readUInt32BE(next - 4),
      fail('corrupt · ' + type),
    )
    const part = bytes.subarray(i + 8, next - 4)
    if (i === 8) {
      check(type === 'IHDR' && n === 13, fail('missing IHDR'))
      width = part.readUInt32BE(0)
      height = part.readUInt32BE(4)
      check(width && height && width * height <= maxPixels, fail('too large or empty'))
      check(
        part[8] === 8 && [2, 6].includes(part[9]) && part[10] + part[11] + part[12] === 0,
        fail('requires non-interlaced 8-bit RGB or RGBA'),
      )
      stride = 1 + width * (part[9] === 6 ? 4 : 3)
    } else if (type === 'IDAT') data.push(part)
    else if (type === 'IEND') {
      end = n === 0 && next === bytes.length
      break
    } else {
      check(
        type !== 'acTL' && (type === 'PLTE' || /^[a-z]/.test(type)),
        fail('unsupported chunk · ' + type),
      )
    }
    i = next
  }
  check(end && data.length, fail('incomplete'))
  const raw = inflateSync(Buffer.concat(data), { maxOutputLength: height * stride })
  check(raw.length === height * stride, fail('inconsistent dimensions'))
  for (let y = 0; y < height; y++) check(raw[y * stride] <= 4, fail('invalid filter'))
  return { width, height, stride, raw }
}

export function inspectPNG(bytes, file) {
  const { width, height } = unpack(bytes, file)
  return [width, height]
}

function paeth(a, b, c) {
  const p = a + b - c,
    da = Math.abs(p - a),
    db = Math.abs(p - b),
    dc = Math.abs(p - c)
  return da <= db && da <= dc ? a : db <= dc ? b : c
}

export function decodeRGBA(bytes, file, maxPixels) {
  const image = unpack(bytes, file, maxPixels)
  check(
    image.stride === 1 + image.width * 4,
    file + ' · image generation requires a transparent RGBA PNG',
  )
  return unfilter(image)
}

export function decodeImage(bytes, file, maxPixels) {
  return unfilter(unpack(bytes, file, maxPixels))
}

function unfilter({ width, height, stride, raw }) {
  const channels = (stride - 1) / width
  const pixels = Buffer.alloc(width * height * 4, channels === 3 ? 255 : 0)
  const line = width * 4
  for (let y = 0; y < height; y++) {
    const filter = raw[y * stride]
    for (let i = 0, j = y * line; i < stride - 1; i++, j++) {
      if (channels === 3 && j % 4 === 3) j++
      const a = i >= channels ? pixels[j - 4] : 0,
        b = y ? pixels[j - line] : 0,
        c = y && i >= channels ? pixels[j - line - 4] : 0
      const prediction =
        filter === 1
          ? a
          : filter === 2
            ? b
            : filter === 3
              ? (a + b) >> 1
              : filter === 4
                ? paeth(a, b, c)
                : 0
      pixels[j] = raw[y * stride + i + 1] + prediction
    }
  }
  return { width, height, pixels }
}

function chunk(name, bytes) {
  const data = Buffer.alloc(bytes.length + 12)
  data.writeUInt32BE(bytes.length)
  data.write(name, 4, 'ascii')
  data.set(bytes, 8)
  data.writeUInt32BE(crc32(data.subarray(4, -4)), data.length - 4)
  return data
}

export function encodeRGBA({ width, height, pixels }) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 6
  const line = width * 4
  check(pixels.length === line * height, 'Invalid RGBA size')
  const raw = Buffer.alloc(height * (line + 1))
  for (let y = 0; y < height; y++)
    raw.set(pixels.subarray(line * y, line * (y + 1)), y * (line + 1) + 1)
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
