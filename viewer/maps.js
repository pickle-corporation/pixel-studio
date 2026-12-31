async function loadMapImages() {
  async function decode(data) {
    const image = new Image()
    image.src = 'data:image/png;base64,' + data
    await image.decode()
    return image
  }
  const tasks = []
  for (const a of project.assets) {
    if (a.surfaces)
      for (const mode of Object.values(a.surfaces.modes))
        for (const [key, png] of Object.entries(mode))
          tasks.push(decode(png).then((img) => (mode[key] = img)))
    if (a.previousDetail)
      tasks.push(decode(a.previousDetail).then((img) => (a.previousDetail = img)))
    if (a.map)
      for (const [k, png] of Object.entries(a.map.layers))
        tasks.push(decode(png).then((img) => (a.map.layers[k] = img)))
    if (a.terrain) {
      const { props, actor } = a.terrain
      if (actor) tasks.push(decode(actor.png).then((img) => (actor.image = img)))
      for (const p of Object.values(props)) {
        tasks.push(decode(p.png).then((img) => (p.image = img)))
        if (p.layers) tasks.push(decode(p.layers).then((img) => (p.alt = img)))
      }
    }
  }
  await Promise.all(tasks)
}

function showTiles(asset) {
  const { catalog, families } = asset.terrain
  const image = asset.variants[0].image
  const family = $('tileFamily'),
    gallery = $('tileGallery'),
    sides = $('tileSides')
  $('tileStudio').hidden = false
  $('tilesTitle').textContent = asset.title
  family.replaceChildren(...Object.entries(families).map(([id, title]) => new Option(title, id)))
  function draw(canvas, tile) {
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, 40, 52)
    ctx.drawImage(image, tile.x, tile.y, 40, 52, 0, 0, 40, 52)
  }
  function choose(id) {
    const tile = catalog[id]
    draw($('singleTile'), tile)
    $('tileName').textContent = families[tile.type]
    $('tileKey').textContent = id + ' · ' + tile.x + ', ' + tile.y
    for (const b of gallery.children) b.setAttribute('aria-pressed', b.dataset.tile === id)
    sides.replaceChildren()
    const manual = ['quay', 'pier', 'bridge'].includes(tile.type)
    for (const [i, name] of ['NE', 'SE', 'SW', 'NW'].entries()) {
      const b = document.createElement('button')
      const bit = 1 << i
      b.textContent = name
      b.disabled = !manual
      b.setAttribute('aria-pressed', !!(tile.mask & bit))
      b.onclick = () => choose([tile.type, tile.mask ^ bit, tile.variant].join('_'))
      sides.append(b)
    }
    $('tileNote').textContent = manual
      ? 'Change the edges to select a mask. Each column shows a variation.'
      : 'This family has a fixed shape.'
  }
  function render() {
    gallery.replaceChildren()
    for (const [id, tile] of Object.entries(catalog)) {
      if (tile.type !== family.value) continue
      const b = document.createElement('button'),
        c = document.createElement('canvas')
      b.dataset.tile = id
      b.title = id
      b.setAttribute('aria-label', id)
      c.width = 40
      c.height = 52
      draw(c, tile)
      b.append(c)
      b.onclick = () => choose(id)
      gallery.append(b)
    }
    $('tileTotal').textContent =
      gallery.children.length +
      ' / ' +
      Object.keys(catalog).length +
      ' tiles · 40 × 52 px cells · 40 × 20 px spacing'
    choose(gallery.firstChild.dataset.tile)
  }
  family.onchange = render
  render()
  return () => {
    $('tileStudio').hidden = true
  }
}

function showMap(asset) {
  const {
    map: m,
    size: [w, h],
  } = asset
  const { cells, route: tour, stats, layers, objects } = m
  const { props, actor, families } = project.assets.find((a) => a.id === m.tileset).terrain
  const canvas = $('harbour'),
    g = canvas.getContext('2d')
  const fg = scratch()
  fg.canvas.width = w
  fg.canvas.height = h
  const view = $('mapWindow'),
    modes = $('mapModes')
  const mark = (id, on) => $(id).setAttribute('aria-pressed', on)
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  let mode = 'volume',
    grid = false,
    track = false,
    decor = true,
    zoom = false,
    hover
  let route = tour,
    t = 0,
    time = 0,
    playing = motion && tour.length > 1,
    manual = false,
    last = performance.now(),
    raf,
    dirty = true
  $('mapStudio').hidden = false
  canvas.width = w
  canvas.height = h
  $('mapTitle').textContent = asset.title
  $('mapSize').textContent =
    m.grid.join(' × ') + ' cells · ' + stats.free + ' walkable · ' + stats.stairs + ' stairs'
  const shadows = $('mapShadows')
  $('shadowControl').hidden = !asset.previousDetail
  shadows.value = 'both'
  shadows.onchange = () => {
    dirty = true
  }
  modes.hidden = asset.variants.length < 2
  modes.replaceChildren(
    ...asset.variants.map((v) => {
      const b = document.createElement('button')
      b.textContent = v.title
      b.dataset.render = v.id
      b.onclick = () => {
        mode = v.id
        ui()
      }
      return b
    }),
  )
  const lighting = asset.surfaces ? showSurfaces(asset, actor, g, ui) : null
  if (lighting?.start && motion) playing = true
  function ui() {
    for (const b of modes.children) b.setAttribute('aria-pressed', b.dataset.render === mode)
    mark('landGrid', grid)
    mark('landPath', track)
    mark('propsToggle', decor)
    shadows.disabled = !decor
    mark('mapScale', zoom)
    $('sailPause').textContent = playing
      ? 'Ⅱ Pause'
      : manual && t === route.length - 1
        ? '▶ Tour'
        : '▶ Play'
    $('sailPause').disabled = tour.length < 2 && !manual && !lighting?.active
    if (lighting?.active) {
      zoom = false
      hover = null
    }
    canvas.setAttribute(
      'aria-label',
      lighting?.active
        ? 'Lit map. Drag the lantern. Press Space to pause.'
        : 'District map. Click an open tile to move. Press Space to pause.',
    )
    $('mapHint').textContent = lighting?.active
      ? 'Drag the lantern to light the scene. Double-click to return it to Marlow.'
      : grid
        ? 'Green = open · Pink = obstacle · Gold = destination'
        : manual
          ? 'Free movement · Select a tile or restart the tour.'
          : 'Click an open tile to move ' + (actor ? 'the character.' : 'the marker.')
    dirty = true
  }
  function fit() {
    const ratio = Math.min(view.clientWidth / w, view.clientHeight / h)
    const factor = zoom ? 2 : ratio >= 1 && ratio < 1.1 ? 1 : ratio
    canvas.style.width = Math.floor(w * factor) + 'px'
    canvas.style.height = Math.floor(h * factor) + 'px'
  }
  function position() {
    const k = Math.floor(t),
      u = t - k
    const a = cells[route[k]],
      b = cells[route[Math.min(k + 1, route.length - 1)]]
    const cur = u < 0.5 ? a : b
    const x = a.x + 0.5 + u * (b.x - a.x),
      y = a.y + 0.5 + u * (b.y - a.y)
    const along = cur.type === 'stairs-x' ? x - cur.x : y - cur.y
    const z = cur.type.startsWith('stairs')
      ? m.heights[Math.max(0, Math.min(19, Math.floor(20 * along)))]
      : cur.z
    const px = Math.round(m.origin[0] + 20 * (x - y)),
      py = Math.round(m.origin[1] + 10 * (x + y) - z)
    const dir = b.x > a.x ? 'se' : b.x < a.x ? 'nw' : b.y > a.y ? 'sw' : b.y < a.y ? 'ne' : 'se'
    return { x, y, z, px, py, dir, cur }
  }
  function drawProp(o, target = g) {
    const p = props[o.name]
    target.drawImage(mode === 'layers' && p.alt ? p.alt : p.image, o.left, o.top)
  }
  function diamond(c, fill, stroke) {
    const [x, y] = c.pos
    const dx = c.type === 'stairs-x' ? 9 : 0,
      dy = c.type === 'stairs-y' ? 9 : 0
    g.beginPath()
    g.moveTo(x, y - 10 - dx - dy)
    g.lineTo(x + 20, y + dx - dy)
    g.lineTo(x, y + 10 + dx + dy)
    g.lineTo(x - 20, y - dx + dy)
    g.closePath()
    g.fillStyle = fill
    g.fill()
    g.strokeStyle = stroke
    g.stroke()
  }
  function paintActor(p) {
    if (!actor) {
      fg.fillStyle = '#ffcb75'
      fg.beginPath()
      fg.arc(p.px, p.py, 5, 0, Math.PI * 2)
      fg.fill()
      return
    }
    const f = pose(p)
    fg.fillStyle = '#10101f91'
    fg.beginPath()
    fg.ellipse(p.px, p.py - 1, 12, 4, 0, 0, Math.PI * 2)
    fg.fill()
    fg.drawImage(
      actor.image,
      f.x,
      f.y,
      ...actor.size,
      Math.round(p.px - f.pivot[0]),
      Math.round(p.py - f.pivot[1]),
      ...actor.size,
    )
  }
  function pose(p) {
    if (!actor) return
    const frames =
      actor.clips[
        (playing || (lighting?.active && t > 0 && t < route.length - 1) ? 'run_' : 'idle_') + p.dir
      ]
    let phase = time % frames.reduce((n, f) => n + f.ms, 0)
    return frames.find((f) => (phase -= f.ms) < 0) ?? frames[0]
  }
  function isAhead(o, p) {
    return o.building
      ? p.x < o.x + o.w && p.y < o.y + o.h && (p.x <= o.x || p.y <= o.y)
      : p.x + p.y < o.depth
  }
  function drawPlan(p) {
    g.drawImage(layers.water, 0, 0)
    g.drawImage(layers.land, 0, 0)
    if (decor) {
      const choice = shadows.value
      g.drawImage(choice === 'before' ? asset.previousDetail : layers.detail, 0, 0)
      if (layers.cast && (choice === 'both' || choice === 'cast')) g.drawImage(layers.cast, 0, 0)
      if (layers.contact && (choice === 'both' || choice === 'contact'))
        g.drawImage(layers.contact, 0, 0)
    }
    if (grid)
      for (const c of Object.values(cells)) if (!c.block) diamond(c, '#4fcfad38', '#87f7dcaa')
    if (track) {
      g.beginPath()
      route.forEach((v, i) => {
        const [x, y] = cells[v].pos
        i ? g.lineTo(x, y) : g.moveTo(x, y)
      })
      g.strokeStyle = '#ffda83'
      g.lineWidth = 2
      g.setLineDash([4, 5])
      g.stroke()
      g.setLineDash([])
      g.lineWidth = 1
    }
    if (manual) diamond(cells[route.at(-1)], '#ffcb7533', '#ffdb87')
    if (hover && !hover.block) diamond(hover, '#ffcb7544', '#ffe3a2')
    fg.clearRect(0, 0, w, h)
    paintActor(p)
    fg.save()
    fg.globalCompositeOperation = 'destination-out'
    if (decor)
      for (const o of objects) {
        drawProp(o)
        if (isAhead(o, p)) drawProp(o, fg)
      }
    fg.restore()
    g.drawImage(fg.canvas, 0, 0)
    if (grid)
      for (const c of Object.values(cells)) if (c.block) diamond(c, '#fc75673d', '#ffc4aa7a')
  }
  function draw() {
    const p = position()
    if (lighting?.active) lighting.draw(p, mode, time / 1000, pose(p), isAhead)
    else drawPlan(p)
    $('mapProgress').textContent = Math.floor(t) + ' / ' + (route.length - 1) + ' steps'
    $('mapTrack').firstChild.style.width = (100 * t) / Math.max(1, route.length - 1) + '%'
    const c = hover || p.cur
    $('landPosition').textContent =
      '(' +
      c.x +
      ', ' +
      c.y +
      ') · ' +
      (c.block ? 'Obstacle' : families[c.type]) +
      ' · ' +
      (hover ? c.z : p.z) +
      ' px'
  }
  function tick(now) {
    const delta = Math.min(80, Math.max(0, now - last))
    last = now
    if (playing && !document.hidden) {
      time += delta
      if (lighting?.active) lighting.advance(delta)
      if (route.length > 1) t += delta / 470
      else if (!lighting?.active) playing = false
      if (route.length > 1 && t >= route.length - 1) {
        if (manual || route[0] !== route.at(-1)) {
          t = route.length - 1
          playing = false
          ui()
        } else t %= route.length - 1
      }
      dirty = true
    }
    if (dirty) {
      draw()
      dirty = false
    }
    raf = requestAnimationFrame(tick)
  }
  function hit(e) {
    const r = canvas.getBoundingClientRect()
    const x = ((e.clientX - r.left) * w) / r.width,
      y = ((e.clientY - r.top) * h) / r.height
    let best = null,
      dist = 2
    for (const c of Object.values(cells)) {
      const dx = x - c.pos[0],
        dy = y - c.pos[1]
      const sx = c.type === 'stairs-x' ? 19 : 10,
        sy = c.type === 'stairs-y' ? 19 : 10
      const a = (dy + (sy * dx) / 20) / (sx + sy),
        b = a - dx / 20
      const d = Math.max(Math.abs(a), Math.abs(b)) * 2
      if (d <= 1 && d < dist) {
        best = c
        dist = d
      }
    }
    return best
  }
  canvas.onpointermove = (e) => {
    if (lighting?.active) {
      lighting.pointer(e)
      return
    }
    hover = hit(e)
    canvas.style.cursor = hover && !hover.block ? 'pointer' : 'default'
    dirty = true
  }
  canvas.onpointerleave = () => {
    hover = null
    dirty = true
  }
  canvas.onclick = (e) => {
    if (lighting?.active) return
    const c = hit(e)
    if (!c || c.block) return
    const start = route[Math.round(t)],
      goal = c.x + ',' + c.y
    const prev = new Map([[start, null]]),
      queue = [start]
    for (const id of queue) {
      if (id === goal) break
      for (const next of cells[id].links)
        if (!prev.has(next)) {
          prev.set(next, id)
          queue.push(next)
        }
    }
    if (!prev.has(goal)) return
    const path = []
    for (let id = goal; id !== null; id = prev.get(id)) path.push(id)
    route = path.reverse()
    t = 0
    manual = true
    playing = route.length > 1
    hover = null
    ui()
  }
  $('sailRestart').onclick = () => {
    route = tour
    t = time = 0
    playing = false
    manual = false
    ui()
  }
  $('sailPause').onclick = () => {
    if (!playing && t === route.length - 1) {
      route = tour
      t = time = 0
      manual = false
    }
    playing = !playing && (route.length > 1 || !!lighting?.active)
    ui()
  }
  canvas.onkeydown = (e) => {
    if (e.code === 'Space') {
      e.preventDefault()
      $('sailPause').click()
    }
  }
  $('landGrid').onclick = () => {
    grid = !grid
    ui()
  }
  $('landPath').onclick = () => {
    track = !track
    ui()
  }
  $('propsToggle').onclick = () => {
    decor = !decor
    ui()
  }
  $('mapScale').onclick = () => {
    zoom = !zoom
    fit()
    const { px, py } = position()
    view.scrollLeft = px * 2 - view.clientWidth / 2
    view.scrollTop = py * 2 - view.clientHeight / 2
    ui()
  }
  const observer = new ResizeObserver(fit)
  observer.observe(view)
  lighting?.start?.()
  fit()
  ui()
  draw()
  raf = requestAnimationFrame(tick)
  return () => {
    lighting?.close()
    observer.disconnect()
    cancelAnimationFrame(raf)
    $('mapStudio').hidden = true
  }
}
