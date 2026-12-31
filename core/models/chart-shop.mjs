import { noise } from '../isometric.mjs'
const { sin, cos, PI, abs, sqrt, floor, min, max, hypot } = Math
const ink = '#110f22'
// Geometry and textures authored for La Boussole (P2 C).
export function chartShop(
  { layer, box, face, front, badge },
  { stone, wood, copper, sun, tile, red, blue, plaster },
  { sign, light, door },
  angle = door ? 90 : 0,
) {
  function brick(x, y, z, w, d, h) {
    box(x, y, z, w, d, h, stone, 1)
    for (let row = 0; row < h; row += 7) {
      for (let a = -((row / 7) % 2) * 9; a < w; a += 18) {
        let u = max(a, 0),
          b = min(w, a + 18)
        if (b - u > 1)
          box(
            x + u,
            y + d - 1,
            z + row,
            b - u,
            2,
            min(7, h - row),
            stone,
            3 + (noise(u, row) % 2),
            1,
          )
      }
      for (let a = -((row / 7) % 2) * 8; a < d; a += 16) {
        let u = max(a, 0),
          b = min(d, a + 16)
        if (b - u > 1)
          box(
            x + w - 1,
            y + u,
            z + row,
            2,
            b - u,
            min(7, h - row),
            stone,
            3 + (noise(u, row) % 2),
            1,
          )
      }
    }
  }
  layer('foundation')
  brick(-1, -1, 0, 98, 74, 14)
  for (let j = 0; j < 3; j++) box(9, 73 + 5 * j, 0, 36, 5, 14 - j * 4, stone, 4, 1)
  layer('interior')
  face(
    [0, 0, 14],
    [96, 0, 0],
    [0, 72, 0],
    (u, v) =>
      wood[
        floor(v) % 7 === 0 || floor(u + 17 * floor(v / 7)) % 34 === 0
          ? 1
          : 3 + (noise(u / 6, v / 7) % 2)
      ],
  )
  box(0, 0, 14, 96, 3, 65, plaster, 3)
  box(0, 0, 14, 3, 72, 65, plaster, 3)
  for (let i = 0; i < 4; i++) box(i * 30, 2, 14, 5, 4, 65, wood, 3)
  for (let j = 0; j < 3; j++) box(1, j * 32, 14, 5, 5, 65, wood, 3)
  function shelf(x, y, w, h) {
    box(x, y, 14, w, 3, h, wood, 1)
    for (let a of [0, w - 3]) box(x + a, y, 14, 3, 9, h, wood, 3)
    for (let z = 15; z < 14 + h; z += 12) {
      box(x, y, z, w, 10, 2, wood, 4, 1)
      if (z + 10 > 14 + h) break
      for (let b = 3; b < w - 5; b += 3) {
        let a = noise(b, z, x)
        if (a % 8 === 0) continue
        box(
          x + b,
          y + 4,
          z + 2,
          3,
          4,
          5 + (a % 6),
          [red, sun, tile, plaster, wood][a % 5],
          3 + (a % 2),
        )
      }
    }
    box(x - 1, y - 1, 14 + h, w + 2, 11, 3, wood, 3)
  }
  shelf(9, 5, 37, 48)
  shelf(49, 4, 40, 48)
  shelf(3, 43, 24, 39)
  box(33, 24, 14, 43, 17, 14, wood, 3, 1)
  box(32, 23, 28, 45, 19, 3, wood, 4)
  box(39, 26, 31, 16, 10, 1, plaster, 4)
  for (let k = 0; k < 4; k++) box(60 + k * 2, 30, 31 + k * 2, 9, 7, 2, [red, tile][k % 2], 3)
  for (let j = 0; j < 2; j++) box(10 + j * 6, 51, 55, 3, 3, 4, sun, 4)
  box(29, 48, 14, 10, 9, 11, wood, 3)
  box(28, 47, 25, 12, 11, 2, wood, 4)
  box(32, 50, 27, 4, 4, 8, sun, 5)
  box(31, 49, 35, 6, 6, 2, copper, 4)
  face(
    [10, 59, 14.1],
    [36, 0, 0],
    [0, 13, 0],
    (u, v, w, h) => red[min(u, v, w - u, h - v) < 2 ? 5 : 3],
  )

  layer('timber')
  const arch = (u) => (u >= 12 && u < 42 ? 49 + sqrt(max(0, 225 - (u - 27) ** 2)) : 0)
  front(0, 72, 14, 96, 66, (u, v) => {
    const z = v + 14
    if (z < arch(u) || (u > 49 && u < 89 && z > 22 && z < 66)) return null
    if ((u < 46 && z < 54) || (u < 46 && hypot(u - 27, z - 49) < 19)) return wood[1]
    return plaster[z > 72 ? 2 : noise(u / 3, z / 2) % 15 === 0 ? 3 : 4]
  })
  face([96, 0, 14], [0, 72, 0], [0, 0, 66], (u, v) =>
    u > 7 && u < 65 && v > 8 && v < 52 ? null : plaster[v > 56 ? 1 : 3],
  )

  for (let x of [-1, 43, 90]) box(x, 69, 14, 6, 5, 66, wood, 3, 1)
  for (let y of [-1, 66]) box(92, y, 14, 6, 6, 66, wood, 3, 1)
  for (let z of [14, 68, 76]) {
    box(46, 70, z, 49, 4, 5, wood, 3, 1)
    box(93, 1, z, 5, 70, 5, wood, 3, 1)
  }
  for (let x of [6, 42]) box(x, 70, 14, 5, 5, 36, wood, 3, 1)
  front(5, 75, 48, 44, 23, (u, v) => {
    let r = hypot(u - 22, v - 1)
    if (r < 15 || r > 21) return
    return wood[
      r < 16 || r > 20 || ((Math.atan2(v - 1, u - 22) + PI) * 7) % 1 < 0.075 ? 1 : r > 19 ? 5 : 3
    ]
  })
  box(24, 73, 62, 6, 4, 8, copper, 4)
  layer('windows')
  function pane(side) {
    const w = side ? 58 : 40,
      p = light ? sun : blue
    const paintGlass = (u, v) => {
      const a = side ? w - u : u,
        b = v
      let t = b >= 36 ? 1 : b > 26 ? 2 : 3
      if ((a + 2 * b) % 28 < 3) t++
      if ((b >= 13 && b < 15) || (b >= 30 && b < 32)) t = 1
      if (!side) {
        const x = a - 20,
          y = b - 19
        if (b < 4) t = 1
        if (abs(y + 0.34 * x) < 3 && abs(x) < 13) t = abs(y + 0.34 * x) < 1 ? 6 : 5
        if (abs(x - 11) < 2 && abs(y + 4) < 5) t = 5
        if ((abs(x + y * 0.37) < 1 || abs(x - y * 0.37) < 1 || abs(x) < 1) && y < 0 && y > -16)
          t = 4
        for (let i = 0; i < 4; i++) if (hypot(a - 4 - i * 2.7, b - 4 - (i % 2) * 4) < 2.5) t = 5
        if (hypot(a - 26, b - 36) < 4) t = 4
      } else {
        if (b < 11 && floor(a / 4) % 3 && b < 7 + (floor(a / 4) % 4)) t = 4
        let r = hypot(a - 20, b - 24)
        if (r < 8) t = r < 6 ? 3 : 6
        if (abs(a - 20) < 1 && abs(b - 24) < 11) t = 5
        for (let k = 0; k < 3; k++) if (hypot(a - 38 - k * 6, b - 18) < 3) t = 5
        if (b > 32 && b < 36 + (floor(a / 4) % 5) && floor(a / 4) % 3) t = 4
      }
      if (light) t = min(6, t + Number(t >= 4))
      if (!light && t === 5) return stone[4]
      return p[t]
    }
    if (!side) front(49, 72.1, 22, w, 44, paintGlass)
    else face([96.1, 7, 22], [0, w, 0], [0, 0, 44], paintGlass)
  }
  pane(false)
  pane(true)
  layer('frames')
  for (let z of [19, 64]) {
    box(47, 71, z, 44, 5, 4, wood, 4, 1)
    box(95, 4, z, 6, 64, 4, wood, 4, 1)
  }
  for (let x of [48, 61, 75, 88]) box(x, 72, 22, 2, 2, 43, wood, 4)
  for (let y of [6, 20, 35, 50, 64]) box(96, y, 22, 2, 2, 43, wood, 4)
  box(49, 72, 48, 41, 2, 2, wood, 4)
  box(96, 7, 48, 2, 59, 2, wood, 4)
  layer('door')
  const radians = (angle * PI) / 180,
    dx = cos(radians),
    dy = sin(radians)
  const gate = (u, v) => [12 + dx * u - dy * v, 73 + dy * u + dx * v, 14]
  for (let offset of [-1, 1]) {
    face(gate(0, offset), [dx * 30, dy * 30, 0], [0, 0, 51], (u, v) => {
      const h = 35 + sqrt(max(0, 225 - (u - 15) ** 2))
      if (v > h) return
      if (u < 1 || u >= 29 || v < 1 || v > h - 1) return ink
      if (hypot(u - 25, v - 21) < 2.35) return sun[u > 25 ? 4 : 6]
      if (abs(u - 25) < 1.5 && v > 15 && v < 21) return sun[3]
      if ((abs(v - 9) < 1.5 || abs(v - 34) < 1.5) && u < 21) return u % 6 < 1.5 ? copper[5] : red[1]
      return red[u % 6 < 1 ? 1 : u % 6 < 2 ? 4 : v > 40 ? 2 : 3]
    })
  }
  face(gate(30, -1), [-2 * dy, 2 * dx, 0], [0, 0, 35], red[1])
  for (let i = 0; i < 30; i++) {
    const h = (t) => 35 + sqrt(max(0, 225 - (t - 15) ** 2))
    const pos = gate(i, -1)
    pos[2] += h(i)
    face(pos, [dx, dy, h(i + 1) - h(i)], [-dy * 2, dx * 2, 0], red[4])
  }
  layer('roof')
  front(-2, 73, 77, 100, 47, (u, v) => {
    const r = abs(u - 50)
    if (v > 44 - r * 0.88) return
    if (r < 3 || v < 5 || abs(v - r * 1.14 + 8) < 2.6) return wood[r < 1 ? 4 : 2]
    return plaster[v > 39 - r * 0.88 ? 2 : 4]
  })
  box(-3, 70, 74, 103, 7, 6, wood, 3, 1)
  box(96, -3, 74, 6, 79, 6, wood, 2, 1)
  for (let k of [-1, 1]) {
    const a = [k * 56, 0, -49]
    face([48, -6, 125], a, [0, 84, 0], (u, v, w, h) => {
      const row = floor(u / 9),
        t = (v + (row % 2) * 6) % 12,
        edge = u % 9
      const bottom = 9 - abs(t - 6) * 0.46,
        dist = bottom - edge
      if (u < 3 || v < 1 || v > h - 2 || w - u < 2) return tile[0]
      if (k < 0) return tile[2]
      if ((dist > 0 && dist < 1) || (t < 1 && dist >= 0)) return tile[0]
      if (dist >= 1 && dist < 2.1) return tile[5 + (row % 3 === 0 ? 1 : 0)]
      const seed = noise(floor((v + (row % 2) * 6) / 12), row) % 4
      return tile[dist < 0 || edge < 1.5 ? 1 : seed === 0 ? 4 : seed === 1 ? 2 : 3]
    })
    face(
      [48, 78, 125],
      a,
      [0, 0, -6],
      (u, v, w) => wood[v < 1 ? 5 : v > 4 || u > w - 2 ? 0 : v < 2 ? 4 : 2],
    )
  }
  box(101, -6, 70, 3, 84, 6, wood, 3)
  for (let j = 0; j < 7; j++) box(45, -6 + 12 * j, 122, 6, 12, 6, copper, 4, 1)
  brick(72, 10, 92, 15, 14, 30)
  box(70, 8, 121, 19, 18, 6, copper, 3)
  face([73, 11, 127.1], [13, 0, 0], [0, 12, 0], ink)
  box(46, 71, 126, 4, 5, 9, copper, 4)
  badge(48, 75, 131, 5, (a, b, r) => (r > 5 ? null : r > 4 ? ink : sun[a + b < 0 ? 5 : 3]))
  badge(48, 75, 142, 10, (a, b, r) =>
    r > 10 || hypot(a - 4, b + 4) < 8 ? null : r > 9 ? ink : sun[a + b > 3 ? 3 : r > 7 ? 5 : 4],
  )
  layer('sign')
  const side = sign
  if (side) box(96, 1, 76, 18, 3, 3, copper, 5)
  else box(-15, 71, 81, 18, 3, 3, copper, 5)
  const x = side ? 110 : -9,
    y = side ? 2 : 74
  box(x - 1, y - 1, side ? 67 : 74, 2, 2, 9, sun, 3)
  badge(x, y, side ? 55 : 62, 14, (a, b, r) => {
    if (r > 14) return
    if (r > 13) return ink
    if (r > 11) return sun[a + b < 0 ? 5 : 3]
    const u = abs(a),
      v = abs(b)
    if (min(u, v) * 5.5 + max(u, v) < 11 || abs(u - v) * 5 + u + v < 11)
      return sun[a > 0 === b > 0 ? 4 : 6]
    return blue[r > 10 ? 0 : 1]
  })
}
