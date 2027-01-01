const { chromium } = require('playwright-core')
const fs = require('node:fs')
const path = require('node:path')
const { actions, directions, projection } = require('../core/motion.mjs')
const { decodeRGBA, encodeRGBA } = require('../core/png.mjs')

const source = path.join(__dirname, '../viewer/studies')
const destination = path.join(__dirname, '../exporters/scenes')

async function bake({ images }) {
  const art = {}
  for (const [name, url] of Object.entries(images)) {
    const image = new Image()
    image.src = url
    await image.decode()
    art[name] = image
  }
  function surface(key, width, height) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    if (key) ctx.drawImage(art[key], 0, 0, width, height)
    return ctx
  }
  const env = surface('mirror-forest', 80, 45).getImageData(0, 0, 80, 45).data
  const knight = surface('', 208 * 16, 152 * 24)
  let row = 0
  for (const { count, stride, ms } of Object.values(actions)) {
    const speed = stride / ((count * ms) / 1000)
    for (const [i, direction] of directions.entries()) {
      const pose = createKnight(surface, env)
      const vx = speed * Math.cos((i * Math.PI) / 4)
      const vy = speed * Math.sin((i * Math.PI) / 4)
      const player = { x: 320, y: 290, direction, vx, vy }
      for (let frame = -count; frame < count; frame++) {
        const phase = (frame + count) / count
        const time = stride ? (phase * count * ms) / 1000 : (phase * 2 * Math.PI) / 2.7
        const { image, center, line } = pose(player, time, ms / 1000, 1, 1, phase % 1)
        if (frame >= 0)
          knight.drawImage(
            image,
            center - 104,
            line - 120,
            208,
            152,
            frame * 208,
            row * 152,
            208,
            152,
          )
      }
      row++
    }
  }
  const bike = surface('', 336 * 12, 208 * 5)
  const cell = surface('', 336, 208)
  const fade = cell.createLinearGradient(0, 0, 336, 0)
  fade.addColorStop(0, '#0000')
  fade.addColorStop(24 / 336, '#000')
  fade.addColorStop(312 / 336, '#000')
  fade.addColorStop(1, '#0000')
  row = 0
  for (const [speed, turn] of [
    [780, 0],
    [90, 0],
    [1230, 0],
    [780, -1],
    [780, 1],
  ]) {
    const pose = createVelocity({ ctx: cell, art, riderPivot: [168, 190] })
    const dt = 1 / 24
    for (let frame = -24; frame < 12; frame++) {
      cell.clearRect(0, 0, 336, 208)
      const t = (frame + 24) * dt
      pose(t, dt, speed, t * speed, turn)
      if (frame < 0) continue
      cell.save()
      cell.globalCompositeOperation = 'destination-in'
      cell.fillStyle = fade
      cell.fillRect(0, 0, 336, 208)
      cell.restore()
      bike.drawImage(cell.canvas, frame * 336, row * 208)
    }
    row++
  }
  return [knight, bike].map((ctx) => ctx.canvas.toDataURL().split(',')[1])
}

async function main() {
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args: ['--disable-background-networking'],
  })
  try {
    const page = await browser.newPage()
    await page.context().setOffline(true)
    await page.addScriptTag({
      content:
        'const { actions, directions, projection } = ' +
        JSON.stringify({ actions, directions, projection }),
    })
    for (const file of ['knight.js', 'velocity.js'])
      await page.addScriptTag({ path: path.join(source, file) })
    const images = {}
    for (const key of ['mirror-forest', 'velocity-bike', 'velocity-bay'])
      images[key] =
        'data:image/png;base64,' + fs.readFileSync(path.join(source, key + '.png'), 'base64')
    const [knight, bike] = await page.evaluate(bake, { images })
    fs.mkdirSync(destination, { recursive: true })
    for (const [key, bytes] of Object.entries({ knight, bike })) {
      const image = decodeRGBA(Buffer.from(bytes, 'base64'), key)
      fs.writeFileSync(path.join(destination, key + '.png'), encodeRGBA(image))
    }
  } finally {
    await browser.close()
  }
}
main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
