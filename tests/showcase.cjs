const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
const assert = require('node:assert/strict')
async function run() {
  const b = await chromium.launch({
    executablePath:
      process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args: ['--disable-background-networking', '--enable-unsafe-swiftshader'],
  })
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('requestfailed', (r) => errors.push(r.url().slice(0, 100)))
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  await p.context().setOffline(true)
  try {
    const url = pathToFileURL(path.resolve(process.argv[2], 'index.html')).href
    await p.goto(url)
    await p.waitForFunction(() => document.querySelectorAll('canvas[data-ready]').length === 3)
    await p.evaluate(() => document.fonts.ready)
    assert.ok(await p.evaluate(() => document.fonts.check('24px Jersey')))
    async function checkParallax() {
      const layers = p.locator('.landscape > *')
      assert.equal(await layers.count(), 3)
      await p.mouse.move(20, 40)
      await p.waitForFunction(() => {
        const offsets = Array.from(document.querySelectorAll('.landscape > *'),
          (el) => new DOMMatrix(getComputedStyle(el).transform).m41)
        return offsets[0] > 0 && offsets[1] > offsets[0] && offsets[2] > offsets[1]
      }, null, { timeout: 3000 })
      await p.emulateMedia({ reducedMotion: 'reduce' })
      await p.mouse.move(1270, 600)
      await p.waitForFunction(() =>
        [...document.querySelectorAll('.landscape > *')].every(
          (el) => getComputedStyle(el).transform === 'none',
        ), null, { timeout: 3000 })
    }
    const animated = () => p.locator('.spirit').evaluate((el) => getComputedStyle(el).animationName)
    const sceneMotion = () => p.locator('.strip div').evaluateAll((panels) =>
      panels.map((panel) => getComputedStyle(panel, '::after').animationName !== 'none'),
    )
    assert.deepEqual(await sceneMotion(), [true, true, true])
    assert.equal(await animated(), 'float-spirit')
    await checkParallax()
    assert.equal(await animated(), 'none')
    assert.deepEqual(await sceneMotion(), [false, false, false])
    await p.mouse.move(720, 500)
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    const home = p.getByRole('link', { name: 'Pixel Studio home', exact: true })
    assert.equal(await home.evaluate((a) => a.href), url)
    const tiles = p.locator('.grid .tile')
    await p.getByRole('link', { name: 'Playable scenes', exact: true }).focus()
    await p.keyboard.press('Enter')
    await p.waitForURL(new URL('examples/crossing/reviews/index.html', url).href)
    await home.click()
    await p.waitForURL(url)
    await p.waitForFunction(() => document.querySelectorAll('canvas[data-ready]').length === 3)
    assert.deepEqual(await tiles.allInnerTexts(), [
      'Playable scenes',
      'Character',
      'Environments',
      'Objects',
      'Effects',
    ])
    assert.doesNotMatch(await p.innerText('body'), /Project gallery|local projects|works offline/i)
    assert.equal(
      await p.locator('img').evaluateAll((imgs) => imgs.every((i) => i.naturalWidth > 0)),
      true,
    )
    for (const width of [1440, 1024, 768, 390, 320]) {
      await p.setViewportSize({ width, height: width <= 390 ? 844 : 900 })
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width)
      const capture = async (name) => {
        if (process.env.SCREENSHOTS && [1440, 390].includes(width))
          await p.screenshot({
            path: path.join(process.env.SCREENSHOTS, name + '-' + width + '.png'),
            fullPage: true,
          })
      }
      await capture('studio')
      for (const [name, n] of [
        ['environments', 4],
        ['objects', 3],
      ]) {
        const button = p.locator('[aria-controls="' + name + '"]')
        const dialog = p.locator('#' + name)
        if (width === 1440) {
          await button.focus()
          await p.keyboard.press('Enter')
        } else await button.click()
        assert.ok(await dialog.isVisible())
        assert.equal(await dialog.locator('a').count(), n)
        assert.ok(await dialog.evaluate((el) => el.scrollWidth === el.clientWidth))
        await capture(name)
        if (name === 'objects') await dialog.locator('button').click()
        else await p.keyboard.press('Escape')
        assert.ok(await dialog.isHidden())
      }
    }
    await p.setViewportSize({ width: 1360, height: 860 })
    const selectors = {
      Character: '#figure',
      'The Compass': '#assembly',
      'Courier Island': '#harbour',
      'Playable scenes': '#grid a.cover',
      'Rowan in the Forest': '#panoPlayer[data-view="one"]',
      'Godot and Unity': '#status:not(:empty)',
      'Treasure chest': '#volViews canvas',
      'Firefly Outpost': '#cards canvas',
      Mailbox: '#shopName',
      Effects: '#fxCatalog',
    }
    const links = await p
      .locator('.grid a, dialog a')
      .evaluateAll((anchors) =>
        anchors.map((a) => [a.querySelector('span').firstChild.textContent.trim(), a.href]),
      )
    assert.deepEqual(links.map(([name]) => name).sort(), Object.keys(selectors).sort())
    for (const [name, dest] of links) {
      await p.goto(dest)
      await p.waitForSelector(selectors[name], { timeout: 10000 })
      if (name === 'Playable scenes') {
        assert.equal(await p.textContent('h1'), name)
        assert.equal(await p.locator('#grid a.cover').count(), 14)
      }
      if (name === 'Mailbox' || name === 'The Compass')
        assert.equal(await p.textContent('#shopName'), name)
      assert.equal(await p.getAttribute('html', 'lang'), 'en')
      assert.ok(await p.evaluate(async () => {
        await document.fonts.ready
        const planes = document.querySelectorAll('.landscape img')
        return planes.length === 3 && [...planes].every((img) => img.naturalWidth > 0)
          && document.fonts.check('24px Jersey')
          && getComputedStyle(document.querySelector('header .project')).fontFamily.includes('Jersey')
      }))
      assert.doesNotMatch(
        await p.innerText('body'),
        /SpriteKiln|PixelFX|ply2d|prototypes|technical credits|sources|local project/i,
      )
      assert.doesNotMatch(await p.innerText('header'), /\bV?\d+\.\d+\.\d+\b/i)
      if (name === 'Character') {
        await checkParallax()
        await p.emulateMedia({ reducedMotion: 'no-preference' })
        await home.focus()
        await p.keyboard.press('Enter')
      } else {
        await home.click()
      }
      await p.waitForURL(url, { timeout: 5000 })
      await tiles.first().waitFor()
    }
    assert.deepEqual(errors, [])
    console.log('Gallery · 5 tiles · 10 offline views · 5 widths')
  } finally {
    await b.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
