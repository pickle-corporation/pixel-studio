const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { pathToFileURL } = require('node:url')
const { execFileSync } = require('node:child_process')
const { chromium } = require('playwright-core')

async function main() {
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  })
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'composition-'))
  try {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    await page.addInitScript(() => {
      window.requestAnimationFrame = (cb) => {
        if (cb.name === 'tick') window.next = cb
        return 1
      }
    })
    const dir = path.join(tmp, 'play')
    fs.mkdirSync(path.join(tmp, 'sources/images'), { recursive: true })
    fs.copyFileSync('viewer/studies/mirror-forest.png', path.join(tmp, 'sources/images/land.png'))
    const recipe = path.join(tmp, 'spec.json')
    const base = {
      art: { land: 'sources/images/land.png' },
      field: {
        spawn: [320, 304],
        bounds: [
          [95, 253, 340],
          [545, 251, 340],
        ],
        rocks: [],
        route: [
          [320, 304],
          [490, 308],
        ],
      },
    }
    const kinds =
      'reflection haze contrast focus rays bloom vignette leaves sunset water fire fireflies snow plants wear scale'.split(
        ' ',
      )
    const make = (kind) => ({ kind, strength: 0.65 })
    fs.writeFileSync(
      recipe,
      JSON.stringify({
        flash: { ...base, title: 'Flash', subject: 'knight', components: kinds.map(make) },
        trace: { ...base, title: 'Trace', subject: 'rowan', components: [make('tracks')] },
      }),
    )
    execFileSync(process.execPath, ['studio.mjs', 'compose', dir, recipe])
    for (const id of ['flash', 'trace']) {
      await page.goto(pathToFileURL(path.join(dir, 'reviews/scenes', id + '.html')).href)
      await page.waitForFunction(() => window.next, null, { polling: 100, timeout: 5000 })
      const snap = (n = 1) =>
        page.evaluate((n) => {
          let t = window.clock ?? performance.now()
          while (n--) next((t += 40))
          window.clock = t
          return document.querySelector('canvas').toDataURL()
        }, n)
      const idle = await snap()
      await page.keyboard.down('d')
      await page.keyboard.down('Shift')
      assert.ok((await snap(20)) !== idle)
      await page.keyboard.up('Shift')
      await page.keyboard.up('d')
      await page.evaluate(() => document.querySelector('#pause').click())
      const fixed = await snap()
      assert.ok((await snap()) === fixed, 'paused pose must remain stable')
      for (const effect of id === 'trace' ? ['tracks', 'atmosphere'] : [...kinds, 'atmosphere']) {
        await page.evaluate((effect) => {
          location.hash = effect
          window.onhashchange()
          document.querySelector('#before').click()
        }, effect)
        const before = await snap()
        await page.evaluate(() => document.querySelector('#after').click())
        assert.ok((await snap()) !== before, effect)
      }
    }
    assert.deepEqual(errors, [])
    console.log('Both characters and 18 independent controls passed')
  } finally {
    await browser.close()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
