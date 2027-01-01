import { encodeRGBA } from '../../core/png.mjs'
import { brushes } from '../../core/brushes.mjs'
import { mistTexture } from '../../core/atmosphere.mjs'
import { fireSkin } from '../../core/character-studies.mjs'
import { paintPose, cell, pivot } from '../../core/models/actor.mjs'
import { designCharacter } from '../../core/models/brief.mjs'
import { check } from '../../core/io.mjs'
const { sin, cos, hypot, PI, round, floor, max, min, abs, atan2 } = Math,
  tau = 2 * PI
function canvas(W, H) {
  const pixels = Buffer.alloc(W * H * 4)
  function px(x, y, c, a = 255) {
    x = round(x)
    y = round(y)
    if (x < 0 || x >= W || y < 0 || y >= H) return
    const k = (y * W + x) * 4
    pixels[k] = c >> 16
    pixels[k + 1] = c >> 8
    pixels[k + 2] = c
    pixels[k + 3] = a
  }
  function box(x, y, w, h, c, a) {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) px(x + i, y + j, c, a)
  }
  function oval(x, y, w, h, c, a) {
    for (let i = -Math.ceil(w); i <= w; i++)
      for (let j = -Math.ceil(h); j <= h; j++) if ((i / w) ** 2 + (j / h) ** 2 <= 1) px(x + i, y + j, c, a)
  }
  function line(x, y, u, v, r, c) {
    const n = Math.ceil(hypot(x - u, y - v)) || 1
    for (let i = 0; i <= n; i++) oval(x + ((u - x) * i) / n, y + ((v - y) * i) / n, r, r, c)
  }
  function poly(coords, c) {
    for (let y = 0; y < H; y++) {
      let row = []
      for (let i = 0, j = coords.length - 2; i < coords.length; j = i, i += 2) {
        let [a, b] = [coords[i], coords[i + 1]],
          [u, v] = [coords[j], coords[j + 1]]
        if (y < b !== y < v) row.push(a + ((u - a) * (y - b)) / (v - b))
      }
      row.sort((a, b) => a - b)
      for (let i = 0; i < row.length; i += 2) for (let x = Math.ceil(row[i]); x < row[i + 1]; x++) px(x, y, c)
    }
  }
  return { px, box, line, oval, poly, end: () => encodeRGBA({ width: W, height: H, pixels }) }
}
const ink = 0x100d22,
  coal = 0x20172e,
  blue = 0x34304a,
  steel = 0x625167,
  copper = 0xad543b,
  gold = 0xffac49,
  sun = 0xffeb92
export function newt(prompt) {
  const fire = fireSkin(prompt)
  const { px, oval, line, box, end } = canvas(16 * 80, 6 * 56)
  const pal = {
    d: ink,
    f: 0x191833,
    b: 0x282950,
    c: 0x425183,
    l: 0x7499bb,
    o: 0xfd6922,
    r: 0xb1292c,
    y: 0xffc333,
    w: 0xfff6b0,
    z: 0xffffff,
    i: 0x00e2da,
    h: 0x236d98,
  }
  const head = [
    '     ddddddd',
    '   ddywwyyooddd',
    '  dyyoorrbccclldd',
    ' dyorddbccbddddddd',
    'doodfbbbbddwwwwdfddd',
    'dobbbbyyddwziifidhbbdd',
    'dbccbyoofdiifffidbcyyyd',
    'dcbyorfbbdhifffhdbyyood',
    'dbbrffoofbdhhhhdffoofdd',
    'dfffbyyofbfddddffffddyd',
    ' dfffoooffffdddddddwyd',
    '  dfffffffbywwwwyyyod',
    '   ddbbbbfooyyyooord',
    '     dddddrrrrrrddd',
    '          dddddd',
  ]
  for (let g = 0; g < 6; g++)
    for (let i = 0; i < 16; i++) {
      const a = (tau * i) / 16,
        run = g === 1,
        jump = g === 2,
        fall = g === 4,
        air = g >= 2 && g <= 4,
        land = g === 5
      const X = i * 80 + 50,
        Y = g * 56 + 46,
        load = land ? 3 * (1 - i / 15) : 0
      const bend = jump ? -3 : fall ? 2 : run ? 1.5 * sin(2 * a) : 0
      const hip = Y - 10 + load + (run ? 1.6 * cos(a * 2) : 0.5 * cos(a)),
        neck = hip - 3 + bend
      function leg(back, far) {
        const q = ((i + (back ? 8 : 0) + (far ? 8 : 0)) % 16) / 16
        const x = X + (back ? -10 : 8),
          y = (back ? hip : neck) + 1
        let dx = run
          ? q < 0.36
            ? 8 - 44 * q
            : -8 * cos(((q - 0.36) / 0.64) * PI)
          : (back ? -3 : 2) + (far ? 3 : -1)
        let dy = run && q > 0.36 ? -5 * sin(((q - 0.36) / 0.64) * PI) : 0
        if (air) {
          dx = (back ? -1 : 1) * (far ? 4 : 8)
          dy = jump ? (back ? -1 : -8) : fall ? (back ? -6 : 0) : -4
        }
        const foot = x + dx,
          fy = Y - 2 + dy - (far ? 1 : 0),
          kx = (x + foot) * 0.5 + (back ? 4 : -4),
          ky = y + 3
        for (const [w, c] of [
          [2.6, ink],
          [1.7, far ? coal : 0x30345a],
        ]) {
          line(x, y, kx, ky, w, c)
          line(kx, ky, foot, fy - 1, w - 0.5, c)
        }
        box(foot - 1, fy - 1, 5, 3, ink)
        px(foot + 4, fy + 1, ink)
        box(foot, fy, 3, 1, far ? copper : gold)
        px(foot + 3, fy + 1, 0xf26931)
        if (!far) {
          px(foot + 1, fy - 1, 0x966147)
          box(kx - 1, ky - 1, 3, 2, 0xee6936)
          px(kx, ky - 1, sun)
        }
      }
      leg(true, true)
      leg(false, true)
      const spine = []
      for (let k = 0; k <= 46; k++) {
        const u = k / 46,
          v = max(0, (k - 17) / 29),
          x = X + 8 - k,
          y =
            neck +
            (hip - neck) * min(1, k / 17) -
            1.4 * sin(PI * min(1, k / 17)) +
            v * 4 * sin(6.6 * v - a) -
            v * v * (8 + 3 * cos(a) + (fall ? 6 : jump ? -4 : 0))
        spine.push([x, min(Y - 4, y), 5.6 * (1 - v) + v * 0.8])
      }
      for (const [extra, color] of [
        [1.1, ink],
        [0, 0x292854],
      ])
        for (const [x, y, r] of spine) oval(x, y, r, r, color)
      for (let j = 0; j < 46; j++) {
        const [x, y, r] = spine[j]
        px(x, y - r + 1, 0x7388a9)
        px(x, y + r - 1, 0x93354b)
        if (j % 8 < 5) {
          box(x, y - r + 1, 1, r > 3 ? 3 : 1, 0xf45822)
          px(x, y - r, 0xffdf50)
        }
        if (j % 9 < 3 && r > 3) box(x, y + 1, 1, 2, 0xffb825)
      }
      function blaze(x, y, h, w) {
        for (let b = 0; b < h; b++) {
          const t = b / h,
            u = x - (run ? b * 0.61 : b * 0.22) + sin(a - t * 6) * t * 3
          const r = w * (1 - t) * (0.93 + 0.15 * sin(t * 9 + a))
          for (let m = -floor(r); m <= r; m++) {
            const f = abs(m) / (r + 0.15) + t * 0.7
            px(u + m, y - b, f < 0.28 ? 0xfffee1 : f < 0.56 ? 0xffec57 : f < 0.87 ? 0xff9421 : 0xff3a0c)
          }
        }
      }
      const [tx, ty] = spine.at(-1)
      if (fire) blaze(tx, ty, 10 + round(2 * cos(a)), 3.6)
      if (fire)
        for (let f = 0; f < 3; f++)
          blaze(X - 9 + f * 6, neck - 2 + (f % 2), 8 + round(2 * cos(a + f * 3)) + f * 2, 4.2)
      leg(true, false)
      leg(false, false)
      const hy = round(neck - 11 + (run ? 0 : cos(a)) + (jump ? -1 : 0))
      for (let j = 0; j < head.length; j++)
        for (let m = 0; m < head[j].length; m++) {
          let c = head[j][m]
          if (!g && i === 12 && m >= 10 && m <= 16 && j >= 4 && j <= 9) c = j === 7 ? 'd' : 'b'
          if (pal[c]) px(X + 1 + m, hy + j, pal[c])
        }
    }
  return end()
}
export function castSheet(prompt, design) {
  const spec = designCharacter(prompt, design)
  const width = 1280,
    height = 336,
    pixels = Buffer.alloc(width * height * 4)
  for (let row = 0; row < 6; row++)
    for (let frame = 0; frame < 16; frame++) {
      const action = row === 0 ? 'idle' : row === 1 ? 'run' : 'jump'
      const phase = row < 2 ? frame / 16 : [0.29, 0.5, 0.71, 0.83 + (0.17 * frame) / 16][row - 2]
      const src = paintPose(spec, 'e', action, phase, row === 1 ? 78 : 0).pixels
      // Anchor each pose to its lowest contact. World physics supplies the arc.
      let foot = cell - 1
      while (
        foot >= 0 &&
        !src.subarray(foot * cell * 4, (foot + 1) * cell * 4).some((c, i) => i % 4 === 3 && c)
      )
        foot--
      check(foot >= 0, 'Empty platform pose')
      for (let j = 0; j <= foot; j++)
        for (let i = 0; i < cell; i++) {
          const a = (j * cell + i) * 4
          if (!src[a + 3]) continue
          const x = 50 + round((i - pivot[0]) * 0.39),
            y = 45 - round((foot - j) * 0.39)
          check(x >= 0 && x < 80 && y >= 0, 'Platform pose outside cell')
          const b = ((row * 56 + y) * width + frame * 80 + x) * 4
          pixels.writeUInt32LE(src.readUInt32LE(a), b)
        }
    }
  return encodeRGBA({ width, height, pixels })
}
export function props(tex, world, seed) {
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function canvasForProp(w, h) {
    const brush = canvas(w, h)
    return { ...brush, end: (name) => tex(name, brush.end()) }
  }
  function cog() {
    const { px, oval, end } = canvasForProp(192, 192)
    for (let y = -96; y < 96; y++)
      for (let x = -96; x < 96; x++) {
        const d = hypot(x, y),
          a = atan2(y, x) + PI,
          j = abs(sin(a * 12)),
          spoke = abs(sin(a * 4)) * d
        const cut = j < 0.65 - (d - 82) * 0.012 ? 94 : 82
        if (d > cut || (d > 26 && d < 62 && spoke > 21 && d < 56 + min(5, (spoke - 21) * 0.4))) continue
        const bevel = sin(a) + cos(a) > 0.23
        let c = blue
        if (d >= cut - 2 || (d > 81 && j > 0.48 - (d - 82) * 0.012)) c = ink
        else if (d > 81) c = d >= cut - 4 ? (bevel ? 0xe49258 : steel) : j > 0.34 ? coal : blue
        else if (d > 78) c = bevel ? 0xbd6b4d : 0x6a3641
        else if (d > 74) c = coal
        else if (d > 71) c = bevel ? 0xf9aa54 : copper
        else if (d > 66) c = 0x653540
        else if (d > 64) c = 0xe47736
        else if (d > 60) c = ink
        else if (d > 27) c = spoke > 24 ? ink : spoke > 18 ? copper : spoke > 12 ? blue : coal
        else if (d > 23) c = ink
        else if (d > 19) c = bevel ? gold : copper
        else if (d > 16) c = 0x763a40
        else if (d > 11) c = ink
        else if (d > 9) c = gold
        else c = 0x3e2739
        px(96 + x, 96 + y, c)
      }
    for (let i = 0; i < 24; i++) {
      const x = 96 + 69 * cos((i * PI) / 12),
        y = 96 + 69 * sin((i * PI) / 12)
      oval(x, y, 3, 3, ink)
      oval(x, y, 2, 2, copper)
      px(x - 1, y - 1, sun)
    }
    end('roue')
  }
  function deck(w, mobile) {
    const { px, oval, line, box, poly, end } = canvasForProp(w, 176)
    const copper = world.hot ? 0xad543b : 0x568cb2,
      gold = world.hot ? 0xffac49 : 0x84e8fc,
      sun = world.hot ? 0xffeb92 : 0xe6ffff
    if (!mobile) {
      box(8, 20, w - 16, 165, ink)
      for (let x = 14; x < w - 10; x += 21) {
        box(x, 22, 10, 154, coal)
        box(x, 29, 2, 142, 0x823449)
        for (let y = 39; y < 171; y += 15) {
          box(x + 1, y, 8, 2, blue)
          box(x + 2, y + 2, 6, 1, copper)
        }
      }
      for (let x of [3, w - 22]) {
        box(x, 13, 19, 163, ink)
        box(x + 3, 23, 11, 153, blue)
        box(x + 3, 23, 2, 153, steel)
        for (let y of [26, 35, 67, 86, 109, 141, 150]) {
          box(x - 1, y, 21, 6, coal)
          box(x, y, 18, 1, copper)
        }
      }
      // Riveted spandrels, basalt columns and arches lit by the molten metal.
      for (let x = 28; x < w - 23; x += 39) {
        box(x - 8, 20, 19, 40, ink)
        for (let j = 0; j < 3; j++) {
          const u = x - 6 + j * 5
          box(u, 25, 3, 28, 0x54213b)
          box(u, 28, 2, 23, copper)
          box(u, 33, 1, 16, gold)
          box(u, 46, 2, 4, 0xff6a24)
        }
        for (let y of [22, 30, 44, 53]) box(x - 8, y, 19, 2, blue)
      }
      for (let side of [-1, 1]) {
        const x = side === 1 ? 2 : w - 3
        line(x, 67, x + 35 * side, 22, 4, ink)
        line(x, 66, x + 35 * side, 22, 2, steel)
        line(x, 68, x + 35 * side, 24, 1, 0x833b3c)
        for (let y of [25, 58, 77, 115]) {
          oval(x + side * 9, y, 6, 6, ink)
          oval(x + side * 9, y, 4, 4, copper)
          oval(x + side * 9, y, 2, 2, blue)
          px(x + side * 9, y - 3, gold)
        }
      }
      for (let y of [86, 94, 129]) {
        box(2, y, w - 4, 6, ink)
        box(3, y + 1, w - 6, 3, blue)
        box(3, y + 3, w - 6, 1, copper)
        for (let x = 14; x < w - 10; x += 24) box(x, y, 5, 6, coal)
      }
    } else {
      poly([3, 8, w - 3, 8, w - 19, 32, w / 2, 42, 19, 32], ink)
      poly([8, 12, w - 8, 12, w - 22, 29, w / 2, 38, 22, 29], 0x773449)
      poly([10, 14, w - 10, 14, w - 23, 27, w / 2, 35, 23, 27], coal)
      for (let i = -1; i <= 1; i++) box(w / 2 - 2 + i * 9, 25, 4, 7 - abs(i) * 2, gold)
    }
    box(0, 0, w, 17, ink)
    box(2, 2, w - 4, 9, blue)
    box(1, 1, w - 2, 2, 0xc9794b)
    box(1, 0, w - 2, 1, sun)
    for (let x = 3; x < w - 4; x += 16) {
      box(x, 3, 12, 1, steel)
      box(x + 4, 5, 9, 4, coal)
      box(x + 4, 5, 7, 1, ink)
      px(x, 6, gold)
      px(x + 1, 7, copper)
      if (rand() < 0.4) box(x, 0, 3, 1, copper)
    }
    box(2, 11, w - 4, 1, 0x8e4243)
    box(4, 14, w - 8, 1, mobile ? gold : copper)
    for (let x = 5; x < w - 8; x += 25) {
      box(x, 15, 12, 6, ink)
      box(x + 1, 15, 10, 4, 0x7d3940)
      box(x + 1, 15, 10, 1, 0xf29443)
      oval(x + 6, 17, 1, 1, coal)
    }
    if (world.snow) {
      box(1, 0, w - 2, 4, 0xc0e2fa)
      box(2, 0, w - 4, 2, sun)
      for (let x = 3; x < w - 7; x += 4) box(x, 3, 4, Math.floor(rand() * 5), 0x92c4e3)
    }
    end('p' + w + (mobile ? 'm' : ''))
  }
  function chain() {
    const { box, px, end } = canvasForProp(14, 480)
    for (let y = 0; y < 480; y += 20) {
      for (let x of [2, 9]) {
        box(x, y + 1, 4, 12, ink)
        box(x + 1, y + 2, 2, 10, blue)
        box(x + 1, y + 2, 1, 5, copper)
      }
      box(3, y, 9, 4, ink)
      box(3, y + 11, 9, 4, ink)
      box(4, y + 1, 7, 1, steel)
      box(5, y + 9, 5, 13, ink)
      box(6, y + 10, 2, 11, blue)
      box(7, y + 11, 1, 4, copper)
      px(7, y + 11, gold)
    }
    end('chaine')
  }
  function effects() {
    const lava = canvasForProp(256, 54),
      glare = canvasForProp(64, 120),
      fall = canvasForProp(18 * 12, 162),
      lamp = canvasForProp(62, 80)
    for (let y = 0; y < 54; y++)
      for (let x = 0; x < 256; x++) {
        const d = y - 3 * sin((x * tau) / 64) - 2 * sin((x * tau) / 32) - rand()
        if (d < 5) continue
        const q = sin(0.7 * d + 3 * sin((x * tau) / 64)) + sin((x * tau) / 32 + y * 0.4) + 0.48 * rand()
        lava.px(
          x,
          y,
          d < 7
            ? sun
            : d < 10
              ? gold
              : q > 1.6
                ? 0xffd350
                : q > 0.3
                  ? 0xff7020
                  : q > -0.4
                    ? 0xfd3818
                    : 0xb62924,
        )
      }
    for (let y = 0; y < 120; y++) glare.box(0, y, 64, 1, 0xff5414, 220 * (y / 120) ** 2.4)
    for (let f = 0; f < 12; f++)
      for (let y = 0; y < 162; y++)
        for (let x = 0; x < 18; x++) {
          const a = (tau * f) / 12,
            h = sin(a + y * 0.07),
            wave = sin(3 * a - y * 0.27 + x * 2) + cos(y * 0.15 - 2 * a + x * 0.6)
          const r = abs(x - 8 + h * 0.45)
          if (r > 7 + h * 0.75) continue
          fall.px(
            f * 18 + x,
            y,
            r > 6 ? 0xff4a0b : wave + 1.6 - r * 0.2 > 2 ? 0xffffaa : wave + 0.7 > 0 ? 0xffbb27 : 0xff7814,
            round(227 * (1 - y / 190)),
          )
        }
    const { oval, box, line } = lamp
    for (let x of [6, 45]) {
      box(x, 29, 11, 52, ink)
      box(x + 1, 29, 2, 46, copper)
      box(x + 5, 29, 3, 44, blue)
      box(x - 2, 67, 15, 12, coal)
      box(x - 2, 65, 15, 2, gold)
    }
    for (const [w, c] of [
      [26, ink],
      [23, copper],
      [21, blue],
      [18, ink],
      [16, gold],
      [15, coal],
    ]) {
      oval(31, 32, w, w, c)
      box(31 - w, 32, 2 * w + 1, 44, c)
    }
    for (let j = 0; j < 5; j++) box(19 + 6 * j, 27, 2, 49, ink)
    for (let j = 0; j < 8; j++) {
      const a = (j * tau) / 8
      oval(31 + 21 * cos(a), 32 + 21 * sin(a), 1.3, 1.3, sun)
    }
    for (let j = 0; j < 8; j++)
      line(
        31 + 9 * cos((j * tau) / 8),
        32 + 9 * sin((j * tau) / 8),
        31 + 12 * cos((j * tau) / 8),
        32 + 12 * sin((j * tau) / 8),
        1,
        gold,
      )
    oval(31, 32, 7, 7, copper)
    oval(31, 32, 5, 5, ink)
    oval(31, 32, 4, 4, gold)
    oval(31, 32, 2, 2, sun)
    box(2, 76, 58, 4, ink)
    box(4, 76, 54, 1, gold)
    lava.end('lave')
    fall.end('chute')
    lamp.end('soleil')
    glare.end('halo')
  }
  effects()
  const { glow, vignette, flame } = brushes()
  for (const [name, data] of Object.entries({ glow, vignette, flame, mist: mistTexture() })) tex(name, data)
  const girder = canvasForProp(36, 288)
  for (let i = 0; i < 288; i += 27) {
    for (const a of [1, -1]) {
      const x = a === 1 ? 5 : 30
      girder.line(x, i, x + a * 25, i + 27, 2, ink)
      girder.line(x, i, x + a * 25, i + 27, 1, 0x613144)
      girder.box(x - 3, i, 7, 27, ink)
      girder.box(x - 1, i, 3, 27, blue)
      girder.box(x - 2, i, 1, 27, copper)
      girder.box(x - 4, i, 9, 5, ink)
      girder.px(x, i + 2, gold)
    }
  }
  girder.end('treillis')
  cog()
  chain()
  const seen = new Set()
  for (const { w, hz } of world.platforms) {
    const name = w + (hz ? 'm' : '')
    if (!seen.has(name)) deck(w, hz)
    seen.add(name)
  }
}
