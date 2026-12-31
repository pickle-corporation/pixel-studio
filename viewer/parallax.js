// Shared by the illustrated home screen and the offline review pages.
;(() => {
  const layers = document.querySelectorAll('.landscape > *')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let x = 0, y = 0, frame = 0
  function draw() {
    frame = 0
    const scroll = Math.max(0, document.documentElement.scrollHeight - innerHeight)
    const offset = scroll ? Math.min(1, Math.max(0, scrollY / scroll)) : 0
    layers.forEach((plane, i) => {
      const depth = [0.18, 0.53, 1][i]
      const dx = Math.round(-x * Math.min(innerWidth * 0.038, 54) * depth)
      const dy = Math.round(-(y * 0.45 + offset * 0.55) * Math.min(innerHeight * 0.05, 54) * depth)
      plane.style.transform = reduced.matches ? '' : 'translate(' + dx + 'px,' + dy + 'px)'
    })
  }
  function queue() {
    if (!frame) frame = requestAnimationFrame(draw)
  }
  function aim(e) {
    if (reduced.matches) return
    x = 2 * e.clientX / innerWidth - 1
    y = 2 * e.clientY / innerHeight - 1
    queue()
  }
  window.addEventListener('pointermove', (e) => {
    if (!e.buttons && e.pointerType !== 'touch') aim(e)
  }, { passive: true })
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') aim(e)
  }, { passive: true })
  window.addEventListener('scroll', queue, { passive: true })
  window.addEventListener('resize', queue)
  reduced.addEventListener('change', queue)
  draw()
})()
