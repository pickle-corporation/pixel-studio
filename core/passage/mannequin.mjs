import {
  project,
  PI,
  tau,
  cos,
  sin,
  abs,
  max,
  min,
  add,
  mix,
  mul,
  sub,
  lerp,
  smooth,
  dot,
  unit,
  cross,
  sat,
  sqrt,
} from './rig.mjs'

import { decodeImage } from '../png.mjs'
import { atlasCells, dress } from './costume.mjs'
export function mannequin(bytes, H, atlas = false, tail = true, views = null, column = -1) {
  const { pixels: tex, width: tw, height: th } = decodeImage(bytes, 'character', 8000000)
  const alternate = views && column >= 0
  const cells = atlas ? atlasCells(tex, tw, th) : null
  if (!atlas && (tw !== 1024 || th !== 1536)) throw Error('wrong pose texture')
  const view = unit([sin(H), 0.405, cos(H)]),
    right = [cos(H), 0, -sin(H)],
    down = cross(right, view)
  const move = (a, b, t) => add(a, mul(b, t))
  const basis = (A, x, y, z) => move(move(move(A, right, x), down, y / 1.079), view, z)
  const rot = (p, v, t) =>
    add(add(mul(p, cos(t)), mul(cross(v, p), sin(t))), mul(v, dot(v, p) * (1 - cos(t))))
  const { floor, round, ceil } = Math
  function mask(pts) {
    let m = new Uint8Array(tw * th)
    for (let y = 0; y < th; y++) {
      let row = []
      for (let i = 0; i < pts.length; i += 2) {
        let j = (i + 2) % pts.length
        if (pts[i + 1] > y !== pts[j + 1] > y)
          row.push(round(lerp(pts[i], pts[j], (y - pts[i + 1]) / (pts[j + 1] - pts[i + 1]))))
      }
      row.sort((a, b) => a - b)
      for (let n = 0; n < row.length; n += 2) m.fill(1, y * tw + row[n], y * tw + row[n + 1])
    }
    return m
  }
  const masks = atlas
    ? {}
    : {
        head: mask([
          550, 170, 552, 144, 578, 122, 633, 108, 712, 109, 810, 200, 830, 337, 756, 370, 700, 322, 690, 341,
          678, 341, 648, 325, 632, 311, 621, 296, 608, 311, 599, 329, 589, 326, 586, 306, 550, 264, 523, 252,
          518, 219,
        ]),
        pony: mask([
          18, 0, 638, 0, 627, 106, 599, 113, 569, 125, 550, 148, 546, 190, 503, 229, 479, 259, 384, 324, 52,
          346,
        ]),
        scarf: mask([
          446, 319, 489, 283, 507, 246, 550, 257, 591, 303, 587, 325, 639, 354, 657, 332, 686, 344, 700, 322,
          740, 374, 708, 450, 647, 451, 603, 431, 550, 402, 497, 385, 470, 365,
        ]),
        tail: mask([
          2, 349, 219, 322, 361, 304, 445, 304, 490, 323, 533, 362, 473, 378, 408, 427, 370, 513, 171, 518,
          118, 665, 0, 670,
        ]),
        handR: mask([
          365, 739, 426, 744, 427, 781, 435, 794, 431, 831, 423, 844, 420, 871, 390, 880, 346, 835,
        ]),
        handL: mask([755, 758, 796, 727, 856, 815, 835, 880, 758, 884]),
        flap: mask([
          166, 1166, 157, 1011, 317, 873, 362, 846, 396, 867, 421, 880, 438, 811, 465, 706, 540, 663, 652,
          661, 615, 719, 548, 785, 508, 875, 460, 929, 422, 1009, 383, 1100, 280, 1042, 235, 1092, 196, 1180,
        ]),
      }
  const ink = 0x1e122b,
    clothes = 0x343e31,
    skin = 0xe88e5c,
    leather = 0x62323a
  const ring = Array.from({ length: 25 }, (_, i) => [cos((i * PI) / 12), sin((i * PI) / 12)])
  return function render(f, opt = {}) {
    const { p, lean, look, nod, air, bend, yaw } = f,
      { scale = 4, w = 0, r = 0, clock = 0, blink = 0 } = opt
    const W = 104 * scale,
      B = 124 * scale
    const cx = 57 * scale,
      cy = 108 * scale
    const point = (P) => {
      let [x, y, z] = project(P, H)
      return [cx + scale * x, cy + scale * y, z]
    }
    const col = new Uint32Array(W * B),
      depth = new Float32Array(W * B).fill(-1e4),
      owner = new Uint8Array(W * B)
    let group, base, tint, cut, offset
    function use(g, baseCol, light = 1, clipping = null, z = 0) {
      group = g
      base = baseCol
      tint = light
      cut = clipping
      offset = z
    }
    function v(P, u = 0, v = 0, l = 1) {
      return [...point(P), u, v, l]
    }
    function tri(A, D, C) {
      const xL = max(0, ceil(min(A[0], D[0], C[0]))),
        xR = min(W - 1, floor(max(A[0], D[0], C[0])))
      const yL = max(0, ceil(min(A[1], D[1], C[1]))),
        yR = min(B - 1, floor(max(A[1], D[1], C[1])))
      const den = (D[1] - C[1]) * (A[0] - C[0]) + (C[0] - D[0]) * (A[1] - C[1])
      if (abs(den) < 1e-6) return
      const ax = (D[1] - C[1]) / den,
        ay = (C[0] - D[0]) / den,
        bx = (C[1] - A[1]) / den,
        by = (A[0] - C[0]) / den
      for (let y = yL; y <= yR; y++) {
        let a = (xL - C[0]) * ax + (y - C[1]) * ay,
          b = (xL - C[0]) * bx + (y - C[1]) * by
        for (let x = xL; x <= xR; x++, a += ax, b += bx) {
          const c = 1 - a - b
          if (a < -0.00001 || b < -0.00001 || c < -0.00001) continue
          let i = y * W + x,
            z = a * A[2] + b * D[2] + c * C[2] + offset
          // Preserve the sewn order where the knee curls towards the camera.
          const cloth = !atlas && group >= 16 && group <= 18
          const under = owner[i] === 3 || owner[i] === 5 || owner[i] === 15 || owner[i] === 17
          if (cloth && owner[i] >= 11 && owner[i] <= 14) continue
          if (!atlas && group === 18 && owner[i] === 16) continue
          if (z < depth[i] && !(cloth && under && owner[i] !== group)) continue
          let k = base,
            light = tint * (a * A[5] + b * D[5] + c * C[5])
          if (A[3] !== 0 || D[3] !== 0 || C[3] !== 0) {
            let u = floor(a * A[3] + b * D[3] + c * C[3]),
              t = floor(a * A[4] + b * D[4] + c * C[4])
            const turn = alternate && t >= th
            const at = turn ? (t - th) * views.width + u : t * tw + u
            const texture = turn ? views.pixels : tex
            if (cut && !cut[at]) continue
            if (texture[at * 4 + 3] > 130) {
              k = (texture[at * 4] << 16) | (texture[at * 4 + 1] << 8) | texture[at * 4 + 2]
              if (
                cut === masks.head &&
                blink &&
                ((u > 650 && u < 695) || (u > 708 && u < 726)) &&
                t >= 258 &&
                t < 282
              ) {
                let arch = u < 700 ? 267 + 0.14 * (u - 650) : 275 - 0.7 * (u - 710)
                if (t > arch - (blink > 0.7 ? 4 : 1) && t < 281) k = t < arch + 2 ? 0x3e1727 : 0xe98e58
              }
            } else if (!base) continue
          }
          if (group === 18 && ((k & 255) > ((k >> 8) & 255) + 2 || k >> 16 > ((k >> 8) & 255) * 1.12))
            k = 0x263031
          if (
            !atlas &&
            group === 17 &&
            ((k & 255) > ((k >> 8) & 255) + 2 || k >> 16 > ((k >> 8) & 255) * 1.14)
          )
            k = 0x263031
          if (!k) continue
          col[i] =
            (min(255, round((k >> 16) * light)) << 16) |
            (min(255, round(((k >> 8) & 255) * light)) << 8) |
            min(255, round((k & 255) * light))
          depth[i] = z
          owner[i] = group
        }
      }
    }
    function grid(rows) {
      let prev
      for (let row of rows) {
        if (prev)
          for (let i = 1; i < row.length; i++) {
            tri(prev[i - 1], prev[i], row[i])
            tri(prev[i - 1], row[i], row[i - 1])
          }
        prev = row
      }
    }
    function strip(n, m, fn) {
      grid(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => fn(i / n, j / m))))
    }
    // Rounded sections perpendicular to each bone. The angular texture coordinate
    // follows the visible meridian, so the far half can turn under the form.
    function tube(A, D, rows) {
      const axis = unit(sub(D, A)),
        x = unit(cross(view, axis)),
        z = cross(axis, x)
      grid(
        rows.map(([u, r, y, l, h, s = 0, deep = 1, lum = 1]) => {
          const ctr = move(mix(A, D, u), x, s)
          return ring.map(([a, b]) => {
            const pt = move(move(ctr, x, r * a), z, r * b * deep)
            const k = (a + 1) * 0.5
            return v(pt, lerp(l, h, k), y, lum * (0.88 + 0.12 * max(0, b)))
          })
        }),
      )
    }
    function solid(A, D, rs, clr, lum = 1) {
      const axis = unit(sub(D, A)),
        x = unit(cross(view, axis)),
        z = cross(axis, x)
      base = clr
      grid(
        rs.map(([u, rx, light = 1]) =>
          ring.map(([a, b]) =>
            v(
              move(move(mix(A, D, u), x, rx * a), z, rx * b),
              0,
              0,
              lum * light * (0.66 + 0.37 * max(0, b) + 0.16 * a),
            ),
          ),
        ),
      )
    }
    function ball(center, r, clr, lum = 1) {
      solid(
        move(center, down, -r),
        move(center, down, r),
        Array.from({ length: 11 }, (_, i) => [(1 - cos((PI * i) / 10)) / 2, r * sin((PI * i) / 10)]),
        clr,
        lum,
      )
    }
    const q = f.t * tau,
      speed = w * 0.49 + r * 0.51,
      beat = sin(2 * q - 0.61) * w
    // Tailored trousers and ankle boots. The shoe rolls around the V02 forefoot joint.
    const soleY = { L: Infinity, R: Infinity }
    function turned(slot) {
      const [x, y, w, h] = views.cells[column + 4 * slot]
      return [x, y + th, w, h]
    }
    function facing(P, slot, a, b, lum = 1) {
      const [x, y, w, h] = turned(slot)
      return v(P, x + w * a, y + h * b, lum)
    }
    if (atlas) {
      const maps = alternate ? [turned(0), turned(1), ...cells.slice(2)] : cells
      dress({
        p,
        column,
        cells: maps,
        tail,
        f,
        w,
        r,
        clock,
        basis,
        strip,
        v,
        use,
        soleY,
        view,
        ball,
        right,
        down,
      })
    } else {
      function leg(k) {
        const [A, K, T] = ['hip', 'knee', 'heel'].map((s) => p[s + k]),
          near = k === 'R'
        const light = near ? 1.06 : 0.86
        use(near ? 5 : 3, 0x362748, light)
        solid(
          A,
          K,
          [
            [0, 4.2],
            [0.34, 4.22],
            [0.72, 3.54],
            [1, 2.77],
          ],
          0x433052,
          0.83,
        )
        tube(A, K, [
          [0.13, 4.25, 904, 458, 534, 0, 1, 0.65],
          [0.38, 4.2, 916, 456, 535, 0, 1, 0.84],
          [0.58, 3.96, 940, 456, 538],
          [0.76, 3.52, 984, 454, 533],
          [0.9, 3.16, 1014, 466, 526],
          [0.99, 2.78, 1047, 468, 528],
          [1.08, 1.9, 1062, 470, 513],
        ])
        ball(K, 2.84, 0x392849)
        tube(K, T, [
          [0, 2.7, 1040, 458, 530],
          [0.07, 2.99, 1057, 453, 524],
          [0.18, 3.2, 1092, 441, 518, -0.19],
          [0.32, 3.02, 1141, 425, 505, -0.26],
          [0.49, 2.53, 1204, 402, 476],
          [0.62, 2.19, 1240, 397, 452],
          [0.7, 2.1, 1257, 397, 444],
        ])
        // Shaft and folded cuff, tucked over the vamp at the ankle.
        use(near ? 6 : 4, leather, light)
        tube(K, T, [
          [0.492, 2.38, 1253, 386, 443],
          [0.498, 3.05, 1259, 379, 446],
          [0.523, 3.21, 1281, 369, 451],
          [0.637, 3.36, 1318, 360, 440],
          [0.67, 3.36, 1331, 365, 435],
          [0.682, 3.29, 1339, 372, 422, 0, 1, 0.6],
          [0.684, 2.63, 1344, 375, 418, 0, 1, 0.65],
          [0.739, 2.5, 1352, 366, 414],
          [0.795, 2.72, 1368, 359, 416],
          [0.831, 2.35, 1388, 360, 409],
          [0.866, 2.57, 1395, 357, 413],
          [0.919, 2.4, 1409, 354, 409],
          [1, 2.34, 1430, 350, 409],
          [1.046, 1.94, 1441, 352, 397],
          [1.064, 1.31, 1449, 351, 398],
        ])
        ball(T, 2.23, 0x623038)
        const up = [0, 1, 0],
          ballJoint = p['toe' + k],
          tip = p['tip' + k]
        const axis = unit(sub(ballJoint, T)),
          distal = unit(sub(tip, ballJoint)),
          side = unit(cross(axis, up))
        const airborne = smooth((min(ballJoint[1], p['rearfoot' + k][1]) - 3.45) / 4.2)
        const normal = unit(cross(side, axis))
        const pivot = move(ballJoint, unit(mix(up, normal, airborne)), -3.45)
        // Each ring describes sole height, upper, and half-width. The sole breaks
        // under the arch, the rounded toe box follows the articulated distal joint.
        const sections = [
          [-3.04, 0.49, 2.1, 0.2],
          [-2.84, 0.08, 2.97, 1.24],
          [-2.65, 0, 3.61, 1.79],
          [-1.4, 0, 4.31, 2.08],
          [-0.38, 0.025, 4.64, 2.16],
          [-0.18, 0.54, 4.78, 2.15],
          [0.59, 0.63, 4.72, 2.04],
          [1.68, 0.64, 4.32, 1.93],
          [2.53, 0.48, 3.8, 1.93],
          [3.18, 0.29, 3.43, 2.02],
          [3.57, 0.14, 3.22, 2.13],
          [4.12, 0.06, 2.81, 2.26],
          [5.36, 0.01, 2.57, 2.37],
          [6.25, 0, 2.42, 2.39],
          [7.24, 0.025, 2.23, 2.28],
          [8.14, 0.11, 1.94, 1.98],
          [8.65, 0.21, 1.72, 1.47],
          [8.94, 0.39, 1.44, 0.76],
          [9.03, 0.82, 1.08, 0.1],
        ]
        const shape = sections.map(([x, lo, hi, width]) => {
          const dx = x - 6.25,
            dir = unit(mix(axis, distal, smooth((dx + 1.6) / 2.9)))
          const bend = unit(cross(side, dir))
          const sole = move(pivot, dx < 0 ? axis : distal, dx)
          const lateral = (near ? -1 : 1) * 0.34 * smooth((x - 5) / 4)
          return (sx, h, lum, leather = false) => {
            let pt = move(move(sole, side, width * sx + lateral), bend, lerp(lo, hi, h))
            // Blend the instep back to the ankle while the forefoot is planted.
            const corr = mul(sub(unit(mix(up, normal, airborne)), normal), 3.45)
            pt = move(pt, corr, h * (1 - smooth((x - 0.3) / 5.5)))
            pt[1] = max(0, pt[1])
            soleY[k] = min(soleY[k], pt[1])
            if (leather) {
              let u = lerp(350, 462, sat((x + 3) / 12)),
                t = lerp(1423, 1486, sat((x + 3) / 12)) + (10 - 6 * smooth((x - 5) / 4)) * sx
              return v(pt, u, t, lum)
            }
            return v(pt, 0, 0, lum)
          }
        })
        base = 0x291828
        grid(
          shape.map((row, i) => {
            let [x, lo, hi] = sections[i]
            const h = min(0.59, (x < -0.2 ? 0.99 : 0.77) / (hi - lo))
            return [
              [-1, h, 0.98],
              [-1, 0.1, 1.38],
              [-0.86, 0, 1],
              [0, 0, 0.81],
              [0.85, 0, 1],
              [1, 0.09, 1.3],
              [1, h, 1.17],
            ].map((a) => row(...a))
          }),
        )
        base = 0x56303a
        grid(
          shape.map((row, i) => {
            let [x, lo, hi] = sections[i],
              h = min(0.59, (x < -0.2 ? 0.99 : 0.77) / (hi - lo))
            const seam = i === 9 ? 0.57 : i === 8 || i === 10 ? 1.17 : 1
            return [
              [-1, 0, 0.45],
              [-0.98, 0.15, 0.61],
              [-0.9, 0.43, 0.84],
              [-0.76, 0.7, 0.97],
              [-0.46, 0.92, 1.21],
              [0, 1, 1.1],
              [0.43, 0.96, 1.03],
              [0.73, 0.79, 0.92],
              [0.89, 0.57, 0.79],
              [0.96, 0.28, 0.7],
              [1, 0.1, 0.55],
              [1, 0, 0.46],
            ].map(([a, b, l]) => row(a, h + (1 - h) * b, l * seam, true))
          }),
        )
      }
      leg('L')
      leg('R')
      function arm(k) {
        const [A, E, T, U] = ['shoulder', 'elbow', 'wrist', 'paw'].map((s) => p[s + k]),
          near = k === 'R',
          l = near ? 1.01 : 0.88
        use(near ? 11 : 7, clothes, l, null, near ? 1 : 0)
        ball(A, 3.12, clothes)
        tube(
          A,
          E,
          near
            ? [
                [-0.253, 0.3, 386, 490, 523],
                [-0.203, 2.5, 396, 476, 534],
                [-0.078, 3.22, 421, 460, 550],
                [0.06, 3.43, 448, 437, 540],
                [0.31, 3.32, 496, 417, 514],
                [0.53, 3.03, 536, 415, 486],
                [0.64, 3.21, 553, 398, 474],
                [0.72, 3.7, 570, 379, 465],
                [0.82, 3.42, 597, 385, 458],
                [0.87, 2.45, 606, 396, 440],
              ]
            : [
                [-0.2, 0.3, 450, 690, 710],
                [-0.04, 3.23, 475, 683, 709],
                [0.22, 3.22, 506, 673, 701],
                [0.4, 2.98, 529, 674, 700],
                [0.54, 3.1, 557, 673, 709],
                [0.71, 3.61, 586, 671, 730],
                [0.84, 3.38, 604, 681, 728],
                [0.88, 2.16, 610, 688, 718],
              ],
        )
        use(near ? 12 : 8, skin, l, null, near ? 2 : 0)
        solid(
          mix(A, E, 0.735),
          E,
          [
            [0, 2.36],
            [0.7, 2.09],
            [1, 2.04],
          ],
          skin,
        )
        ball(E, 2.09, 0xca6e43)
        solid(
          E,
          T,
          [
            [0, 2.08],
            [0.23, 2.19],
          ],
          skin,
        )
        use(near ? 13 : 9, leather, l, null, near ? 4.7 : 0)
        tube(E, T, [
          [0.095, 2.03, 643, 387, 429],
          [0.12, 2.58, 650, 376, 431],
          [0.23, 2.56, 674, 376, 425],
          [0.285, 2.35, 689, 384, 421],
          [0.37, 2.46, 699, 385, 427],
          [0.51, 2.17, 717, 383, 424],
          [0.59, 2.26, 729, 380, 421],
          [0.68, 2.15, 741, 380, 417],
          [0.88, 1.9, 758, 381, 420],
          [1.06, 1.72, 771, 380, 416],
        ])
        ball(T, 1.76, 0x45223a)
        const fist = smooth(max(r, air) * 1.14)
        if (fist > 0.01) {
          use(near ? 14 : 10, 0x52283a, l, null, near ? 6.75 : 0.56)
          solid(
            T,
            U,
            [
              [0, 1.62],
              [0.36, 1.95],
              [0.81, 2.18],
              [1, 1.63],
              [1.13, 0.77],
            ].map(([u, b]) => [u, b * fist]),
            0x45223a,
          )
          const hand = unit(sub(U, T))
          const x = unit(cross(view, hand))
          const side = near ? 1 : -1
          for (let l = 0; l < 3; l++) {
            let tip = move(move(U, x, (l - 1) * 1.05), hand, 0.11 - 0.29 * l)
            ball(tip, 0.66 * fist, 0xcd6a42)
          }
          let thumb = move(move(mix(T, U, 0.77), x, side * 1.41), view, 1.16)
          ball(thumb, 0.78 * fist, 0xf5a166)
        }
        use(near ? 14 : 10, 0, l, near ? masks.handR : masks.handL, near ? 6.75 : 0.56)
        const axis = unit(sub(U, T)),
          x = unit(cross(view, axis)),
          z = cross(axis, x)
        strip(12, 10, (a, b) => {
          const curl = smooth(max(r, air) * 1.14) * smooth((a - 0.34) / 0.57)
          const P = move(
            move(move(T, axis, a * (7.71 - 1.49 * curl) - 1.17), x, (b - 0.5) * (5.48 + curl * 0.74)),
            z,
            (1.38 + 0.39 * curl) * sin(b * PI),
          )
          return v(P, near ? 349 + b * 92 : 749 + b * 101, near ? 743 + a * 132 : 745 + a * 131)
        })
      }
      arm('L')
      arm('R')
      // Pelvis, wrap and tunic. Follow the opposing rotations of shoulder and hip.
      const hip = p.pelvis,
        chest = p.shoulders,
        neck = p.neck,
        skull = p.skull
      use(15, clothes, 1)
      ball(hip, 5.4, 0x291e3c)
      tube(chest, hip, [
        [-0.08, 4.76, 397, 508, 596, 0, 0.8],
        [0, 6.53, 413, 520, 601, -0.39, 0.75],
        [0.113, 7.37, 452, 534, 709, -0.25, 0.78],
        [0.24, 7.14, 488, 529, 707, 0.17, 0.87],
        [0.34, 6.9, 512, 518, 699, 0.32, 0.82],
        [0.436, 5.9, 548, 523, 680, 0.05, 0.79],
        [0.54, 5.13, 578, 533, 655, 0, 0.8],
        [0.66, 5.07, 607, 534, 647],
        [0.76, 6.1, 642, 518, 650],
        [0.85, 6.56, 673, 491, 650],
        [0.93, 6.55, 692, 459, 656],
      ])
      // Continuous wrap. The belt and both skirt leaves use the same last waist
      // curve, including its out-of-plane tilt. Only the free fabric can swing.
      const beltCenter = mix(chest, hip, 0.817)
      const beltAxis = unit(sub(hip, chest))
      const beltSide = unit(cross(view, beltAxis))
      const beltFront = cross(beltAxis, beltSide)
      function waist(u) {
        const x = 2 * u - 1
        const front = sqrt(max(0, 1 - x * x))
        return move(
          move(move(beltCenter, beltSide, x * 6.92), beltFront, 6.6 * front + 0.24),
          beltAxis,
          front * 1.04 - 0.45 * x,
        )
      }
      use(16, 0x462733, 1.05)
      // Carry the tanned leather across the whole waist, down to the shared seam.
      const beltRows = [
        [0.519, 5.32, 578, 533, 650, 0],
        [0.593, 5.53, 592, 532, 648, 0],
        [0.676, 5.84, 614, 524, 647, 0.04],
        [0.711, 6.34, 625, 513, 651, 0.06],
        [0.763, 6.65, 644, 503, 657, 0.2],
        [0.842, 6.94, 675, 491, 657, 1],
      ]
      grid(
        beltRows.map(([t, rad, ty, left, rightX, j], i) =>
          Array.from({ length: 41 }, (_, m) => {
            const u = m / 40,
              x = u * 2 - 1,
              front = sqrt(max(0, 1 - x * x))
            const pt = move(move(mix(chest, hip, t), beltSide, x * rad), beltFront, rad * front + 0.31)
            const vx = lerp(left, rightX, u)
            const buckle = smooth((u - 0.64) / 0.16)
            const vy = ty - j * (x * x * 7 + max(0, x) * 1) + buckle * [0, 3, 7, 10, 7, 0][i]
            return v(mix(pt, waist(u), j), vx, vy, 0.86 + front * 0.16)
          }),
        ),
      )
      // Seat the brass button flush on the leather even in foreshortened poses.
      strip(10, 10, (a, b) => {
        const rim = waist(0.854 + (a - 0.5) * 0.177)
        const pt = move(move(rim, beltAxis, -2.87 + 2.99 * b), view, 1.14)
        return v(pt, 623 + 27 * a, 636 + 32 * b)
      })
      const rightStep = project(sub(p.kneeR, p.hipR), H),
        leftStep = project(sub(p.kneeL, p.hipL), H)
      const rightLift = sat((22 - rightStep[1]) / 13),
        leftLift = sat((21 - leftStep[1]) / 12)
      const wind = (clock * tau * 7) / 10.04
      const soft = sin(wind) * 0.42 + beat * 0.31
      // Under-panel from the far side of the same belt.
      use(17, 0x27342d, 0.97)
      strip(30, 18, (u, t) => {
        let x = 2 * u - 1,
          arc = sin(u * PI)
        const a = waist(u)
        const edge = basis(
          hip,
          -6.5 + 17.1 * u + leftStep[0] * 0.24 * u,
          5.65 + 6.5 * u - 1.72 * arc - 4.95 * leftLift * u + soft * u,
          3.8 + arc * 3.46 - 0.31 * x + leftStep[2] * 0.16 * u,
        )
        const pt = move(move(mix(a, edge, t), right, sin(t * PI) * x * 0.98), view, 1.54 * sin(t * PI))
        const top = lerp(512, 651, u)
        let bottom = lerp(552, 719, u)
        const U = lerp(top, bottom, t)
        const T = lerp(674 - 10 * x * x, 775 + 90 * u + 21 * sin(PI * u) + 16 * u ** 8, t)
        return v(pt, U, T, 0.84 + 0.17 * arc + 0.08 * u)
      })
      // One strip from the buckle across the near hip to the forked tail.
      // Warp the cross sections in world space with a single sewn edge.
      use(18, 0x344031, 1.02)
      const drape = [
        // distance, left edge X/Y, right edge X/Y, UV left and right, depth
        [0, -6.8, -3.6, 6.9, -3.6, 495, 660, 652, 665, 7.3],
        [0.16, -8.71, 0.04, 4.76, 0.83, 459, 705, 617, 724, 7.85],
        [0.31, -9.6, 3.4, 1.32, 4.92, 434, 753, 553, 770, 8.36],
        [0.45, -10.65, 7.43, -1.69, 9.24, 433, 793, 520, 827, 8.43],
        [0.56, -12.82, 10.35, -4.18, 13.07, 433, 829, 490, 883, 7.82],
        [0.68, -15.58, 12.05, -6.52, 16.91, 391, 876, 452, 933, 6.12],
        [0.79, -18.48, 13.95, -8.35, 20.54, 320, 896, 413, 984, 4.76],
        [0.92, -22.3, 17.4, -9.65, 24.42, 220, 967, 394, 1058, 3.33],
        [1, -24.95, 25.89, -10.57, 26.26, 172, 1155, 380, 1082, 2.38],
      ]
      function stripe(t) {
        let n = 1
        while (n < drape.length - 1 && t > drape[n][0]) n++
        const a = drape[n - 1],
          b = drape[n],
          l = drape[max(n - 2, 0)],
          h = drape[min(n + 1, drape.length - 1)]
        const v = (t - a[0]) / (b[0] - a[0])
        return a.map(
          (k, j) =>
            lerp(k, b[j], smooth(v)) +
            (b[0] - a[0]) *
              v *
              (1 - v) *
              (((1 - v) * (b[j] - l[j])) / (b[0] - l[0]) - (v * (h[j] - k)) / (h[0] - a[0])),
        )
      }
      strip(38, 28, (t, u) => {
        let [, xl, yl, xr, yr, ul, vl, ur, vr, Z] = stripe(t)
        const g = smooth((t - 0.25) / 0.75)
        const s = sin(PI * u)
        const swing = sin(wind - 4 * g) * 0.084 + sin(2 * q - 0.68 - 4 * g) * w * 0.096
        const phi = (speed * 0.48 + air * 0.23 + swing + 0.025) * smooth((t - 0.12) / 0.77)
        const root = waist(u)
        const step = (rightStep[0] - 2.38) * 0.22,
          sw = sin(PI * t)
        const dx = lerp(xl, xr, u) + step * sw * (0.63 + 0.37 * u)
        const dy = lerp(yl, yr, u) - rightLift * sw * 2.7 + soft * sw
        const x = dx * cos(phi) - dy * sin(phi)
        const y =
          dx * sin(phi) + dy * cos(phi) + 1.2 * g * sin(wind - 5 * g) - 4.55 * s * smooth((t - 0.86) / 0.14)
        const z = Z + 1.24 * s + 1.42 * g * sin(q) * w + sw * rightStep[2] * 0.16
        const frontal = column === 0 || column === 3
        let pt = frontal
          ? basis(
              hip,
              lerp(x, (u - 0.5) * 12 - 6 + 3 * soft, g),
              lerp(y, 21 + 3 * soft - 4 * s, g),
              z + (column === 3 ? 1 : -1) * 10 * g,
            )
          : basis(hip, x, y, z)
        pt = mix(root, pt, sat(t / 0.16))
        const U = lerp(ul, ur, u)
        const V = lerp(vl, vr, u) - 13 * (2 * u - 1) ** 2 * (1 - smooth(t / 0.17))
        return v(pt, U, V, 0.85 + 0.15 * s + 0.055 * u)
      })
      // The head and the upper cervical ring share a single attachment.
      // Keep the skull translations of V02. Apply only residual eye-line turns around
      // the base of the cranium, so rotating never drags the lower neck with it.
      const cranialBase = basis(skull, -2.62, 3.98, 5.55)
      const turn = -(look + 0.17) * 0.085 - 0.025 * (yaw - 0.13)
      const pitch = -(0.26 * (nod - 0.075) + 0.11 * (lean - 0.13))
      function head(x, y, z) {
        let local = basis([0, 0, 0], x + 2.62, y - 3.98, z - 3.94)
        local = rot(local, [0, 1, 0], turn)
        local = rot(local, [0, 0, 1], pitch)
        return add(cranialBase, local)
      }
      const collar = move(move(neck, view, 3.75), down, 0.3)
      const collarAt = (u, t) => {
        const x = (u - 596) / 16.1
        return basis(
          collar,
          x,
          (t - 339) / 16.2 + x * 0.22 * (lean - 0.13),
          2.71 - 4.9 * ((u - 439) / 308 - 0.51) ** 2 * 4 - 0.91 * cos(t * 0.032),
        )
      }
      // Inner lining behind the throat. The front fold is a continuous lip with
      // the same pose as the collar, always in front of the bottom neck ring.
      const lip = (u) =>
        u < 580 ? 325 + 0.42 * (u - 580) : u < 643 ? 325 + 0.531 * (u - 580) : 358.46 + 0.244 * (u - 643)
      use(20, 0, 1, masks.scarf)
      strip(20, 15, (a, b) => {
        const u = 439 + 308 * a,
          t = 239 + 222 * b
        return v(collarAt(u, t), u, t)
      })
      use(24, 0x56112a)
      strip(12, 6, (a, b) => {
        const u = 553 + a * 131,
          t = 305 + (lip(u) - 303) * b
        return v(move(collarAt(u, t), view, -0.2), 0, 0, 0.62 + 0.35 * b)
      })
      // Bind the nape to the underside of the head. Extend it inside the cowl.
      const throatRoot = move(collarAt(607, 359), view, 1.3)
      use(19, 0xcc764c)
      const trapezius = [
        [0, 2.38, 0.68],
        [0.14, 2.2, 0.86],
        [0.31, 2.02, 0.98],
        [0.52, 1.85, 1],
        [0.73, 1.92, 0.84],
        [0.86, 2.19, 0.72],
        [1, 2.3, 0.57],
      ]
      grid(
        trapezius.map(([t, radius, light]) =>
          ring.map(([a, b]) => {
            const center = mix(throatRoot, cranialBase, t)
            const pt = basis(center, radius * a, -0.19 * a, 1.14 * b)
            return v(pt, 0, 0, light * (a < -0.82 ? 0.52 : a > 0.21 ? 0.64 : a < -0.54 ? 0.91 : 1.04))
          }),
        ),
      )
      use(25, 0, 1, masks.scarf, 3.8)
      strip(26, 9, (a, b) => {
        const u = 545 + a * 138,
          t = lip(u) + b * 38
        return v(collarAt(u, t), u, t, b < 0.02 ? 0.51 : 1)
      })
      if (alternate) {
        use(20, 0, 1.05, null, 1.8)
        strip(22, 22, (a, b) => {
          const center = mix(chest, hip, 1.28 * b - 0.33)
          return facing(basis(center, (a - 0.5) * (column === 1 ? 15 : 19), 0, 6.4 * sin(PI * a)), 1, a, b)
        })
      }
      const vertical = column === 0 || column === 3
      const neckBase = basis(neck, vertical ? -1 : -5.22, 0.58, column >= 2 ? 7 : 0)
      // Free edges follow delayed oscillations along a segmented 3D centreline.
      function flow(root, kind) {
        const hair = kind === 'hair',
          len = hair ? 34.4 : 34.1,
          start = hair ? 577 : 513,
          baseY = hair ? 141 : 345,
          span = hair ? 17.9 : 19.2
        const N = 46
        const points = [root]
        for (let i = 1; i <= N; i++) {
          let u = (i - 0.5) / N
          let wave = sin((clock * (hair ? 5 : 6) * tau) / 10.04 - u * 5.79 + (hair ? 0 : 1.13))
          let pulse = sin(2 * q - 4.48 * u + (hair ? 0.92 : -0.54)) * w
          let fall = air * sin(q - 1.42) * 0.64 + bend * 0.23
          let pitch =
            (hair ? 0.052 : 0.118) +
            (0.19 + 0.025 * speed) * wave +
            (0.235 + 0.098 * r) * pulse +
            fall * 0.69 -
            0.116 * speed
          let yaw = 0.33 + 0.15 * speed + 0.105 * cos(u * 5 - (clock * 5 * tau) / 10.04)
          let dir = add(
            mul(right, -cos(pitch) * cos(yaw)),
            add(mul(view, -sin(yaw)), mul(down, sin(pitch) * cos(yaw))),
          )
          if (vertical)
            dir = unit(
              add(
                mul(right, -0.5 + 0.23 * wave),
                add(mul(down, column === 3 ? 0.8 : 0.2), mul(view, column === 3 ? 0.58 : -1)),
              ),
            )
          points.push(move(points.at(-1), dir, (len / N) * (1 + speed * 0.097)))
        }
        use(hair ? 22 : 21, 0, 1, hair ? masks.pony : masks.tail)
        strip(N, 18, (a, b) => {
          let u = lerp(hair ? 639 : 539, hair ? 18 : 2, a),
            t = lerp(hair ? 0 : 292, hair ? 345 : 668, b)
          let k = (start - u) / (hair ? 559 : 511),
            i = max(0, min(N - 1, floor(k * N)))
          let P = mix(points[i], points[i + 1], k * N - i)
          let theta = k * (0.23 * sin((clock * 5 * tau) / 10.04 - 5 * k) + 0.11 * r)
          let normal = vertical
            ? unit(add(right, mul(down, 0.57)))
            : add(mul(down, cos(theta)), mul(view, sin(theta)))
          const twist = sin(2 * q - 4.65 * k) * w
          let height = (t - baseY) / span
          P = move(P, normal, height * (1 - 0.075 * speed + 0.054 * twist))
          P = move(P, view, 1.16 * sin(b * 8 + 3 * a + theta))
          return v(P, u, t)
        })
      }
      flow(move(neckBase, view, -3.05), 'cloth')
      flow(head(vertical ? 0 : -5.6, -5.86, column >= 2 ? 7 : -3.2), 'hair')
      use(23, 0, 1.024, alternate ? null : masks.head, 1.22)
      strip(24, 22, (a, b) => {
        if (alternate)
          return facing(head((a - 0.5) * 20, 24 * b - 14.4, 1.39 + 5.62 * sin(a * PI) * sin(b * PI)), 0, a, b)
        const u = 510 + 321 * a,
          t = 98 + 276 * b
        const X = (u - 661) / 15.47,
          Y = (t - 235) / 15.3
        const radius = sqrt(max(0, 1 - (X / 8.83) ** 2 - (Y / 9.18) ** 2))
        const depth = 1.39 + radius * 5.62
        return v(head(X, Y, depth), u, t)
      })
    }
    // Cel edge at visible discontinuities only. The inner value is sampled
    // on the same material for subpixel stability.
    const output = Buffer.alloc(W * B * 4)
    const pen = scale >= 5 ? 2 : 1,
      dirs = [1, -1, W, -W]
    let bounds = [W, B, 0, 0]
    for (let i = 0; i < col.length; i++) {
      const x = i % W,
        y = floor(i / W)
      let color = col[i],
        shade = 1
      if (!color) {
        for (let d of dirs)
          if (col[i + d * pen]) {
            color = ink
            break
          }
      } else {
        bounds[0] = min(bounds[0], x)
        bounds[1] = min(bounds[1], y)
        bounds[2] = max(bounds[2], x)
        bounds[3] = max(bounds[3], y)
        for (let d of dirs) {
          let j = i + d * pen
          if (owner[j] !== owner[i] && depth[i] - depth[j] > 2.5 && owner[i] < 20) {
            shade = 0.57
            break
          }
        }
      }
      if (!color) continue
      let idx = i * 4
      output[idx] = (color >> 16) * shade
      output[idx + 1] = ((color >> 8) & 255) * shade
      output[idx + 2] = (color & 255) * shade
      output[idx + 3] = 255
    }
    if (bounds[0] < 2 || bounds[1] < 2 || bounds[2] >= W - 2 || bounds[3] >= B - 2)
      throw Error('crop ' + [f.action, f.t, bounds])
    return { width: W, height: B, pixels: output, bounds, point, owner, soleY, depth }
  }
}
