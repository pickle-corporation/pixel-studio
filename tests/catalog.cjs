const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({
    executablePath:
      process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args: ['--disable-background-networking'],
  })
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 940 }, reducedMotion: 'reduce' })
    const errors = []
    p.on('pageerror', (err) => {
      errors.push(err.message)
      console.log(err.message)
    })
    p.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push(req.url())
    })
    p.setDefaultTimeout(7500)
    await p.context().setOffline(true)
    await p.goto(
      require('node:url').pathToFileURL(process.cwd() + '/examples/effects/reviews/index.html')
        .href + '#catalog',
    )
    await p.waitForSelector('#fxCatalog')
    await p.waitForFunction(() =>
      document
        .querySelector('#fxGrid canvas')
        .getContext('2d')
        .getImageData(0, 0, 128, 86)
        .data.some((x) => x),
    )
    const { readFileSync, mkdirSync } = require('node:fs'),
      path = require('node:path')
    const results = p.locator('#fxGrid button:visible')
    const shots = process.env.SCREENSHOTS
    assert.equal(await results.count(), 244)
    assert.equal(await p.locator('#fxGroup option').count(), 22)
    assert.deepEqual(await p.locator('#fxViews figcaption').allTextContents(), [
      'A · Frost nova',
      'B · Fire ring',
    ])
    if (shots) await p.screenshot({ path: path.join(shots, 'catalogue.png') })
    await p.fill('#fxFind', 'ice')
    assert.equal(await results.count(), 14)
    await p.selectOption('#fxGroup', 'fire')
    assert.equal(await results.count(), 0)
    await p.click('#fxUnfilter')
    await p.selectOption('#fxLoop', 'true')
    assert.equal(await results.count(), 108)
    await p.click('#fxUnfilter')
    await p.click('#fxPin')
    await p.click('[data-id="arcane/portal"]')
    assert.deepEqual(await p.locator('#fxViews figcaption').allTextContents(), [
      'A · Fire ring',
      'B · Portal',
    ])
    const sample = () =>
      p.locator('#fxViews canvas').evaluateAll((cs) => cs.map((c) => c.toDataURL()))
    const before = await sample()
    await p.locator('#fxColor').evaluate((el) => {
      el.value = '#ff6400'
      el.dispatchEvent(new Event('change'))
    })
    const after = await sample()
    assert.equal(before[0], after[0])
    assert.notEqual(before[1], after[1])
    await p.click('#fxUnpin')
    assert.equal(await p.locator('#fxViews canvas').count(), 1)
    await p.click('#fxPlay')
    const initial = await p.inputValue('#fxSeek')
    await p.waitForFunction((t) => document.getElementById('fxSeek').value !== t, initial)
    await p.click('#fxNext')
    await p.selectOption('#fxBg', 'dock')
    await p.click('#fxPivot')
    await p.selectOption('#fxBg', 'night')
    await p.click('#fxPivot')
    const dry = await p.evaluate(() => {
      const missing = []
      for (const btn of document.querySelectorAll('#fxGrid button')) {
        btn.click()
        const canvas = document.querySelector('#fxViews canvas')
        const rgba = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
        if (!rgba.some((b, i) => i % 4 === 3 && b)) missing.push(btn.dataset.id)
      }
      return missing
    })
    assert.deepEqual(dry, [])
    await p.fill('#fxFind', 'frost nova')
    await results.first().click()
    assert.equal(await p.textContent('#fxPath'), 'ice/frost-nova')
    if (shots) {
      const dir = path.join(shots, 'downloads')
      mkdirSync(dir, { recursive: true })
      for (const fmt of ['json', 'png', 'aseprite']) {
        await p.selectOption('#fxFormat', fmt)
        const [download] = await Promise.all([
          p.waitForEvent('download', { timeout: 30000 }),
          p.click('#fxSave'),
        ])
        await download.saveAs(path.join(dir, download.suggestedFilename()))
      }
      const ase = readFileSync(path.join(dir, 'ice-frost-nova-catalog.aseprite'))
      assert.equal(ase.readUInt16LE(4), 0xa5e0)
      assert.ok(ase.includes(Buffer.from('ice-frost-nova')))
      const doc = JSON.parse(readFileSync(path.join(dir, 'ice-frost-nova.json')))
      const { makeEffect } = await import('../core/effects.mjs')
      const { decodeRGBA } = await import('../core/png.mjs')
      const original = makeEffect(doc).variants[0]
      assert.deepEqual(
        decodeRGBA(Buffer.from(original.png, 'base64'), 'Node').pixels,
        decodeRGBA(readFileSync(path.join(dir, 'ice-frost-nova-catalog.png')), 'Chrome').pixels,
      )
    }
    for (const width of [320, 390, 770, 1055, 1280, 1680]) {
      await p.setViewportSize({ width, height: 900 })
      assert(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow ' + width,
      )
    }
    await p.click('#fxReturn')
    await p.waitForSelector('#fxBrowse')
    assert.equal(await p.locator('#fxViews canvas').count(), 2)
    await p.click('#fxBrowse')
    assert.equal(await p.textContent('#fxPath'), 'ice/frost-nova')
    console.log('244 effects, 21 groups, paired settings, search and offline playback')
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
})()
