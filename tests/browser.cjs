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
    const p = await browser.newPage({ viewport: { width: 1376, height: 840 } }),
      errors = []
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
    })
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text())
    })
    const url = (file) => require('node:url').pathToFileURL(process.cwd() + '/' + file).href
    await p.context().setOffline(true)
    p.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push(req.url())
    })
    const shot = async (n) => {
      if (process.env.SCREENSHOTS)
        await p.screenshot({ path: process.env.SCREENSHOTS + '/' + n + '.png' })
    }
    const select = async (i) => p.locator('#list button').nth(i).click()
    const png = () => p.locator('#image').evaluate((c) => c.toDataURL())
    await p.goto(url('library/index.html'))
    assert.equal(await p.locator('header .offline').count(), 0)
    assert.doesNotMatch(await p.innerText('header'), /\bV?\d+\.\d+\.\d+\b/i)
    assert.ok(await p.getByRole('link', { name: 'Pixel Studio home' }).isVisible())
    await p.waitForFunction(() => document.querySelectorAll('.thumb img').length > 0)
    await p.evaluate(() =>
      Promise.all([...document.querySelectorAll('.thumb img')].map((img) => img.decode())),
    )
    await shot('library')
    await p.fill('#search', 'walk')
    assert.equal(await p.locator('#shelf button').count(), 11)
    await p.selectOption('#group', 'S')
    assert.equal(await p.locator('#shelf button').count(), 6)
    await p.locator('#shelf button').first().click()
    await p.locator('#art img').evaluate((img) => img.decode())
    assert(await p.isEnabled('#next'))
    let src = await p.getAttribute('#art img', 'src')
    await p.click('#next')
    assert.notEqual(src, await p.getAttribute('#art img', 'src'))
    await p.click('#close')
    await p.selectOption('#group', 'P')
    await p.fill('#search', 'P07')
    await p.locator('#shelf button').first().click()
    assert.equal(await p.locator('#art img').count(), 0)
    await p.goto(url('examples/outpost/reviews/index.html'))
    await p.waitForSelector('#cards canvas', { timeout: 5000 })
    assert.equal(await p.locator('#cards button').count(), 3)
    assert.equal(await p.locator('#swatches button').count(), 24)
    await shot('series')
    await p.click('#sample')
    assert.equal(await p.locator('.indicator.warn').count(), 3)
    await p.click('#mapped')
    assert.equal(await p.locator('.indicator.warn').count(), 0)
    await p.click('#native')
    assert.equal((await p.locator('#cards canvas').first().boundingBox()).width, 96)
    await p.locator('#cards button').nth(1).click()
    await p.click('#sourceInfo summary')
    assert.match(await p.textContent('#prompt'), /lantern.png/)
    await p.click('[data-mode=diff]')
    await p.click('#overview')
    for (const width of [1440, 1080, 768, 390, 360]) {
      await p.setViewportSize({ width, height: 844 })
      assert(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'Series · width ' + width,
      )
    }
    await p.setViewportSize({ width: 1376, height: 840 })
    await p.goto(url('examples/marlow/reviews/index.html'))
    await p.waitForSelector('#rigPlay', { timeout: 5000 })
    const frames = p.locator('#strip button')
    const figure = () => p.locator('#figure').evaluate((c) => c.toDataURL())
    assert.equal(await frames.count(), 8)
    await frames.first().click()
    await shot('marlow')
    await p.keyboard.press('ArrowRight')
    assert.match(await p.textContent('#poseTime'), /2 \/ 8/)
    await p.click('#rigPlay')
    await p.waitForFunction(
      () => !document.querySelector('#poseTime').textContent.startsWith('2 /'),
    )
    await p.locator('#actions button').last().click()
    await frames.nth(4).click()
    assert.equal(await p.textContent('#event'), 'inspect')
    await p.selectOption('#socket', 'glassCenter')
    assert.match(await p.textContent('#xyz'), /X /)
    const equipped = await figure()
    await p.locator('#parts input').nth(4).uncheck()
    const hidden = await figure()
    assert.notEqual(hidden, equipped)
    await p.click('#resetLayers')
    assert.equal(await figure(), equipped)
    await p.selectOption('#gear', '1')
    assert.notEqual(await figure(), hidden)
    assert.notEqual(await figure(), equipped)
    await p.selectOption('#gear', '3')
    assert.match(await p.textContent('#xyz'), /Missing/)
    await p.selectOption('#rightView', '0')
    assert(await p.isHidden('#readout'))
    await p.selectOption('#rightView', 'rig')
    await p.selectOption('#gear', '0')
    assert.doesNotMatch(await p.innerText('.rigPanel'), /Check|Flicker|No issues/i)
    for (const facing of ['SW', 'W']) {
      await p.locator('#facings').getByRole('button', { name: facing, exact: true }).click()
      assert((await p.textContent('#look')).endsWith('· ' + facing))
    }
    await p.selectOption('#speed', '0.25')
    await p.click('#rigPlay')
    assert.equal(await p.inputValue('#speed'), '0.25')
    await p.selectOption('#speed', '1')
    await p.waitForFunction(() => document.querySelector('#rigPlay').textContent === '▶')
    assert.match(await p.textContent('#poseTime'), /8 \/ 8/)
    for (const width of [1440, 1080, 768, 390, 360]) {
      await p.setViewportSize({ width, height: 844 })
      assert(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'Marlow · largeur ' + width,
      )
    }
    await p.setViewportSize({ width: 1376, height: 840 })
    await p.goto(url('examples/compass/reviews/index.html'))
    await p.waitForSelector('#assembly', { timeout: 5000 })
    const plates = p.locator('#plates .plate')
    const view = async (i) =>
      plates
        .nth(i)
        .locator('canvas')
        .evaluate((c) => c.toDataURL())
    const switches = p.locator('#switches button')
    assert.equal(await plates.count(), 1)
    const reference = [await view(0)]
    await shot('compass')
    await p.locator('#shopDiff').click()
    for (const result of await p.locator('#plates small').allTextContents())
      assert.equal(result, '0 changed pixels')
    await switches.nth(1).click()
    for (const result of await p.locator('#plates small').allTextContents())
      assert.doesNotMatch(result, /^0 changed pixels/)
    await p.click('#shopDiff')
    await switches.nth(3).click()
    await p.waitForFunction(() => document.querySelector('#angle').textContent === '90°')
    await p.locator('#degrees').fill('3')
    assert.equal(await p.textContent('#angle'), '45°')
    await p.click('#sectionView')
    assert(await p.isDisabled('#degrees'))
    assert.equal(await plates.first().locator('small').textContent(), 'Interior')
    await p.click('#shopReset')
    await p.click('#shopGrid')
    assert.notEqual(await view(0), reference[0])
    await p.click('#shopScale')
    assert.equal((await plates.first().locator('canvas').boundingBox()).width, 224)
    await select(1)
    await shot('mailbox')
    assert(await p.isHidden('#sectionView'))
    const flag = await view(0)
    await switches.first().click()
    assert.notEqual(await view(0), flag)
    await select(0)
    assert.equal(await view(0), reference[0])
    for (const width of [1440, 1080, 768, 390, 360]) {
      await p.setViewportSize({ width, height: 844 })
      assert(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'Boussole · largeur ' + width,
      )
    }
    await p.setViewportSize({ width: 1376, height: 840 })
    await p.goto(url('examples/harbor/reviews/index.html'))
    await p.waitForSelector('#harbour')
    const harbour = p.locator('#harbour')
    const mapPixels = async () =>
      harbour.evaluate(async (canvas) => {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        return canvas.toDataURL()
      })
    for (const [i, steps] of [66].entries()) {
      await select(i)
      await p.click('#sailRestart')
      assert(await p.isVisible('#lightControls'))
      await p.selectOption('#lightPass', '3')
      const visibleActor = await harbour.evaluate(async (c) => {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
        let count = 0
        for (let i = 0; i < data.length; i += 4) if (data[i] === 255) count++
        return count
      })
      assert.equal(visibleActor, 931)
      await p.selectOption('#lightPass', '0')
      const night = await mapPixels()
      assert.equal(await mapPixels(), night)
      await p.click('[data-hour="12"]')
      const day = await mapPixels()
      assert(day !== night)
      await p.click('[data-hour="0"]')
      const midnight = await mapPixels()
      assert(midnight !== day)
      if (i === 0) {
        const range = async (id, value) =>
          p.locator(id).evaluate((el, n) => {
            el.value = n
            el.dispatchEvent(new Event('input'))
          }, value)
        await p.click('#wetMirror')
        assert(midnight !== (await mapPixels()))
        await p.click('#wetMirror')
        await range('#rainLevel', 0)
        assert(midnight !== (await mapPixels()))
        await range('#rainLevel', 65)
        assert(midnight === (await mapPixels()))
        const box = await harbour.boundingBox()
        await p.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.4)
        await p.mouse.down()
        await p.mouse.move(box.x + box.width * 0.33, box.y + box.height * 0.47)
        await p.mouse.up()
        const moved = await mapPixels()
        assert(midnight !== moved)
        await p.click('#mobileLight')
        assert(moved !== (await mapPixels()))
        await p.click('#returnLamp')
        assert(midnight === (await mapPixels()))
        await p.click('#splitLight')
        const half = await mapPixels()
        await range('#sunCut', 85)
        assert(half !== (await mapPixels()))
        await p.click('#splitLight')
        const passes = new Set([midnight])
        for (let n = 1; n < 5; n++) {
          await p.selectOption('#lightPass', String(n))
          passes.add(await mapPixels())
        }
        assert.equal(passes.size, 5)
        await p.selectOption('#lightPass', '0')
        assert(midnight === (await mapPixels()))
        const download = p.waitForEvent('download')
        await p.click('#saveLight')
        const saved = await download
        assert.equal(await saved.failure(), null)
        const bytes = require('node:fs').readFileSync(await saved.path())
        assert.equal('data:image/png;base64,' + bytes.toString('base64'), midnight)
        await saved.delete()
        await p.click('#sunCycle')
        await p.click('#sailPause')
        await p.waitForFunction(() => document.querySelector('#sunTime').textContent !== '00:00')
        await p.click('#sailPause')
        assert(midnight !== (await mapPixels()))
        await p.click('#sailRestart')
      }
      await p.click('#planView')
      const volume = await mapPixels()
      const origin = await p.textContent('#landPosition')
      assert.equal(await p.textContent('#mapProgress'), '0 / ' + steps + ' steps')
      const lighting = new Set([volume])
      for (const choice of ['before', 'off', 'cast', 'contact', 'both']) {
        await p.selectOption('#mapShadows', choice)
        const rendered = await mapPixels()
        if (choice === 'both') assert(rendered === volume)
        else assert(!lighting.has(rendered))
        lighting.add(rendered)
      }
      assert.equal(await p.textContent('#landPosition'), origin)
      await shot('island')
    }
    await select(0)
    await p.click('#planView')
    await p.click('#sailRestart')
    for (const id of ['landGrid', 'landPath', 'propsToggle', 'mapScale']) {
      const prior = await p.getAttribute('#' + id, 'aria-pressed')
      await p.click('#' + id)
      assert.notEqual(await p.getAttribute('#' + id, 'aria-pressed'), prior)
      if (id === 'mapScale') assert.equal((await harbour.boundingBox()).width, 1680)
      await p.click('#' + id)
    }
    const place = require('../examples/harbor/reviews/scenes/island/map.json')
    const bounds = await harbour.boundingBox()
    const go = async ([x, y]) =>
      p.mouse.click(bounds.x + (x * bounds.width) / 840, bounds.y + (y * bounds.height) / 560)
    await go(Object.values(place.cells).find((c) => c.block).pos)
    assert.equal(await p.textContent('#mapProgress'), '0 / 66 steps')
    await go(place.cells[place.route[1]].pos)
    await p.mouse.move(0, 0)
    await p.waitForFunction(
      () => document.querySelector('#mapProgress').textContent === '1 / 1 steps',
      null,
      { timeout: 3500 },
    )
    assert.ok(
      (await p.textContent('#landPosition')).startsWith(
        '(' + place.route[1].replace(',', ', ') + ')',
      ),
    )
    await p.click('#sailPause')
    await p.waitForFunction(
      () => document.querySelector('#mapProgress').textContent.startsWith('1 / 66'),
      null,
      { timeout: 3500 },
    )
    const widths = async () => {
      for (const width of [1440, 1080, 768, 390, 360]) {
        await p.setViewportSize({ width, height: 844 })
        assert(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          'Port · largeur ' + width,
        )
      }
    }
    await widths()
    await p.click('#litView')
    await widths()
    await select(1)
    await widths()
    await p.click('#tileSides button:first-child')
    assert.match(await p.textContent('#tileKey'), /^quay_1_0/)
    for (const [name, count] of Object.entries({
      quay: 64,
      pier: 64,
      bridge: 64,
      water: 4,
      'stairs-x': 1,
      'stairs-y': 1,
    })) {
      await p.selectOption('#tileFamily', name)
      assert.equal(await p.locator('#tileGallery button').count(), count)
      assert.equal(await p.isDisabled('#tileSides button:first-child'), count < 64)
    }
    await p.setViewportSize({ width: 1376, height: 840 })
    for (const name of ['Yellow shrub', 'Red shrub']) {
      await p.locator('#list button').filter({ hasText: name }).click()
      assert(await p.isVisible('#slider'))
      await p.click('[data-mode=left]')
      const oldBush = await png()
      await p.click('[data-mode=right]')
      assert.notEqual(oldBush, await png())
    }
    await select(0)
    assert(await p.isVisible('#harbour'))
    console.log(
      'Offline Chrome · library, sprite series, Marlow, The Compass, harbor and lighting at 5 widths',
    )
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})()
