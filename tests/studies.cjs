const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright-core')
const { decodeRGBA } = require('../core/png.mjs')

const scenes = {
  pass: ['tracks'],
  titan: ['scale', 'reflection', 'wear'],
  mirror: ['reflection'],
  relic: ['wear'],
  summit: ['haze'],
  snow: ['contrast', 'tracks', 'bloom', 'vignette'],
  spire: ['focus', 'haze'],
  sanctum: ['rays'],
  forge: ['bloom'],
  lantern: ['vignette'],
  velocity: ['speed'],
  canopy: ['leaves'],
  grove: ['sunset', 'rays', 'leaves'],
  night: [],
}

function checkLighting(effect, before, after) {
  const decode = (url) => decodeRGBA(Buffer.from(url.split(',')[1], 'base64'), effect)
  const { width, height, pixels: a } = decode(before)
  const { pixels: b } = decode(after)
  const corners = [0, 0, 0, 0]
  let center = 0
  let warmSpill = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x)
      const red = b[i] - a[i]
      const blue = b[i + 2] - a[i + 2]
      const loss = -(red + b[i + 1] - a[i + 1] + blue)
      const u = (x + 0.5) / width - 0.5
      const v = (y + 0.5) / height - 0.5
      if (Math.abs(u) > 0.4 && Math.abs(v) > 0.4) corners[Number(u > 0) + 2 * Number(v > 0)] += loss
      if (Math.abs(u) < 0.05 && Math.abs(v) < 0.05) center += Math.abs(loss)
      if (a[i] < 128 && red > 8 && red > blue) warmSpill++
    }
  }
  if (effect === '#vignette') {
    for (const corner of corners)
      assert.ok(corner > center, 'Vignette should darken each corner more than the center')
  } else {
    assert.ok(warmSpill > width * height * 0.01, 'Bloom should cast warm light into shadow')
  }
}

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
    const index = pathToFileURL('examples/crossing/reviews/index.html').href
    async function fit() {
      for (const width of [1440, 360]) {
        await page.setViewportSize({ width, height: 840 })
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          page.url() + ' overflows at ' + width,
        )
      }
    }
    await page.goto(index)
    await fit()
    assert.equal(await page.textContent('h1'), 'Playable scenes')
    assert.equal(await page.locator('input, output, #meter, #progress').count(), 0)
    assert.doesNotMatch(await page.innerText('body'), /approv/i)
    const covers = Object.keys(scenes).map((id) => 'scenes/' + id + '.html')
    const links = Object.entries(scenes).flatMap(([id, keys]) =>
      keys.map((key) => 'scenes/' + id + '.html#' + key),
    )
    const primary = Object.entries(scenes).flatMap(([id, [first]]) =>
      first ? ['scenes/' + id + '.html#' + first] : [],
    )
    const urls = (selector) =>
      page.locator(selector).evaluateAll((list) => list.map((a) => a.getAttribute('href')))
    assert.deepEqual((await urls('a.cover')).sort(), [...covers].sort())
    assert.deepEqual((await urls('a.link')).sort(), [...primary].sort())
    await page.getByRole('link', { name: 'Snow tracks' }).click()
    assert.equal(page.url(), new URL('scenes/pass.html#tracks', index).href)
    await page.getByRole('link', { name: 'All scenes' }).click()
    assert.equal(page.url(), index)

    for (const link of links) {
      const target = new URL(link, index)
      await page.goto(target.href)
      await page.waitForSelector('nav a[aria-current][href="' + target.hash + '"]')
      if ((await page.textContent('#pause')) === 'Pause') await page.click('#pause')
      await fit()
      const pixels = () =>
        page.locator('canvas').evaluate(async (canvas) => {
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          )
          return canvas.toDataURL()
        })
      const after = await pixels()
      await page.click('#before')
      const before = await pixels()
      assert.equal(await page.inputValue('#amount'), '0', link)
      assert.ok(before !== after, link + ' has no visible effect')
      await page.fill('#amount', '50')
      assert.equal(await page.textContent('output'), '50%', link)
      const half = await pixels()
      assert.ok(half !== before && half !== after, link + ' has no intermediate setting')
      await page.click('#after')
      assert.ok((await pixels()) === after, link + ' did not restore the paused frame')
      if (link === 'scenes/forge.html#bloom' || link === 'scenes/lantern.html#vignette')
        checkLighting(target.hash, before, after)
      if (primary.includes(link)) {
        const toggle = (id) => page.getAttribute('#' + id, 'aria-pressed')
        assert.equal(await toggle('auto'), 'false')
        await page.click('#pause')
        await page.click('#run')
        assert.equal(await toggle('run'), 'true')
        await page.click('#auto')
        assert.equal(await toggle('auto'), 'true')
        await page.keyboard.press('z')
        assert.equal(await toggle('auto'), 'false')
        const { x, y } = await page.locator('canvas').boundingBox()
        await page.mouse.move(x + 60, y + 60)
        await page.mouse.down()
        await page.mouse.move(x + 105, y + 60)
        assert.ok(await page.isVisible('#stick'))
        await page.mouse.up()
        assert.ok(await page.isHidden('#stick'))
        await page.click('#auto')
        await page.click('#reset')
        assert.equal(await toggle('auto'), 'false')
        assert.equal(await toggle('run'), 'false')
        assert.equal(await page.textContent('#run'), link.includes('velocity') ? 'Boost' : 'Run')
      }
    }
    await page.goto(index)
    await page.getByRole('link', { name: 'Night Crossing' }).click()
    assert.equal(page.url(), new URL('scenes/night.html', index).href)
    await page.waitForSelector('#status:not(:empty)')
    await fit()
    await page.click('#back')
    assert.equal(page.url(), index)
    await page.addInitScript(() => {
      const queue = []
      window.requestAnimationFrame = (cb) => queue.push(cb)
      let now
      window.advanceFrames = (frames) => {
        now ??= performance.now() + 100
        for (let i = 0; i < frames; i++) {
          now += 40
          for (const cb of queue.splice(0)) cb(now)
        }
      }
      window.cyanHeight = (x, y, w, h) => {
        const ctx = document.querySelector('canvas').getContext('2d')
        const { data, width } = ctx.getImageData(x, y, w, h)
        let total = 0,
          count = 0
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] < 100 && data[i + 1] > 180 && data[i + 2] > 180) {
            total += Math.floor(i / 4 / width)
            count++
          }
        }
        return total / count
      }
    })
    await page.goto(new URL('scenes/velocity.html', index).href)
    await page.waitForSelector('nav a[aria-current]', { state: 'attached' })
    async function steer(key) {
      await page.keyboard.down(key)
      const height = await page.evaluate(() => {
        advanceFrames(24)
        return cyanHeight(120, 120, 310, 220)
      })
      await page.keyboard.up(key)
      return height
    }
    const top = await steer('ArrowUp')
    const bottom = await steer('ArrowDown')
    const back = await steer('z')
    assert.ok(bottom - top > 65, 'The bike should cross the road')
    assert.ok(Math.abs(top - back) < 5, 'Z should steer back to the upper lane')
    async function visorHeight(key) {
      await page.evaluate(() => document.querySelector('#reset').click())
      await page.keyboard.down(key)
      const height = await page.evaluate(() => {
        advanceFrames(32)
        return cyanHeight(180, 90, 210, 88)
      })
      await page.keyboard.up(key)
      return height
    }
    const braking = await visorHeight('ArrowLeft')
    const tucked = await visorHeight('Shift')
    assert.ok(tucked > braking + 5, 'The rider should sit taller while braking than boosting')
    await page.goto(new URL('scenes/mirror.html', index).href)
    await page.waitForSelector('nav a[aria-current]', { state: 'attached' })
    const cloakHeight = await page.evaluate(() => {
      advanceFrames(15)
      const ctx = document.querySelector('canvas').getContext('2d')
      const { data, width } = ctx.getImageData(140, 80, 260, 210)
      let top = Infinity,
        bottom = 0
      for (let i = 0; i < data.length; i += 4) {
        const red = data[i]
        if (red > 76 && red > data[i + 1] * 2.7 && red > data[i + 2] * 1.6) {
          const y = Math.floor(i / 4 / width)
          top = Math.min(top, y)
          bottom = Math.max(bottom, y)
        }
      }
      return bottom - top
    })
    assert.ok(cloakHeight > 30 && cloakHeight < 75, 'The cloak must fit the scale of the ruins')
    await page.goto(new URL('scenes/grove.html', index).href)
    await page.waitForSelector('nav a[aria-current]', { state: 'attached' })
    await page.evaluate(() => advanceFrames(1))
    async function crossPuddle(wait) {
      await page.evaluate((wait) => {
        document.querySelector('#reset').click()
        advanceFrames(wait)
      }, wait)
      await page.keyboard.down('Shift')
      await page.keyboard.down('ArrowLeft')
      await page.evaluate(() => advanceFrames(40))
      await page.keyboard.up('ArrowLeft')
      await page.keyboard.up('Shift')
      return page.evaluate((wait) => {
        advanceFrames(36 - wait)
        const ctx = document.querySelector('canvas').getContext('2d')
        return Array.from(ctx.getImageData(165, 295, 95, 20).data)
      }, wait)
    }
    const calm = await crossPuddle(0)
    const wake = await crossPuddle(32)
    const changed = wake.filter((channel, i) => Math.abs(channel - calm[i]) > 25)
    assert.ok(changed.length > 100, 'Boots should disturb the water after leaving the puddle')
    assert.deepEqual(errors, [])
    console.log(links.length + ' effects, ' + covers.length + ' scenes, desktop and mobile passed')
  } finally {
    await browser.close()
  }
})()
