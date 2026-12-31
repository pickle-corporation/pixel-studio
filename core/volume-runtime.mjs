// The same renderer runs during build and in the self-contained HTML.
export function volumeRuntime(engine, model, materials) {
  const {
    createVolume,
    createStage,
    rotAxis,
    mul3,
    mulVec3,
    drawVolumeInverse,
    makeLight,
    applyOutlines,
  } = engine
  const { blocks, colors, hinge, origin, size, parts, moving } = model
  function make(name) {
    const group = blocks.filter((b) => b.part === name)
    const lo = [0, 1, 2].map((i) => Math.min(...group.map((b) => b.lo[i])))
    const dims = lo.map((a, i) => Math.max(...group.map((b) => b.hi[i])) - a)
    const volume = createVolume(...dims)
    for (let b of group) {
      const rgb = colors[b.color].match(/../g).map((h) => parseInt(h, 16))
      volume.fillBox(
        ...b.lo.map((v, i) => v - lo[i]),
        ...b.hi.map((v, i) => v - lo[i] - 1),
        rgb,
        /rim|gold|shine/.test(b.color) ? 1 : 0,
      )
    }
    return { name, lo, vol: volume.build({ normals: true, name }) }
  }
  const models = parts.map(make)
  const paint = materials ? chestPaint(model, materials) : null
  function draw(deg, open, painted = false) {
    const stage = createStage(size, size),
      yaw = rotAxis('z', (-deg * Math.PI) / 180),
      light = makeLight([-0.55, 0.46, 1], 0.5, { ambient: 1.04 })
    for (let [j, { name, lo, vol }] of models.entries()) {
      const M = name === moving ? mul3(yaw, rotAxis('x', (open * Math.PI) / 180)) : yaw
      let base = mulVec3(yaw, ...hinge),
        pos = mulVec3(M, ...lo.map((a, i) => a + 0.5 - hinge[i]))
      const [bx, by, bz] = base.map((x, i) => x + pos[i])
      drawVolumeInverse(
        stage,
        vol,
        { M, bx, by, bz, partId: j + 1 },
        { originX: origin[0], originY: origin[1], squash: 0.5, lift: Math.sqrt(0.75), light },
      )
    }
    if (painted && paint) paint(stage, deg, open)
    applyOutlines(stage, { outlineCol: 0xff28131a, creaseCol: 0xff301e32, creaseDepth: 6 })
    return [new Uint8Array(stage.buf32.buffer), Uint8Array.from(stage.idBuf, (id) => id >>> 7)]
  }

  return { draw }

  // The painted UV profile belongs to the P6 chest. Other box models use native materials.
  function chestPaint({ size, origin, hinge }, materials) {
    // Sample the retained artwork in model space after ply2d resolves visibility.
    // Depth, opacity, moving-part ownership, outline and the hinge come from ply2d.
    // Snap shading back to the source palette, with a small number of hand-picked accents.
    const toneCache = new Map()
    function tone(rgb, f) {
      const key = (Math.round(f * 32) << 24) | (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]
      if (!toneCache.has(key)) {
        let best = Infinity,
          chosen = rgb
        if (Math.abs(f - 1) > 0.02)
          for (const p of materials.palette) {
            const q = Math.round(f * 32) / 32
            const distance =
              (rgb[0] * q - p[0]) ** 2 + 1.6 * (rgb[1] * q - p[1]) ** 2 + (rgb[2] * q - p[2]) ** 2
            if (distance < best) {
              best = distance
              chosen = p
            }
          }
        toneCache.set(key, (255 << 24) | (chosen[2] << 16) | (chosen[1] << 8) | chosen[0])
      }
      return toneCache.get(key)
    }
    function paint(stage, deg, open) {
      const { tiles, palette } = materials,
        { buf32, zBuf, idBuf } = stage
      const rad = Math.PI / 180,
        T = Math.sqrt(0.75),
        c = Math.cos(rad * deg),
        s = Math.sin(rad * deg)
      const co = Math.cos(open * rad),
        si = Math.sin(open * rad)
      const clamp = (n) => Math.min(1, Math.max(0, n))
      const lookup = (t, u, v) => {
        const x = Math.round(clamp(u) * (t.w - 1)),
          y = Math.round(clamp(v) * (t.h - 1))
        return palette[t.p[x + y * t.w]]
      }
      const facingX = -s * T,
        facingY = T * c * co + 0.5 * si,
        facingZ = 0.5 * co - T * c * si
      for (let j = 0; j < idBuf.length; j++) {
        const id = idBuf[j] >> 7
        if (!id) continue
        const screenX = (j % size) - origin[0],
          screenY = Math.floor(j / size) - origin[1]
        const depth = zBuf[j],
          worldY = screenY * 0.5 + T * depth
        let x = screenX * c - worldY * s,
          y = screenX * s + worldY * c,
          z = 0.5 * depth - T * screenY
        const ax = Math.abs(x)
        let rgb,
          f = 1
        if (id === 1) {
          const ay = Math.abs(y)
          const side = ax > 26.25 && (ay < 15.45 || Math.abs(s) > 0.95)
          if (z > 24.9 && ay < 16.6 && ax < 27.8) {
            rgb =
              ay > 13.5 || ax > 24
                ? lookup(tiles.edge, (x + 27) / 54, 0.34 + (ay % 2) * 0.12)
                : [78, 25, 48]
          } else if (side) {
            rgb = lookup(tiles.side, 0.5 + (Math.sign(-x) * y) / 33, 1 - z / 26)
            f = 0.88 + 0.16 * Math.sign(-x) * c
          } else {
            const back = y < 0
            const u = 0.5 + (x * (back ? -1 : 1)) / 56
            const v = 1 - z / 26
            rgb = lookup(back || ax < 9 ? tiles.wood : tiles.front, u, v)
            f = 1 - 0.12 * Math.sign(y) * s
            if (ay < 14 && ax < 26) f *= 0.76
          }
        } else if (id === 2) {
          rgb = lookup(tiles.lock, 0.5 + x / 14, (24 - z) / 14)
          const gem = Math.hypot(x / 1.94, (z - 20.95) / 1.84)
          if (gem < 1) rgb = gem < 0.55 ? [113, 255, 243] : z > 21 ? [34, 218, 213] : [4, 151, 154]
          if (gem >= 1 && gem < 1.38) rgb = z > 21 ? [255, 235, 143] : [207, 115, 22]
          if (Math.abs(x) > 5.9 && y < 18.4) f = 0.68
        } else if (id === 3) {
          rgb = lookup(tiles.treasure, 0.5 + x / 48, 0.5 + y / 26)
          f = open < 15 ? 0.72 : open < 40 ? 0.9 : 1.04
        } else {
          const a = y - hinge[1],
            b = z - hinge[2]
          y = hinge[1] + a * co + b * si
          z = hinge[2] - a * si + b * co
          const ay = Math.abs(y)
          const end = ax > 26.8 && x * facingX > 0 && ay < 16.75
          if (end) {
            const t = y * (x < 0 ? 1 : -1)
            const cap = Math.sqrt(Math.max(0, 1 - (y / 16) ** 2))
            const top = 32 + 7 * cap
            const arch = 0.61 * (1 - cap)
            rgb = lookup(tiles.end, 0.5 + t / 33, arch + (1 - arch) * clamp((top - z) / (top - 25)))
            if (z > top - 1.6) rgb = [249, 176, 58]
            if (z > top + 0.38) rgb = [56, 25, 30]
            if (z < 27.6) rgb = [212, 123, 36]
            f = 0.92
          } else if (facingZ < 0 && ax <= 25.35 && ay < 15.2 && z < 34) {
            rgb = lookup(tiles.lining, 0.5 + x / 50, 0.5 - y / 29)
          } else if (z < 29.4 && ay >= 14) {
            rgb = lookup(tiles.edge, 0.5 + x / 55, (29.5 - z) / 4)
          } else {
            const around = Math.atan2(ay, Math.max(0.15, z - 29)) / (Math.PI * 0.5)
            let u = 0.5 + x / 54.5
            if (ax > 24) u = 0.5 + Math.sign(x) * (0.424 + 0.075 * clamp((ax - 24) / 3))
            rgb = lookup(tiles.shell, u, 0.04 + 0.91 * around)
            f = z < 32 ? 0.85 : z > 39 ? 1.06 : 1
            if (y * facingY < 0) f *= 0.89
          }
        }
        buf32[j] = tone(rgb, f)
      }
    }

    return paint
  }
}
