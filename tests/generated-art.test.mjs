import test from 'node:test'
import assert from 'node:assert/strict'
import { enemySheet, compassSheets } from '../core/generated-art.mjs'
import { encodeRGBA, decodeImage } from '../core/png.mjs'

function sheet(size, color) {
  const edge = size + 16,
    width = edge * 4,
    height = edge * 2
  const pixels = Buffer.alloc(width * height * 4)
  for (let i = 0; i < 8; i++)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const u = (i % 4) * edge + 8 + x,
          v = Math.floor(i / 4) * edge + 8 + y
        pixels.writeUInt32BE(color(x, y, i), (v * width + u) * 4)
      }
  return encodeRGBA({ width, height, pixels })
}

test('Actor reduction rejects specks, fills pinholes and ignores invisible RGB', () => {
  // Each 3×3 square becomes one pixel. Its centre contradicts the other eight samples.
  const source = sheet(126, (x, y) => {
    const center = x % 3 === 1 && y % 3 === 1
    const hole = x >= 60 && x < 66 && y >= 60 && y < 66
    return center === hole ? 0x993311ff : 0x00ff0000
  })
  const { pixels, width } = decodeImage(enemySheet(source), 'enemy')
  const at = (x, y) => pixels.readUInt32BE((y * width + x) * 4)
  assert.equal(at(20, 20), 0x993311ff)
  assert.equal(at(31, 28), 0)
  assert.equal(at(32, 49), 0x993311ff)
  assert.equal(at(32, 50), 0)
})

test('Idle, walk and run use one compact palette with hard alpha', () => {
  const files = {}
  for (const [phase, name] of ['rest', 'contact', 'passing', 'opposite'].entries())
    files[name] = sheet(168, (x, y) => x * 0x1000000 + y * 0x10000 + phase * 0x4400 + 255)
  const colors = new Set()
  for (const bytes of compassSheets(files)) {
    const { pixels, width } = decodeImage(bytes, 'actor')
    for (const frame of [0, 6, 12])
      for (let y = 0; y < 160; y++)
        for (let x = 0; x < 160; x++) {
          const offset = (y * width + frame * 160 + x) * 4
          if (!pixels[offset + 3]) continue
          assert.equal(pixels[offset + 3], 255)
          colors.add(pixels.readUInt32BE(offset))
        }
  }
  assert.ok(colors.size > 8 && colors.size <= 32, 'actor palette size: ' + colors.size)
})

test('Enlarging a small pixel sprite preserves the original swatches and the foot anchor', () => {
  const source = sheet(21, (x) => (x < 10 ? 0xf3ee00ff : 0x17062cff))
  const { pixels, width } = decodeImage(enemySheet(source), 'small')
  const row = Array.from({ length: 64 }, (_, x) => pixels.readUInt32BE((49 * width + x) * 4))
  assert.deepEqual([...new Set(row)], [0, 0xf3ee00ff, 0x17062cff])
  assert.equal(pixels.readUInt32BE((50 * width + 32) * 4), 0)
})
