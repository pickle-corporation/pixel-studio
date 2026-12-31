const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
async function main() {
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--disable-background-networking'],
  })
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 930 } })
    const errors = []
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    await p.context().setOffline(true)
    await p.goto(pathToFileURL(path.resolve('examples/chest/reviews/index.html')).href)
    await p.waitForSelector('#volViews canvas', { timeout: 3000 })
    if (process.env.SCREENSHOTS)
      await p.screenshot({
        path: path.join(process.env.SCREENSHOTS, 'volumes.png'),
        fullPage: true,
      })
    const left = p.locator('#volViews select').first()
    const canvas = p.locator('#volViews canvas').first()
    const pose = () => canvas.evaluate((c) => c.toDataURL())
    const start = await pose()
    const box = await canvas.boundingBox()
    await p.mouse.move(box.x + 50, box.y + 60)
    await p.mouse.down()
    await p.mouse.move(box.x + 64, box.y + 80, { steps: 4 })
    await p.mouse.up()
    assert.notEqual(await pose(), start)
    assert.notEqual(
      await p.locator('#volViews small').first().textContent(),
      await p.locator('#volViews small').last().textContent(),
    )
    await p.click('#volReset')
    assert.equal(await pose(), start)
    await p.click('#volOpen')
    await p.waitForFunction(() => document.querySelector('#volOpening').textContent === '0°')
    await p.click('#volSpin')
    await p.waitForFunction(() => document.querySelector('#volDegrees').textContent !== '45°')
    await p.click('#volSpin')
    await p.click('#volReset')
    // Compare browser rendering against independent atlas crops at every key.
    for (const id of ['painted', 'ply2d']) {
      await left.selectOption(id)
      await p.evaluate((id) => {
        const v = project.assets[0].variants.find((v) => v.id === id)
        const g = document.createElement('canvas').getContext('2d')
        g.canvas.width = g.canvas.height = 96
        const [l, r] = document.querySelectorAll('#volViews canvas')
        function check(v, f, c) {
          g.clearRect(0, 0, 96, 96)
          g.drawImage(v.image, f.x, f.y, 96, 96, 0, 0, 96, 96)
          if (c.toDataURL() !== g.canvas.toDataURL()) throw Error([v.id, f.yaw, f.angle].join(' '))
        }
        for (let d = 0; d < 8; d++) {
          const index = 2 + d * 2
          for (const [j, f] of v.clips[index].frames.entries()) {
            $('volYaw').value = f.yaw
            $('volYaw').oninput()
            $('volAngle').value = f.angle
            $('volAngle').oninput()
            check(v, f, l)
            const kiln = project.assets[0].variants.at(-1)
            check(kiln, kiln.clips[index].frames[j], r)
          }
        }
      }, id)
    }
    await p.click('#volSnap')
    await p.locator('#volStrip button').nth(1).click()
    await p.selectOption('#volPart', { index: 3 })
    const layer = await pose()
    assert.ok(
      await canvas.evaluate((c) =>
        c
          .getContext('2d')
          .getImageData(0, 0, 96, 96)
          .data.some((x) => x),
      ),
    )
    await p.click('#volPivot')
    assert.notEqual(await pose(), layer)
    const [png] = await Promise.all([p.waitForEvent('download'), p.click('#volSave')])
    assert.equal(png.suggestedFilename(), 'chest-interactive-45-84.png')
    assert.ok(
      require('node:fs')
        .readFileSync(await png.path())
        .toString('base64') === layer.split(',')[1],
    )
    await png.delete()
    await p.click('#volReset')
    for (const width of [320, 390, 640, 768, 1055, 1440]) {
      await p.setViewportSize({ width, height: 820 })
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width)
    }
    assert.deepEqual(errors, [])
    console.log(
      'Volumes · 3 rendus, 56 poses, geste, lecture, PNG sans guide, 6 largeurs hors ligne',
    )
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
