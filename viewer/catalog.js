function initCatalog() {
  const groups = {
    moves: 'Attacks',
    fire: 'Fire',
    explosions: 'Explosions',
    water: 'Water',
    ice: 'Ice',
    lightning: 'Lightning',
    scifi: 'Sci-fi',
    melee: 'Melee',
    impacts: 'Impacts',
    projectiles: 'Projectiles',
    spawn: 'Spawns',
    arcane: 'Arcane',
    holy: 'Holy',
    shadow: 'Shadows',
    status: 'Status',
    nature: 'Nature',
    weather: 'Weather',
    ui: 'Interface',
    pickups: 'Collectibles',
    transitions: 'Transitions',
    critters: 'Creatures',
  }
  const catalog = $('fxCatalog'),
    grid = $('fxGrid'),
    open = $('fxBrowse'),
    group = $('fxGroup'),
    loop = $('fxLoop'),
    search = $('fxFind')
  const main = catalog.closest('main')
  const entries = effects.definitions.filter((d) => d.catalog)
  const assets = new Map()
  const cards = new Map()
  const featured = [
    'fire/fire-ring',
    'ice/frost-nova',
    'lightning/ball-lightning',
    'arcane/portal',
    'explosions/big-explosion',
    'water/whirlpool',
    'nature/quake',
    'fire/fire-tornado',
    'holy/divine-shield',
    'ice/ice-crystal',
    'lightning/tesla-coil',
    'arcane/rune-circle',
  ]
  const rank = (id) => (featured.includes(id) ? featured.indexOf(id) : featured.length)
  const normalize = (text) =>
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[-/]/g, ' ')
  const items = entries.sort((a, b) => rank(a.key) - rank(b.key))
  for (const [id, title] of Object.entries(groups).sort((a, b) => a[1].localeCompare(b[1], 'fr'))) {
    group.add(new Option(title + ' · ' + items.filter((d) => d.category === id).length, id))
  }
  $('fx').before(catalog)
  $('list').before(open)
  open.querySelector('span').textContent = entries.length
  open.hidden = false
  $('fxViews').before($('fxCompare'))
  const image = new Image()
  image.src = fxThumbSource
  for (const d of items) {
    const el = document.createElement('button'),
      title = document.createElement('span'),
      canvas = document.createElement('canvas')
    el.dataset.id = d.key
    el.title = groups[d.category] + ' · ' + d.title + ' · ' + (d.loop ? 'Loop' : 'One-shot')
    title.textContent = d.title
    canvas.width = 128
    canvas.height = 86
    el.append(canvas, title)
    el.onclick = () => choose(d.key, true)
    cards.set(d.key, {
      el,
      canvas,
      index: normalize([d.title, d.key, groups[d.category], ...d.keywords].join(' ')),
    })
    assets.set(d.key, {
      id: d.key.replace('/', '-'),
      title: d.title,
      kind: 'effects',
      size: [d.w, d.h],
      catalogItem: true,
      effect: { engine: 'pixelfx', preset: d.key, settings: effects.defaults(d.index) },
      variants: [{ id: 'pixelfx', title: 'Catalog' }],
    })
    grid.append(el)
  }
  image.decode().then(() => {
    for (const d of items)
      cards
        .get(d.key)
        .canvas.getContext('2d')
        .drawImage(image, (d.slot % 16) * 128, Math.floor(d.slot / 16) * 86, 128, 86, 0, 0, 128, 86)
  })
  function filter() {
    const terms = normalize(search.value).trim().split(/\s+/)
    let count = 0
    for (const d of items) {
      const { el, index } = cards.get(d.key)
      el.hidden = !!(
        (group.value && d.category !== group.value) ||
        (loop.value && String(d.loop) !== loop.value) ||
        !terms.every((t) => index.includes(t))
      )
      if (!el.hidden) count++
    }
    $('fxResults').textContent = count ? count + ' / ' + items.length + ' effects' : 'No effects'
    $('fxUnfilter').disabled = count === items.length
    grid.scrollTop = 0
  }
  group.onchange = loop.onchange = search.oninput = filter
  $('fxUnfilter').onclick = () => {
    group.value = loop.value = search.value = ''
    filter()
  }
  filter()
  let selected = featured[0],
    pinned,
    restore
  function pin(key) {
    const asset = assets.get(key)
    const d = items.find((d) => d.key === key)
    pinned = effects.generate('pixelfx', d.index, effectOptions.get(asset) ?? asset.effect.settings)
  }
  function choose(key, autoplay = false) {
    closePanel()
    selected = key
    current = assets.get(key)
    for (const [id, { el }] of cards) {
      el.setAttribute('aria-pressed', String(key === id))
      el.classList.toggle('pinned', pinned?.key === id)
    }
    $('fxPath').textContent = key
    $('fxUnpin').hidden = !pinned
    $('fxPin').textContent = pinned ? 'Replace A' : 'Pin as A'
    closePanel = showEffects(current, pinned, autoplay)
  }
  $('fxPin').onclick = () => {
    pin(selected)
    choose(selected)
  }
  $('fxUnpin').onclick = () => {
    pinned = null
    choose(selected)
  }
  open.onclick = () => {
    if (restore === undefined) pin(featured[1])
    restore = project.assets.indexOf(current)
    if (!$('series').hidden) restore = -1
    playback(false)
    document.querySelector('article').hidden = true
    shown('series', false)
    main.classList.add('catalog')
    catalog.hidden = $('fxCompare').hidden = false
    choose(selected)
  }
  $('fxReturn').onclick = () => {
    main.classList.remove('catalog')
    catalog.hidden = $('fxCompare').hidden = true
    if (restore === -1) $('overview').click()
    else select(restore)
  }
  function syncCatalog() {
    if (location.hash === '#catalog' && catalog.hidden) open.click()
    else if (location.hash !== '#catalog' && !catalog.hidden) $('fxReturn').click()
  }
  window.addEventListener('hashchange', syncCatalog)
  syncCatalog()
}
