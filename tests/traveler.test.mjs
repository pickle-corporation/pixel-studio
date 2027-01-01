import test from 'node:test'
import assert from 'node:assert/strict'
import { directions, pose, width, height } from '../core/models/traveler.mjs'
import { head, headPalette } from '../core/models/head.mjs'
import { travelAtlas } from '../core/travel.mjs'

test('Rowan retains a single face and hair silhouette per view', () => {
  assert.equal(new Set(directions.map((d) => pose(d).pixels.toString('base64'))).size, 8)
  for (const d of directions) {
    const view = head(d)
    assert.equal(view.length, 17)
    for (const row of view) {
      assert.equal(row.length, 17)
      assert.ok([...row].every((k) => k === '.' || Object.hasOwn(headPalette, k)))
    }
    const { pixels, contacts } = pose(d)
    assert.equal(pixels.length, width * height * 4)
    assert.equal(contacts.length, 2)
  }
})
test('all views have grounded walks, airborne runs and planted heels', () => {
  const { clips } = travelAtlas()
  assert.equal(clips.length, 24)
  assert.equal(clips.flatMap((c) => c.frames).length, 320)
  for (const c of clips) {
    assert.equal(
      c.frames.some((f) => !f.contacts.length),
      c.action === 'run',
    )
    if (!c.stride) continue
    const angle = (directions.indexOf(c.direction) * Math.PI) / 4
    for (const [index, f] of c.frames.entries()) {
      if (!f.contacts.includes('right')) continue
      const distance = (index * c.stride) / c.frames.length
      const key = index >= c.frames.length * 0.3 ? 'rightToe' : 'rightHeel'
      const [x, y] = f.points[key],
        [u, v] = c.frames[0].points[key]
      assert.ok(Math.abs(x + distance * Math.cos(angle) - u) <= 1.1)
      assert.ok(Math.abs(y + distance * 0.405 * Math.sin(angle) - v) <= 3)
    }
  }
})
test('hair and face pixels stay anchored throughout every cycle', () => {
  for (const d of directions)
    for (const action of ['idle', 'walk', 'run']) {
      const mask = head(d)
      for (let i = 0; i < 16; i++) {
        const {
          pixels,
          points: {
            neck: [x, y],
          },
        } = pose(d, action, i / 16)
        mask.forEach((row, j) =>
          [...row].forEach((key, k) => {
            if (key !== '.')
              assert.equal(
                pixels.readUInt32BE(((y + j - 14) * width + x + k - 8) * 4),
                parseInt(headPalette[key].slice(1) + 'ff', 16),
              )
          }),
        )
      }
    }
})
