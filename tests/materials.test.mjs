import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { decodeImage, decodeRGBA, encodeRGBA } from '../core/png.mjs'
import { material } from '../exporters/scenes/materials.mjs'

const source = (key) => readFileSync('viewer/studies/' + key + '.png')

test('focus softens the castle while preserving the sharp ledge', () => {
  const key = 'spire-range'
  const png = source(key)
  const scene = { effects: { focus: 1 } }
  assert.throws(() => decodeRGBA(png, key), /RGBA/)
  const before = decodeImage(png, key)
  const after = decodeRGBA(material(scene, { key }, png), key)
  function detail({ pixels }) {
    let contrast = 0
    for (let i = 4; i < pixels.length; i += 4) contrast += Math.abs(pixels[i] - pixels[i - 4])
    return contrast
  }
  assert.ok(detail(after) < detail(before))
  const ledge = source('spire-ledge')
  assert.equal(material(scene, { key: 'spire-ledge' }, ledge), ledge)
})

test('weathering varies without changing cutout silhouettes', () => {
  for (const key of ['titan-mech', 'relic-truck']) {
    const png = source(key)
    const apply = (wear) => material({ effects: { wear } }, { key }, png)
    assert.equal(apply(0), png)
    const original = decodeRGBA(png, key).pixels
    let previous = 0
    for (const amount of [0.3, 1]) {
      const changed = decodeRGBA(apply(amount), key).pixels
      let difference = 0
      for (let i = 0; i < original.length; i += 4) {
        if (changed[i + 3] !== original[i + 3]) assert.fail('Changed silhouette')
        difference += Math.abs(changed[i] - original[i])
      }
      assert.ok(difference > previous)
      previous = difference
    }
  }
})

test('compositions keep weathering in the requested patch', () => {
  const w = 640,
    h = 360
  const pixels = Buffer.alloc(w * h * 4, 255)
  const scene = {
    effects: { wear: 1 },
    components: [{ kind: 'wear', x: 180, y: 250, w: 60, h: 40 }],
  }
  const out = material(
    scene,
    { key: 'land', x: 0, y: 0, w, h },
    encodeRGBA({ width: w, height: h, pixels }),
  )
  const changed = decodeRGBA(out, 'land').pixels
  let count = 0
  for (let i = 0; i < w * h; i++) {
    if (changed[i * 4] === 255) continue
    const x = i % w,
      y = Math.floor(i / w)
    assert.ok(x >= 150 && x < 210 && y >= 230 && y < 270)
    count++
  }
  assert.ok(count > 0)
})

test('low sun warms the clearing and haze fades the distant peaks', () => {
  const size = { width: 640, height: 360 }
  const pixels = Buffer.alloc(size.width * size.height * 4, 255)
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = 75
    pixels[i + 1] = 149
    pixels[i + 2] = 92
  }
  const input = encodeRGBA({ ...size, pixels })
  const render = (key, effects) => decodeRGBA(material({ effects }, { key }, input), key).pixels
  const grove = render('grove-woods', { sunset: 1, leaves: 1 })
  const grass = 4 * (290 * 640 + 293)
  assert.ok(grove[grass] > grove[grass + 1])
  const mountain = render('summit-land', { haze: 1 })
  assert.ok(mountain[293 * 4 + 2] > mountain[grass + 2] + 80)
  assert.equal(material({ effects: { haze: 0 } }, { key: 'summit-land' }, input), input)
})
