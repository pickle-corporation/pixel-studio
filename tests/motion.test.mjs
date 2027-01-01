import test from 'node:test'
import assert from 'node:assert/strict'
import { createMotion, advance } from '../core/motion.mjs'

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`)

test('idle breathes once per 1.6 seconds without drifting', () => {
  const state = createMotion(10, 20)
  advance(state, 0, 0, true, 0.8)
  assert.equal(state.action, 'idle')
  near(state.phase, 0.5)
  advance(state, 0, 0, false, 0.8)
  near(state.phase, 0)
  assert.deepEqual([state.x, state.y], [10, 20])
})

for (const [action, stride, period] of [
  ['walk', 52, 1.12],
  ['run', 78, 0.64],
]) {
  test(`${action} covers one stride in all eight directions`, () => {
    const directions = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne']
    for (const [i, direction] of directions.entries()) {
      const state = createMotion(0, 0)
      const dx = Math.round(Math.cos((i * Math.PI) / 4))
      const dy = Math.round(Math.sin((i * Math.PI) / 4))
      const move = (dt) => advance(state, dx, dy, action === 'run', dt)
      move(0.25)
      const { x, y, phase } = state
      move(period / 2)
      near(state.phase, (phase + 0.5) % 1)
      move(period / 2)
      assert.equal(state.action, action)
      assert.equal(state.direction, direction)
      near(state.phase, phase)
      near(state.x - x, (stride * dx) / Math.hypot(dx, dy))
      near(state.y - y, (stride * 0.405 * dy) / Math.hypot(dx, dy))
    }
  })
}

test('acceleration, turning and braking preserve the step cycle', () => {
  const state = createMotion(0, 0)
  advance(state, 1, 0, false, 0.05)
  const first = state.x
  advance(state, 1, 0, false, 0.05)
  assert.ok(first > 0 && state.x > first * 2)
  const { x, phase } = state
  advance(state, 0, -1, false, 0.06)
  assert.ok(state.x > x && state.y < 0)
  assert.ok(state.phase > phase)
  assert.equal(state.direction, 'ne')
  advance(state, 0, -1, false, 0.2)
  const beforeStop = state.y
  advance(state, 0, 0, false, 0.2)
  assert.ok(state.y < beforeStop)
  const afterStop = state.y
  advance(state, 0, 0, false, 0.2)
  assert.equal(state.y, afterStop)
  assert.equal(state.action, 'idle')
  assert.equal(state.direction, 'n')
})

test('collision blocks a run, then only travel along the wall drives steps', () => {
  const state = createMotion(0, 0)
  const allowed = (x) => x <= 10 || x > 11
  advance(state, 1, 0, true, 0.5, allowed)
  assert.ok(state.x > 9 && state.x <= 10)
  const x = state.x
  advance(state, 1, 0, true, 0.1, allowed)
  near(state.x, x)
  assert.equal(state.action, 'idle')
  const phase = state.phase
  advance(state, 1, 1, true, 0.5, allowed)
  assert.equal(state.direction, 's')
  assert.ok(state.y > 0 && state.x <= 10)
  near(state.phase, (phase + state.y / 0.405 / 78) % 1)
})

test('reversing through zero speed works across different frame rates', () => {
  function reverse(frames) {
    const state = createMotion(0, 0)
    for (const dx of [1, -1]) {
      for (let i = 0; i < frames; i++) advance(state, dx, 0, true, 1 / frames)
    }
    return state
  }
  const coarse = reverse(1)
  const fine = reverse(60)
  assert.equal(coarse.direction, 'w')
  assert.equal(coarse.action, 'run')
  near(coarse.x, fine.x)
  assert.ok(Math.abs(coarse.phase - fine.phase) < 0.001)
})
