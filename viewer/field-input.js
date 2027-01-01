function fieldInput(screen, manual, enabled = () => true) {
  let stick = null
  const keys = new Set()
  function stopInput() {
    keys.clear()
    stick = null
    $('stick').hidden = true
  }
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase()
    if (
      !enabled() ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      (e.target.type === 'range' && k.startsWith('arrow')) ||
      ![
        'a',
        'w',
        's',
        'd',
        'q',
        'z',
        'arrowup',
        'arrowdown',
        'arrowleft',
        'arrowright',
        'shift',
      ].includes(k)
    )
      return
    e.preventDefault()
    keys.add(k)
    if (k !== 'shift') manual()
  })
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()))
  window.addEventListener('blur', stopInput)
  screen.onpointerdown = (e) => {
    if (!enabled() || stick) return
    manual()
    screen.setPointerCapture(e.pointerId)
    const rect = screen.getBoundingClientRect()
    stick = { x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, dy: 0 }
    const el = $('stick')
    el.hidden = false
    el.style.left = e.clientX - rect.left + 'px'
    el.style.top = e.clientY - rect.top + 'px'
    el.firstElementChild.style.transform = 'none'
  }
  screen.onpointermove = (e) => {
    if (stick?.id !== e.pointerId) return
    const x = e.clientX - stick.x,
      y = e.clientY - stick.y,
      r = Math.hypot(x, y)
    const factor = r < 6 ? 0 : 1 / Math.max(28, r)
    stick.dx = x * factor
    stick.dy = y * factor
    $('stick').firstElementChild.style.transform =
      'translate(' + stick.dx * 28 + 'px,' + stick.dy * 28 + 'px)'
  }
  screen.onlostpointercapture =
    screen.onpointerup =
    screen.onpointercancel =
      (e) => {
        if (stick?.id === e.pointerId) stopInput()
      }
  const down = (...list) => Number(list.some((k) => keys.has(k)))

  return {
    stop: stopInput,
    read() {
      return {
        dx: stick?.dx ?? down('d', 'arrowright') - down('a', 'q', 'arrowleft'),
        dy: stick?.dy ?? down('s', 'arrowdown') - down('w', 'z', 'arrowup'),
        shift: keys.has('shift'),
      }
    },
  }
}
