const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright-core')
const { decodeImage } = require('../core/png.mjs')

const [project, bundle, output] = process.argv.slice(2)
const { scenes } = JSON.parse(fs.readFileSync(path.join(bundle, 'Godot/scenes.json')))
const web = path.join(output, 'web')

function sample(bytes) {
  const { pixels, width, height } = decodeImage(bytes, 'capture')
  const result = []
  for (let y = 0; y < 45; y++)
    for (let x = 0; x < 80; x++) {
      const cell = [0, 0, 0]
      for (let row = 0; row < 6; row++)
        for (let col = 0; col < 6; col++) {
          const i = Math.floor(((x + (col + 0.5) / 6) * width) / 80),
            j = Math.floor(((y + (row + 0.5) / 6) * height) / 45)
          for (let k = 0; k < 3; k++) cell[k] += pixels[(j * width + i) * 4 + k] / 36
        }
      result.push(...cell)
    }
  return result
}
function difference(a, b) {
  let total = 0
  for (let i = 0; i < a.length; i++) total += Math.abs(a[i] - b[i])
  return Number((total / a.length).toFixed(2))
}

async function main() {
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  })
  try {
    fs.mkdirSync(web, { recursive: true })
    const page = await browser.newPage()
    await page.context().setOffline(true)
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    await page.addInitScript(() => {
      window.requestAnimationFrame = (cb) => {
        if (cb.name === 'tick') window.next = cb
        return 1
      }
    })
    const scores = []
    for (const { id, subject } of scenes) {
      const file = path.join(project, 'reviews/scenes', id + '.html')
      await page.goto(pathToFileURL(file).href)
      await page.waitForFunction(() => window.next, null, { polling: 100, timeout: 5000 })
      const key = subject === 'bike' ? 'ArrowDown' : 'ArrowRight'
      for (const state of ['idle', 'move']) {
        if (state === 'move') {
          await page.keyboard.down('Shift')
          await page.keyboard.down(key)
        }
        const data = await page.evaluate((move) => {
          if (move) for (let i = 1; i <= 36; i++) window.next((i * 1000) / 60)
          else window.next(0)
          return document.querySelector('canvas').toDataURL()
        }, state === 'move')
        const bytes = Buffer.from(data.split(',')[1], 'base64')
        const name = id + '-' + state + '.png'
        fs.writeFileSync(path.join(web, name), bytes)
        const [ref, g, u] = [
          bytes,
          ...['godot', 'unity'].map((engine) => fs.readFileSync(path.join(output, engine, name))),
        ].map(sample)
        scores.push({
          id,
          state,
          webGodot: difference(ref, g),
          webUnity: difference(ref, u),
          godotUnity: difference(g, u),
        })
      }
      await page.keyboard.up(key)
      await page.keyboard.up('Shift')
    }
    assert.deepEqual(errors, [])
    fs.writeFileSync(path.join(output, 'differences.json'), JSON.stringify(scores, null, 2))
    console.table(scores)
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
