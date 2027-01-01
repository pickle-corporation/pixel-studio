import test from 'node:test'
import assert from 'node:assert/strict'
import { atmosphere, mistTexture } from '../core/atmosphere.mjs'
import { decodeImage, encodeRGBA } from '../core/png.mjs'
import { createMotion, advance, projection } from '../core/motion.mjs'
import { steerRoute } from '../core/ground.mjs'

function landscape(rgb, lamp = false) {
  const width = 160,
    height = 90
  const pixels = Buffer.alloc(width * height * 4, Buffer.from([...rgb, 255]))
  if (lamp)
    for (let y = 42; y <= 44; y++)
      for (let x = 39; x <= 41; x++) pixels.writeUInt32BE(0xffdf6aff, (y * width + x) * 4)
  return encodeRGBA({ width, height, pixels })
}

test('the palette and weather select an atmosphere without scene IDs or a title', () => {
  const warm = landscape([92, 153, 76])
  const dark = landscape([39, 22, 80])
  const cold = landscape([88, 122, 200], true)
  const violet = landscape([138, 30, 225])
  assert.equal(atmosphere('auto', warm, []).profile, 'sunlit')
  assert.equal(atmosphere('auto', dark, []).profile, 'ambient')
  assert.equal(atmosphere('auto', cold, []).profile, 'frost')
  assert.equal(atmosphere('auto', violet, []).profile, 'crystal')
  assert.equal(atmosphere('auto', warm, [{ kind: 'snow', strength: 1 }]).profile, 'frost')
  assert.equal(atmosphere('ambient', cold, []).profile, 'ambient')
  assert.throws(() => atmosphere('invalid', cold, []), /atmosphere/)
  const air = atmosphere('auto', cold, [])
  const lamps = air.layers.filter((l) => l.brush === 'lamp')
  assert.equal(lamps.length, 1)
  assert.ok(Math.hypot(lamps[0].x - 160, lamps[0].y - 172) < 9)
  assert.deepEqual(air, atmosphere('auto', cold, []))
  assert.deepEqual(
    atmosphere(
      'auto',
      cold,
      ['haze', 'rays', 'bloom'].map((kind) => ({ kind, strength: 0 })),
    ).layers,
    [],
  )
})

test('the fog texture has transparent edges and layers drift in opposite directions', () => {
  const { pixels, width, height } = decodeImage(mistTexture(), 'mist')
  const alpha = pixels.filter((v, i) => i % 4 === 3)
  assert.ok(alpha.some((a) => a > 100))
  for (let i = 0; i < width; i++) {
    assert.equal(alpha[i], 0)
    assert.equal(alpha[(height - 1) * width + i], 0)
  }
  const fog = atmosphere('ambient', landscape([70, 80, 76]), []).layers.filter(
    (l) => l.brush === 'mist',
  )
  assert.ok(fog[0].speed * fog[1].speed < 0)
})

test('an almost vertical bridge uses the back pose outbound and the front pose returning', () => {
  const field = {
    route: [
      [169, 220],
      [170, 160],
    ],
  }
  for (const [start, expected] of [
    [0, 'n'],
    [1, 's'],
  ]) {
    const player = createMotion(...field.route[start])
    for (let i = 0; i < 32; i++) {
      const { dx, dy } = steerRoute(field, player, 1 - start, projection)
      advance(player, dx, dy, true, 1 / 60)
      assert.equal(player.direction, expected)
    }
  }
})
