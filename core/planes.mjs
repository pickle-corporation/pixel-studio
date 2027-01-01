const front = 9999
const plane = (key, x, y, w, h, depth = -1, parallax = 0, flip = false) => ({
  key,
  x: Math.round(x),
  y: Math.round(y),
  w,
  h,
  depth,
  parallax,
  flip,
})

function scrolling({ id, size, field }) {
  const layers = [plane(id + '-land', 0, 0, ...size)]
  for (const [i, tree] of field.trees.entries()) {
    const { slot, width, height, pivot, x, y, parallax } = tree
    const key = slot ? id + '-' + slot : 'tree-' + i
    layers.push(plane(key, x - pivot[0] * width, y - pivot[1] * height, width, height, y, parallax))
  }
  const cx = field.spawn[0] - 240
  if (field.hearth) {
    const [x, y] = field.hearth
    layers.push(plane('forge-hearth', x - 27, y - 32, 54, 36, y))
    layers.push(plane('forge-chains', 452 - cx * 0.33, -50, 314, 140, front, 0.33))
  } else if (id === 'lantern') {
    layers.push(plane('lantern-lamp', -6, -6, 13, 14, -2))
    layers.push(plane('lantern-vines', -6 + 0.77 * cx, 0, 366, 183, front, -0.77))
  }
  return layers.sort((a, b) => a.depth - b.depth)
}

function composition({ artwork, components, field }) {
  const pan = (320 - field.spawn[0]) / 320
  const layers = [plane('land', -8 + 7 * pan, 0, 656, 360, -1, 7 / 320)]
  const fire = components.find((c) => c.kind === 'fire')
  if (fire && artwork.hearth) {
    const { x = 420, y = 266, w = 80, h = 86 } = fire
    const width = Math.round((108 * w) / 80)
    layers.push(
      plane('hearth', x - width / 2, y - (29 * h) / 86, width, Math.round((52 * h) / 86), y),
    )
  }
  if (artwork.front) layers.push(plane('front', -40 + 39 * pan, -22, 720, 405, front, 39 / 320))
  return layers
}

export function planes(scene) {
  const { id, renderer, field } = scene
  if (renderer === 'composition') return composition(scene)
  if (renderer === 'field' || renderer === 'courtyard') return scrolling(scene)
  if (id === 'velocity') return [plane('velocity-bay', -18, -35, 664, 267)]
  const [x, y] = field.spawn
  const pan = (320 - x) / 270
  switch (id) {
    case 'pass':
      return [
        plane('pass-land', -10 + 9 * pan, 0, 660, 360, -1, 9 / 270),
        plane('pass-pine', -48 + 30 * pan, -34, 225, 132, front, 30 / 270),
        plane('pass-pine', 453 + 35 * pan, 285, 227, 120, front, 35 / 270, true),
      ]
    case 'snow':
      return [
        plane('snow-land', -10 + 9 * pan, 0, 660, 360, -1, 9 / 270),
        plane('snow-tent', 451 + 3 * pan, 129, 137, 94, 210, 3 / 270),
        plane('snow-hearth', 300, 231, 108, 52, 260),
        plane('snow-pines', -35 + pan * 31, -11, 710, 391, front, 31 / 270),
      ]
    case 'titan': {
      const yaw = ((320 - x) * 0.83) / 190
      return [
        plane('titan-land', -12 + 4 * yaw, -6, 664, 368, -1, (4 * 0.83) / 190),
        plane('titan-mech', 284 + 7 * yaw, 14, 226, 310, 317, (7 * 0.83) / 190),
        plane('titan-bollard', 22 + 29 * yaw, 290, 52, 93, front, (29 * 0.83) / 190),
        plane('titan-bollard', 569 + 29 * yaw, 279, 52, 93, front, (29 * 0.83) / 190, true),
      ]
    }
    case 'mirror': {
      const look = (320 - x) / 211
      const tilt = (297 - y) / 49
      return [
        plane('mirror-forest', -13 + 11 * look, -8 + 7 * tilt, 666, 376, -1, 11 / 211),
        plane('mirror-ferns', -56 + 49 * look, -31 + 25 * tilt, 752, 423, front, 49 / 211),
      ]
    }
    case 'relic': {
      const look = (335 - x) / 260
      const tilt = (269 - y) / 72
      const u = -15 + 14 * look,
        v = -9 + 7 * tilt
      const [left, top, w, h] = field.truck
      return [
        plane('relic-yard', u, v, 670, 378, -1, 14 / 260),
        plane('relic-truck', left + u, top + v, w, h, top + h - 23, 14 / 260),
        plane('relic-fence', -59 + 49 * look, -34 + 24 * tilt, 758, 428, front, 49 / 260),
      ]
    }
    case 'summit': {
      const cx = Math.round(Math.max(0, x - 143) * 0.79)
      const cy = Math.round((y - 278) * 0.31)
      return [
        plane('summit-land', -8 - (12 * cx) / 134, -6 - cy * 0.18, 680, 380, -1, (12 * 0.79) / 134),
        plane('summit-crag', -cx, -64 - cy, 940, 529, -1, 0.79),
      ]
    }
    case 'spire': {
      const cx = x * 0.73 - 81
      const cy = (y - 279) * 0.41
      return [
        plane('spire-range', -1 - ((x - 45) * 8) / 275, -5 - cy * 0.2, 660, 371, -1, 8 / 275),
        plane('spire-ledge', -210 - cx, 78 - cy, 920, 613, -1, 0.73),
      ]
    }
    case 'sanctum': {
      const cx = Math.round(Math.max(0, x - 127) * 0.22)
      const cy = Math.round(22 + (y - 300) * 0.19)
      return [
        plane('sanctum-ruins', -cx, -cy, 768, 432, -1, 0.22),
        plane('sanctum-ferns', -37 - 1.65 * cx, -cy * 1.25, 770, 400, front, 1.65 * 0.22),
      ]
    }
    case 'canopy': {
      const look = (389 - x) / 232
      return [
        plane('canopy-falls', -16 + 12 * look, -9, 672, 378, -1, 12 / 232),
        plane('canopy-branch', -66 + 44 * look, -34, 475, 272, front, 44 / 232),
      ]
    }
    case 'grove':
      return [plane('grove-woods', -16 + (13 * (320 - x)) / 263, -9, 672, 378, -1, 13 / 263)]
    default:
      throw new Error('Unknown landscape ' + id)
  }
}
