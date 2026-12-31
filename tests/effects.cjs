const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict')
;(async () => {
  let browser = await chromium.launch({
    executablePath:
      process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--disable-background-networking', '--enable-unsafe-swiftshader'],
  })
  try {
    const p = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
    })
    const errors = []
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
    })
    p.setDefaultTimeout(5000)
    const file = require('node:url').pathToFileURL(
      process.cwd() + '/examples/effects/reviews/index.html',
    ).href
    if (!process.env.FX_URL) await p.context().setOffline(true)
    await p.goto(process.env.FX_URL || file)
    await p.waitForSelector('#fxTitle')
    const save = async (name) => {
      if (process.env.SCREENSHOTS)
        await p.screenshot({ path: process.env.SCREENSHOTS + '/' + name + '.png', scale: 'css' })
    }
    await save('effects-mobile')
    const canvas = p.locator('#fxViews canvas')
    const pixels = () => canvas.evaluateAll((cs) => cs.map((c) => c.toDataURL()))
    const original = await pixels()
    assert.equal(original.length, 2)
    assert.notEqual(...original)
    await canvas.first().tap()
    assert.equal(await canvas.last().isVisible(), false)
    await canvas.first().tap()
    await p.tap('#fxPlay')
    await p.waitForFunction(() => document.getElementById('fxSeek').value !== '11')
    await p.tap('#fxNext')
    assert.equal(await p.textContent('#fxPlay'), 'Play')
    await p.tap('#fxReset')
    assert.deepEqual(await pixels(), original)
    await p.selectOption('#fxBg', 'dock')
    await p.waitForFunction(() => dockImage.naturalWidth > 0)
    await save('effects-dock')
    await p.selectOption('#fxBg', 'night')
    for (const [id, v] of [
      ['fxPower', 50],
      ['fxScale', 125],
      ['fxColor', '#19ffaa'],
      ['fxSeed', 216],
      ['fxMs', 876],
    ]) {
      await p.locator('#' + id).evaluate((el, n) => {
        el.value = n
        el.dispatchEvent(new Event('input'))
        el.dispatchEvent(new Event('change'))
      }, v)
      if (id !== 'fxMs') assert.notDeepEqual(await pixels(), original)
    }
    await p.locator('#list button').nth(1).tap()
    await p.locator('#list button').first().tap()
    assert.equal(await p.inputValue('#fxSeed'), '216')
    await p.tap('#fxReset')
    for (let i = 0; i < 5; i++) {
      await p.locator('#list button').nth(i).tap()
      assert.equal(await canvas.count(), 2)
      assert.notEqual(...(await pixels()))
      await p.tap('#fxPrev')
      await p.tap('#fxNext')
    }
    await p.locator('#list button').first().tap()
    for (const width of [320, 360, 390, 430, 844, 1366]) {
      await p.setViewportSize({ width, height: width === 844 ? 390 : 850 })
      assert(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow ' + width,
      )
    }
    await save('effects')
    if (process.env.SCREENSHOTS) {
      const fs = require('node:fs')
      for (const fmt of ['aseprite', 'png', 'json']) {
        await p.selectOption('#fxFormat', fmt)
        const [download] = await Promise.all([p.waitForEvent('download'), p.tap('#fxSave')])
        await download.saveAs(process.env.SCREENSHOTS + '/' + download.suggestedFilename())
      }
      const base = process.env.SCREENSHOTS + '/arcane-studio'
      const { decodeRGBA } = await import('../core/png.mjs')
      const pixelsOf = (path) => decodeRGBA(fs.readFileSync(path), path).pixels
      assert.deepEqual(
        pixelsOf(base + '.png'),
        pixelsOf('examples/effects/reviews/effects/arcane/studio.png'),
      )
      assert.equal(JSON.parse(fs.readFileSync(base + '.json')).effect.engine, 'studio')
      assert.equal(fs.readFileSync(base + '.aseprite').readUInt16LE(4), 0xa5e0)
    }
    assert.deepEqual(errors, [])
    console.log('Effects · 5 pairs, 6 widths, playback, settings and export')
  } finally {
    await browser.close()
  }
})()
