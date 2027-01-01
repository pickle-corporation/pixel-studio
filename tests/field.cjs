const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')

;(async () => {
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  })
  try {
    const page = await browser.newPage()
    await page.context().setOffline(true)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(pathToFileURL('examples/crossing/reviews/scenes/night.html').href)
    await page.waitForSelector('#status:not(:empty)')
    for (const name of ['plants', 'distance'])
      await page.addScriptTag({ path: 'viewer/field-' + name + '.js' })
    const { walk, run, reverse, layers } = await page.evaluate(async () => {
      function surface(width, height) {
        const c = document.createElement('canvas')
        c.width = width
        c.height = height
        return c.getContext('2d', { willReadFrequently: true })
      }
      const { field } = JSON.parse(document.querySelector('#data').textContent).assets[0]
      const img = new Image()
      img.src = 'data:image/png;base64,' + field.background
      await img.decode()
      const scene = surface(768, 384)
      scene.drawImage(img, 0, 0, 768, 384)
      const plants = createPlants(scene, surface, [field.plants[0]])
      const frame = surface(768, 384)
      function center() {
        frame.drawImage(scene.canvas, 0, 0)
        plants.draw(frame, 260, true)
        const pixels = frame.getImageData(140, 220, 100, 40).data
        let sum = 0,
          count = 0
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 2] - pixels[i + 1] < 18 || pixels[i + 2] - pixels[i] < 12) continue
          sum += (i / 4) % 100
          count++
        }
        return sum / count
      }
      function sweep(vx) {
        plants.reset()
        const initial = center()
        const shifts = []
        for (let tick = 0; tick < 240; tick++) {
          const t = tick / 60
          plants.update({ x: 190 + vx * (t - 1), y: 260, vx, vy: 0 }, 1 / 60, t)
          shifts.push((center() - initial) * Math.sign(vx))
        }
        return { peak: Math.max(...shifts), rest: Math.abs(shifts.at(-1)) }
      }
      const walk = sweep(46),
        run = sweep(122),
        reverse = sweep(-122)
      const probe = surface(768, 384)
      probe.fillStyle = '#467cd0'
      probe.fillRect(0, 0, 768, 384)
      for (const [y, color] of [
        [30, '#b7d0ff'],
        [100, '#181c24'],
        [242, '#fcaf21'],
      ]) {
        probe.fillStyle = color
        probe.fillRect(305, y, 4, 4)
      }
      const draw = createDistance(probe, surface)
      frame.translate(-100, -30)
      draw(frame, 100, 30, 0)
      const pixels = frame.getImageData(0, 0, 480, 270).data
      const layers = [
        [183, 208, 255],
        [24, 28, 36],
        [252, 175, 33],
      ].map((rgb) => {
        for (let i = 0; i < pixels.length; i += 4)
          if (rgb.every((v, k) => pixels[i + k] === v)) return [(i / 4) % 480, Math.floor(i / 1920)]
        throw Error('Missing marker ' + rgb)
      })
      return { walk, run, reverse, layers }
    })
    assert.deepEqual(errors, [])
    assert.ok(walk.peak > 2 && run.peak > walk.peak && reverse.peak > walk.peak)
    for (const pass of [walk, run, reverse]) assert.ok(pass.rest < 2)
    const [far, near, ground] = layers
    assert.deepEqual(ground, [205, 212])
    assert.ok(far[0] > near[0] && near[0] > ground[0])
    assert.ok(far[1] > near[1] - 70 && near[1] > 70)
    console.log({ walk, run, reverse, layers })
  } finally {
    await browser.close()
  }
})()
