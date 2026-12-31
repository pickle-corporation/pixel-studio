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
    const fs = require('node:fs')
    const output = process.argv[2]
    assert(output, 'Choose a new output directory')
    fs.mkdirSync(output)
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    await p.clock.install({ time: new Date(2026, 1, 1) })
    await p.clock.pauseAt(new Date(2026, 1, 1, 0, 0, 1))
    await p.goto(url('examples/harbor/reviews/index.html'))
    await p.waitForSelector('#litView', { timeout: 5000 })
    const save = async (name) => {
      const data = await p.evaluate(() => document.querySelector('#harbour').toDataURL())
      fs.writeFileSync(output + '/' + name + '.png', Buffer.from(data.split(',')[1], 'base64'))
    }
    const change = async (hour, rain) =>
      p.evaluate(
        ([hour, rain]) => {
          for (const [id, n] of [
            ['sunHour', hour],
            ['rainLevel', rain],
          ]) {
            const el = document.getElementById(id)
            el.value = n
            el.dispatchEvent(new Event('input'))
          }
        },
        [hour, rain],
      )
    const click = async (selector) => p.evaluate((s) => document.querySelector(s).click(), selector)
    let n = 0
    for (const [i, name] of ['island'].entries()) {
      await p.evaluate((i) => document.querySelectorAll('#list button')[i].click(), i)
      await p.clock.fastForward(30)
      for (let j = 0; j < 60; j++) {
        const f = j / 59
        await change(0, Math.round(85 - 55 * f))
        if (j >= 10) {
          const box = await p.locator('#harbour').boundingBox()
          await p.mouse.move(
            box.x + box.width * (0.24 + (0.52 * (j - 10)) / 50),
            box.y + box.height * (0.49 + 0.12 * Math.sin(f * 7)),
          )
          if (j === 10) await p.mouse.down()
          if (j === 59) await p.mouse.up()
        }
        await p.clock.fastForward(67)
        if (process.argv.includes('--movie')) await save('movie-' + n)
        n++
      }
      await click('#returnLamp')
      await click('#sailPause')
      for (const [index, hour] of [720, 1080, 0, 0].entries()) {
        await change(hour, 65)
        if (index === 3) {
          const box = await p.locator('#harbour').boundingBox()
          await p.mouse.click(box.x + box.width * 0.57, box.y + box.height * 0.48)
        }
        await p.clock.fastForward(50)
        await save(name + '-' + index)
      }
      console.log(name, n)
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})()
