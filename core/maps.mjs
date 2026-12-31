import { lights, materials } from './surfaces.mjs'
import { check, json } from './io.mjs'
import { Raster, families, rnd, validKey, pair, stairHeight } from './terrain.mjs'
const { round: R, floor: F, abs: A } = Math
const dirs = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]
const key = (x, y) => x + ',' + y
const stairs = (t) => t === 'stairs-x' || t === 'stairs-y'
function projection([ox, oy]) {
  return (x, y, z) => [R(ox + 20 * (x - y)), R(oy + 10 * (x + y) - z)]
}
function edge(c, dx, dy) {
  if (!stairs(c.type)) return c.z
  const d = c.type === 'stairs-x' ? dx : dy
  return d === 0 ? null : 19 - 9 * d
}
function reachable(cells, start) {
  const prev = new Map([[start, null]]),
    queue = [start]
  for (const id of queue)
    for (const next of cells[id].links)
      if (!prev.has(next)) {
        prev.set(next, id)
        queue.push(next)
      }
  return prev
}
function plan(a, kit) {
  const {
    layout: m,
    size: [W, H],
  } = a
  const { grid, origin, areas, objects, start, tour, seed } = m
  check(
    validKey(a.id) &&
      a.kind === 'scenes' &&
      !a.variants &&
      !a.assembly &&
      !a.rig &&
      !a.generation &&
      W * H <= 4000000 &&
      W <= 4096 &&
      H <= 4096 &&
      W >= 40 &&
      H >= 52,
    'Invalid scene',
  )
  check(
    pair(grid) &&
      grid.every((n) => n > 0 && n <= 64) &&
      pair(origin) &&
      Number.isSafeInteger(seed) &&
      (objects === undefined ||
        (objects !== null && typeof objects === 'object' && !Array.isArray(objects))) &&
      Array.isArray(areas) &&
      areas.length > 0 &&
      Array.isArray(tour) &&
      tour.length <= 128,
    'Incomplete layout',
  )
  const [cols, rows] = grid
  const project = projection(origin)
  const cells = Object.create(null),
    list = [],
    placements = []
  for (const area of areas) {
    check(Array.isArray(area) && area.length === 5, 'Invalid area')
    const [type, x, y, r, b] = area
    check(
      typeof type === 'string' &&
        Object.hasOwn(families, type) &&
        type !== 'water' &&
        pair([x, y]) &&
        pair([r, b]) &&
        x >= 0 &&
        y >= 0 &&
        x <= r &&
        y <= b &&
        r < cols &&
        b < rows,
      'Unknown area or area outside grid',
    )
    const z = stairs(type) ? 19 : type === 'pier' ? 10 : 28
    for (let j = y; j <= b; j++)
      for (let i = x; i <= r; i++) {
        const id = key(i, j)
        check(!cells[id], 'Overlapping areas · ' + id)
        const [px, py] = project(i, j, 0)
        check(px >= 20 && px + 20 <= W && py >= 28 && py + 24 <= H, 'Tile out of bounds · ' + id)
        cells[id] = { x: i, y: j, type, z, pos: project(i + 0.5, j + 0.5, z), links: [] }
        list.push(cells[id])
      }
  }
  const at = (x, y) => cells[key(x, y)]
  for (const c of list) {
    c.mask = dirs.reduce((mask, [dx, dy], i) => mask | (!at(c.x + dx, c.y + dy) ? 1 << i : 0), 0)
    const index = stairs(c.type) ? [0, 0] : [c.mask, F(rnd(c.x, c.y, seed) * 4)]
    c.tile = [c.type, ...index].join('_')
  }
  const occupied = new Set()
  for (const [name, positions] of Object.entries(objects ?? {})) {
    const p = kit.asset.terrain.props[name]
    check(
      Object.hasOwn(kit.asset.terrain.props, name) && Array.isArray(positions),
      'Unknown prop · ' + name,
    )
    const [w, h] = p.footprint,
      boat = p.kind === 'boat',
      building = p.kind === 'building'
    for (const pt of positions) {
      check(pair(pt) && pt.every((n, i) => n >= -1 && n <= grid[i]), 'Invalid coordinates')
      const [x, y] = pt,
        z = at(x, y)?.z ?? 0
      for (let j = y; j < y + h; j++)
        for (let i = x; i < x + w; i++) {
          const cell = at(i, j),
            id = key(i, j)
          check(!occupied.has(id), 'Overlapping props · ' + id)
          check(
            boat ? !cell : cell && !stairs(cell.type) && cell.z === z,
            'Invalid placement · ' + name + ' · ' + id,
          )
          if (cell) cell.block = name
          occupied.add(id)
        }
      const pos = project(x + (building ? 0 : 0.5), y + (building ? 0 : 0.5), z)
      const left = pos[0] - p.anchor[0],
        top = pos[1] - p.anchor[1]
      const sprite = kit.sprites[name].volume
      check(
        left >= 0 && top >= 0 && left + sprite.width <= W && top + sprite.height <= H,
        'Prop out of bounds · ' + name,
      )
      placements.push({
        name,
        x,
        y,
        w,
        h,
        z,
        pos,
        left,
        top,
        boat,
        building,
        depth: x + y + (w + h) / 2,
      })
    }
  }
  for (const c of list)
    if (!c.block)
      for (const [dx, dy] of dirs) {
        const n = at(c.x + dx, c.y + dy)
        if (!n || n.block) continue
        const level = edge(c, dx, dy)
        if (level === edge(n, -dx, -dy) && (level !== null || c.type === n.type))
          c.links.push(key(n.x, n.y))
      }
  list.sort((a, b) => a.x + a.y - b.x - b.y || a.x - b.x)
  placements.sort((a, b) => a.depth - b.depth)
  for (const point of [start, ...tour])
    check(pair(point) && at(...point) && !at(...point).block, 'Unreachable waypoint · ' + point)
  const first = key(...start),
    free = list.filter((c) => !c.block).length
  const seen = reachable(cells, first)
  check(seen.size === free, 'Isolated tiles · ' + (free - seen.size))
  const route = [first]
  for (const point of tour) {
    const from = route.at(-1),
      prev = from === first ? seen : reachable(cells, from)
    const steps = []
    for (let id = key(...point); id !== from; id = prev.get(id)) steps.push(id)
    route.push(...steps.reverse())
  }
  const stats = {
    tiles: list.length,
    free,
    stairs: list.filter((c) => stairs(c.type)).length,
    links: list.reduce((s, c) => s + c.links.length, 0),
    steps: route.length - 1,
  }
  return {
    grid,
    origin,
    seed,
    tileset: m.tileset,
    cells,
    order: list.map((c) => key(c.x, c.y)),
    objects: placements,
    route,
    stats,
    heights: Array.from({ length: 20 }, (_, i) => stairHeight(i)),
  }
}
function water(m, kit, W, H, project, { dark }) {
  const b = new Raster(W, H, dark[3])
  const [ox, oy] = m.origin
  // Inverse projection of the viewport, including the half tile at each edge.
  for (let x = F((-20 - ox) / 40 + (-20 - oy) / 20); x <= (W + 20 - ox) / 40 + (H - oy) / 20; x++)
    for (
      let y = F((ox - W - 20) / 40 + (-20 - oy) / 20);
      y <= (ox + 20) / 40 + (H - oy) / 20;
      y++
    ) {
      const [px, py] = project(x, y, 0)
      if (px < -20 || py < -20 || py > H || px > W + 20) continue
      b.paste(kit['water_0_' + F(rnd(x, y, m.seed) * 4)], px - 20, py - 28)
    }
  for (let i = 0; i < 1200; i++) {
    let x = F(rnd(i, 75) * W),
      y = F(rnd(i, m.seed) * H),
      w = F(rnd(i, 1) * 18) + 3
    const c = dark[i % 7 ? 2 : 4]
    b.box(x, y, w, 1, c)
    b.box(x + 3, y + 1, w - 5, 1, c)
    if (i % 4 === 0) b.box(x - 5, y + 4, 7, 1, dark[5])
    if (i % 8 === 0) {
      b.box(x, y, w * 0.6, 1, dark[6])
      b.box(x + 1, y + 1, w * 0.3, 1, dark[5])
    }
    if (i % 53 === 1) {
      b.box(x, y, 7, 1, dark[8])
      b.box(x + 3, y - 2, 1, 5, dark[7])
    }
  }
  for (const t of m.order.map((k) => m.cells[k]))
    if (t.mask) {
      let [x, y] = project(t.x + 0.5, t.y + 0.5, 0)
      for (let i = 0; i < 20; i++) b.box(x - 23 + i, y - 1 + F(i / 2), 47 - i * 2, 4, dark[2])
      for (let i = 0; i < 50; i++) {
        let u = F(rnd(x, m.seed, i) * 50) - 25,
          v = F(rnd(y, m.seed, i) * 15) + 9 - F(A(u) / 2)
        b.box(x + u, y + v, F(rnd(i, y) * 8) + 1, 1, dark[i % 9 === 1 ? 6 : i % 6 === 0 ? 5 : 3])
      }
    }
  for (const o of m.objects)
    if (o.boat) {
      const [x, y] = o.pos
      for (let i = -54; i <= 54; i++)
        b.box(
          x + i,
          y + F(i / 2) * (o.name.endsWith('-y') ? -1 : 1),
          1,
          F(8 + 16 * (1 - (i * i) / 3000)),
          dark[1],
        )
      for (let k = 0; k < 88; k++) {
        let u = F(rnd(k, 2) * 116) - 58
        b.box(
          x + u,
          y + R(((o.name.endsWith('-y') ? -1 : 1) * u) / 2 + 13 + rnd(27, k) * 24),
          1 + F(rnd(k, 9) * 7),
          1,
          k % 7 === 0 ? dark[7] : dark[4],
        )
      }
    }
  return b
}
// Keep opaque, palette-sized steps so the flattened PNG, browser and Aseprite agree.
// Darken the actual paving instead of covering its joints with a uniform silhouette.
function shade(color, ink, weight) {
  const channel = (shift) =>
    R((((color >>> shift) & 255) * (8 - weight) + ((ink >>> shift) & 255) * weight) / 8)
  return ((channel(24) << 24) | (channel(16) << 16) | (channel(8) << 8) | 255) >>> 0
}

function shadows(m, kit, land, detail) {
  const cast = new Raster(land.width, land.height)
  const contact = new Raster(land.width, land.height)
  const [ox, oy] = m.origin
  for (const o of m.objects) {
    const shadow = kit.asset.terrain.props[o.name].shadow
    if (!shadow) continue
    const {
      base: [first, last],
      reach,
    } = shadow
    const { volume, layers } = kit.sprites[o.name]
    const bottom = (sprite, x) => {
      for (let y = sprite.height - 1; y >= 0; y--)
        if (sprite.pixels[4 * (y * sprite.width + x) + 3]) return y
      return -1
    }
    function paint(pass, x, y, weight) {
      // Inverse-project the pixel centre onto the supporting plane, excluding
      // water, vertical quay faces and neighbours at a different elevation.
      const a = (x + 0.5 - ox) / 40,
        b = (y + 0.5 + o.z - oy) / 20
      const cell = m.cells[key(F(b + a), F(b - a))]
      if (!cell || cell.z !== o.z || !land.at(x, y)) return
      const ground = detail.at(x, y) || land.at(x, y)
      pass.dot(x, y, shade(ground, kit.palette.rock[0], weight))
    }
    for (let column = first; column <= last; column++) {
      const lo = bottom(volume, column),
        hi = bottom(layers, column)
      check(
        lo >= 0 && hi >= 0 && A(lo - hi) <= 1,
        'Incompatible shadow bases · ' + o.name + ' · column ' + column,
      )
      const x = o.left + column,
        y = o.top + Math.min(lo, hi)
      const end = o.top + Math.max(lo, hi)
      // Sweep the foundation towards the lower right on the 2:1 grid.
      for (let i = 1; i <= reach; i++) {
        const yy = y + F(i / 2)
        paint(cast, x + i, yy, 3)
        paint(cast, x + i, yy + 1, 3)
      }
      // Cover the one-pixel difference between the two silhouettes.
      for (let row = y + 1; row <= end + 1; row++) paint(contact, x, row, 6)
      paint(contact, x, end + 2, 4)
    }
  }
  return { cast, contact }
}

function details(m, kit, land, previous) {
  const { rock, pine, wood, brass } = kit.palette
  const detail = new Raster(land.width, land.height)
  // Irregular paving scars and leaf litter are fixed to the map seed.
  for (let c of m.order.map((k) => m.cells[k]))
    if (c.type === 'quay' && !c.mask) {
      const [x, y] = c.pos
      for (let j = 0; j < 2; j++)
        if (rnd(c.x, c.y, m.seed + j) < 0.25) {
          let u = x + F(rnd(c.y, c.x, j) * 13) - 6
          detail.box(u, y, 7, 1, rock[3])
          detail.box(u + 2, y + 1, 3, 1, rock[4])
          detail.box(u + 2, y - 1, 4, 1, rock[5])
        }
    }
  for (let o of m.objects) {
    let [x, y] = o.pos
    if (o.boat || (!previous && kit.asset.terrain.props[o.name].shadow)) continue
    if (o.building) {
      for (let j = -1; j < o.h * 20 + 7; j++)
        for (let i = 0; i < o.w * 20 + 10; i++) {
          const u = x + i - j,
            v = y + R((i + j) / 2)
          if (land.at(u, v)) detail.box(u, v, 1, 1, rock[2])
        }
    } else {
      const big = kit.asset.terrain.props[o.name].kind === 'tree'
      for (let i = 0; i < (big ? 55 : 0); i++) {
        let u = x + F(rnd(i, x, 2) * 69) - 34,
          v = y + F(rnd(y, 5, i) * 29) - 14
        if (land.at(u, v))
          detail.box(
            u,
            v,
            (i % 3) + 1,
            (i % 2) + 1,
            (o.name === 'maple' ? brass : pine)[2 + (i % 4)],
          )
      }
      const w = big ? 23 : o.name === 'post' ? 8 : 15
      detail.oval(x + 3, y + 1, w, F(w * 0.36), o.z === 10 ? wood[1] : rock[2])
    }
  }
  return detail
}

function render(m, kit, W, H) {
  const project = projection(m.origin)
  const { dark } = kit.palette
  const ground = water(m, kit.tiles, W, H, project, kit.palette),
    land = new Raster(W, H)
  for (let t of m.order.map((k) => m.cells[k])) {
    let [x, y] = project(t.x, t.y, 0)
    land.paste(kit.tiles[t.tile], x - 20, y - 28)
  }
  // Break up the waterline in screen space, only on the sea side of the silhouette.
  for (let y = 0; y < H - 9; y++)
    for (let x = 0; x < W; x++) {
      if (!land.at(x, y) || land.at(x, y + 1)) continue
      for (let d = 1; d < 9; d++)
        if (!land.at(x, y + d)) {
          let n = rnd(F(x / 5), F(y / 4), d)
          if (d < 3) ground.dot(x, y + d, dark[n > 0.55 ? 5 : 3])
          else if (n > 0.85) ground.dot(x, y + d, dark[d < 6 ? 6 : 5])
        }
    }
  const detail = details(m, kit, land, false)
  const passes = { water: ground, land, detail }
  if (!m.objects.some((o) => kit.asset.terrain.props[o.name].shadow)) return { passes }
  return {
    passes: { ...passes, ...shadows(m, kit, land, detail) },
    previousDetail: details(m, kit, land, true).png(),
  }
}
export function makeScene(a, kit) {
  check(kit, 'Unknown tileset · ' + a.layout.tileset)
  const map = plan(a, kit)
  const lighting = lights(map, kit.asset.terrain.props, a.layout.surfaces)
  const surfaces = lighting ? { ...lighting, modes: {} } : undefined
  const [w, h] = a.size,
    { passes, previousDetail } = render(map, kit, w, h)
  const layers = Object.fromEntries(Object.entries(passes).map(([k, v]) => [k, v.png()]))
  const dual = map.objects.some((o) => kit.asset.terrain.props[o.name].layers)
  const variants = (dual ? ['layers', 'volume'] : ['volume']).map((id) => {
    if (surfaces) surfaces.modes[id] = materials(map, kit, id, passes)
    const flat = new Raster(w, h)
    for (const pass of Object.values(passes)) flat.paste(pass, 0, 0)
    for (const o of map.objects) flat.paste(kit.sprites[o.name][id], o.left, o.top)
    return {
      id,
      title: id === 'layers' ? 'Layers' : 'Volume',
      png: flat.png(),
      clips: [{ id: 'still', loop: false, frames: [{ x: 0, y: 0, ms: 1000 }] }],
    }
  })
  return {
    id: a.id,
    title: a.title,
    kind: a.kind,
    size: a.size,
    map: { ...map, layers },
    surfaces,
    previousDetail,
    variants,
  }
}

export function* mapFiles(a) {
  const folder = 'reviews/' + a.kind + '/' + a.id + '/'
  const png = (file, data) => ({ file: folder + file, bytes: Buffer.from(data, 'base64') })
  if (a.terrain) {
    const { props, catalog, families, actor } = a.terrain
    yield png('terrain.png', a.variants[0].png)
    const items = {}
    for (const [name, { png: source, layers, ...p }] of Object.entries(props)) {
      const file = 'props/' + name + '.png'
      yield png(file, source)
      const alternate = 'layers/' + name + '.png'
      if (layers) yield png(alternate, layers)
      items[name] = { ...p, file, ...(layers ? { layers: alternate } : {}) }
    }
    if (actor) yield png('actor.png', actor.png)
    yield {
      file: folder + 'catalog.json',
      bytes: json({
        version: 1,
        image: 'terrain.png',
        size: [40, 52],
        anchor: [20, 28],
        step: [40, 20],
        families,
        catalog,
        props: items,
        ...(actor ? { actor: { file: 'actor.png', size: actor.size, clips: actor.clips } } : {}),
      }),
    }
  } else {
    const { layers, ...map } = a.map
    if (a.surfaces) {
      const { modes, ...settings } = a.surfaces
      map.surfaces = { ...settings, modes: {} }
      for (const [id, pictures] of Object.entries(modes)) {
        const files = (map.surfaces.modes[id] = {})
        for (const [key, data] of Object.entries(pictures)) {
          files[key] = 'surfaces/' + id + '/' + key + '.png'
          yield png(files[key], data)
        }
      }
    }
    const passes = {}
    for (const [name, data] of Object.entries(layers)) {
      passes[name] = name + '.png'
      yield png(passes[name], data)
    }
    for (const v of a.variants) yield png(v.id + '.png', v.png)
    yield {
      file: folder + 'map.json',
      bytes: json({
        version: 1,
        id: a.id,
        title: a.title,
        size: a.size,
        ...map,
        passes,
        modes: a.variants.map((v) => v.id),
      }),
    }
  }
}
