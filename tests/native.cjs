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
    const { shots } = await import('../exporters/panorama/index.mjs')
    const dir = process.env.PIXEL_CAPTURES
    await p.waitForSelector('#panoPlayer[data-view="one"]')
    for (const shot of shots) {
      await set('Time', shot.ms)
      for (const field of ['rain', 'wind', 'lum', 'fog', 'reflection'])
        await set('-' + field, Math.round(shot[field] * 100))
      const data = await p.locator('#panoCanvas').evaluate((c) => c.toDataURL())
      fs.writeFileSync(
        path.join(dir, 'studio-' + shot.id + '.png'),
        Buffer.from(data.split(',')[1], 'base64'),
      )
    }
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
