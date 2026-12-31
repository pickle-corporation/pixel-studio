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
    await p.goto(pathToFileURL(path.resolve('examples/forest/reviews/forest-engines.html')).href)
    await p.waitForSelector('#status:not(:empty)')
    const shot = async (n) => {
      if (process.env.SCREENSHOTS)
        await p.screenshot({ path: path.join(process.env.SCREENSHOTS, n + '.png'), fullPage: true })
    }
    await shot('engines')
    const { decodeRGBA } = await import('../core/png.mjs')
    const { hash } = await import('../core/io.mjs')
    const report = JSON.parse(fs.readFileSync('examples/forest/sources/proofs/forest/report.json'))
    await p.locator('#split').evaluate((el) => {
      el.value = 0
      el.dispatchEvent(new Event('input'))
    })
    for (const engine of ['godot', 'unity']) {
      await p.click('#' + engine)
      await p.waitForSelector('#' + engine + '[aria-pressed=true]')
      for (let i = 0; i < 5; i++) {
        const key = '#shots button:nth-child(' + (i + 1) + ')'
        await p.click(key)
        await p.waitForSelector(key + '[aria-pressed=true]')
        assert.equal(await p.textContent('#status'), '✓ Match')
        const raw = await p.locator('#screen').evaluate((c) => c.toDataURL())
        const { pixels } = decodeRGBA(Buffer.from(raw.split(',')[1], 'base64'), engine)
        assert.equal(hash(pixels), report.shots[i][engine].pixels)
      }
    }
    await p.click('#wipe')
    await p.click('#shots button:first-child')
    await p.waitForSelector('#shots button:first-child[aria-pressed=true]')
    await p.click('#zoom')
    await shot('engines-zoom')
    await p.click('#diff')
    assert.ok(await p.isHidden('#split'))
    await p.click('#wipe')
    for (const width of [1280, 950, 768, 390, 320]) {
      await p.setViewportSize({ width, height: 840 })
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width)
      if (width === 390) await shot('engines-mobile')
    }
    await p.click('#play')
    await p.waitForSelector('#panoPlayer[data-view="one"]')
    assert.ok(await p.isVisible('#panoNative'))
    assert.deepEqual(errors, [])
    console.log(
      '10 captures natives identiques aux pixels d’origine · modes et navigation hors ligne',
    )
  } finally {
    await b.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
