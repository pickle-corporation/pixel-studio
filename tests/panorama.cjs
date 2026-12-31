const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
const fs = require('node:fs')
async function main() {
  const b = await chromium.launch({
    executablePath:
      process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--disable-background-networking', '--enable-unsafe-swiftshader'],
  })
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 910 } })
    const errors = []
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    p.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push(req.url())
    })
    await p.context().setOffline(true)
    await p.goto(pathToFileURL(path.resolve('examples/forest/reviews/index.html')).href)
    await p.waitForSelector('#pano:not([hidden])', { timeout: 10000 })
    assert.equal(await p.textContent('#panoError'), '')
    const set = (id, n) =>
      p.locator('#pano' + id).evaluate((el, n) => {
        el.value = n
        el.dispatchEvent(new Event('input'))
      }, n)
    await p.waitForSelector('#panoPlayer[data-view="one"]')
    assert.equal(await p.locator('#walkerTabs').count(), 0)
    await p.click('[data-view="close"]')
    await set('Time', 2100)
    const shot = async (n) => {
      if (process.env.SCREENSHOTS)
        await p.screenshot({ path: path.join(process.env.SCREENSHOTS, n + '.png'), fullPage: true })
    }
    const pixels = () => p.locator('#panoCanvas').evaluate((c) => c.toDataURL())
    const choose = (view) => p.click('#walkerModes [data-view="' + view + '"]')
    assert.ok(await p.isHidden('#panoTouch'))
    await shot('walker-close')
    const close = await pixels()
    await p.click('#walkerNext')
    assert.notEqual(await p.textContent('#panoFrame'), 'Pose 61 / 352')
    await p.click('#walkerPrev')
    assert.ok((await pixels()) === close)
    await choose('sprite')
    await shot('walker-sprite')
    assert.ok((await pixels()) !== close)
    await choose('one')
    await shot('forest')
    const scene = await pixels()
    assert.equal(await p.textContent('#panoFrame'), 'Pose 61 / 352')
    await p.click('#panoCompare')
    const box = await p.locator('#panoCut').boundingBox()
    await p.mouse.click(box.x + box.width * 0.34, box.y + box.height * 0.65)
    assert.ok(Math.abs(Number(await p.inputValue('#panoCut')) - 340) < 10)
    await shot('forest-split')
    await set('Cut', 0)
    assert.ok((await pixels()) === scene)
    await set('Cut', 1000)
    const dry = await pixels()
    assert.ok(scene !== dry)
    await set('Cut', 500)
    const split = await pixels()
    const { decodeRGBA } = await import('../core/png.mjs')
    const rgba = (s) => decodeRGBA(Buffer.from(s.split(',')[1], 'base64'), 'canvas').pixels
    const a = rgba(dry),
      b2 = rgba(scene),
      mix = rgba(split)
    for (let row = 0; row < 832; row++) {
      const start = row * 1664 * 4,
        mid = start + 832 * 4,
        end = start + 1664 * 4
      assert.ok(mix.subarray(start, mid).equals(a.subarray(start, mid)))
      assert.ok(mix.subarray(mid, end).equals(b2.subarray(mid, end)))
    }
    await p.click('#panoCompare')
    for (const key of ['cam', 'rain', 'fog', 'lum', 'wind', 'reflection']) {
      await set('-' + key, 0)
      assert.ok((await pixels()) !== scene, key)
      if (key === 'cam') assert.equal(await p.isChecked('#panoAuto'), false)
      await p.click('#panoReset')
      await set('Time', 2100)
      assert.ok((await pixels()) === scene, key + ' reset')
    }
    const layers = new Set()
    for (let i = 1; i <= 7; i++) {
      await p.selectOption('#panoLayer', { index: i })
      assert.ok(await p.isDisabled('#pano-fog'))
      layers.add(await pixels())
    }
    assert.equal(layers.size, 7)
    await p.selectOption('#panoLayer', { index: 0 })
    const [png] = await Promise.all([p.waitForEvent('download'), p.click('#panoSave')])
    assert.equal(png.suggestedFilename(), 'forest-one-surfaces-2100.png')
    assert.ok(fs.readFileSync(await png.path()).toString('base64') === scene.split(',')[1])
    await png.delete()
    await set('Time', 12320)
    assert.equal(await p.textContent('#panoFrame'), 'Pose 352 / 352')
    await p.click('#panoPlay')
    await p.waitForFunction(() => +document.getElementById('panoTime').value < 5000, null, {
      timeout: 3500,
    })
    await p.click('#panoPlay')
    await p.click('#panoFull')
    await p.waitForSelector('#panoExit')
    await p.click('#panoExit')
    await p.waitForSelector('#panoExit', { state: 'hidden' })
    await set('Time', 2100)
    for (const width of [1440, 1280, 1151, 900, 768, 600, 390, 320]) {
      await p.setViewportSize({ width, height: 820 })
      if (width === 390) await shot('forest-mobile')
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width)
      const area = await p.locator('#panoCanvas').boundingBox()
      assert.ok(Math.abs(area.width - area.height * 2) < 1)
    }
    assert.equal(
      await p.evaluate(() => document.querySelector('#panoCanvas').getContext('webgl2').getError()),
      0,
    )
    await p.goto(pathToFileURL(path.resolve('examples/forest/reviews/index.html')).href + '#forest')
    await p.waitForSelector('#panoPlayer[data-view="one"]')
    await choose('close')
    await p.waitForFunction(() => document.querySelector('#panoCanvas').width === 420)
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 320)
    assert.deepEqual(errors, [])
    console.log(
      'Forest · pixel comparison, 7 layers and maps, 6 controls, playback, fullscreen, PNG, 8 viewport widths',
    )
  } finally {
    await b.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
