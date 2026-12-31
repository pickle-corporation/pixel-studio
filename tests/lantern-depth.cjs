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
    await p.clock.install({ time: new Date(2026, 1, 1) })
    await p.clock.pauseAt(new Date(2026, 1, 1, 0, 0, 1))
    await p.goto(url('examples/harbor/reviews/index.html'))
    await p.waitForSelector('#litView', { timeout: 5000 })
    const { png, stats } = await p.evaluate(() => {
      const asset = project.assets[0]
      const actor = project.assets.find((a) => a.id === asset.map.tileset).terrain.actor
      closePanel()
      const g = scratch()
      ;[g.canvas.width, g.canvas.height] = asset.size
      const api = showSurfaces(asset, actor, g, () => {})
      api.start()
      for (const id of ['sunHour', 'rainLevel']) {
        $(id).value = 0
        $(id).dispatchEvent(new Event('input'))
      }
      const foot = { px: 380, py: 286 }
      const sheet = scratch()
      sheet.canvas.width = 8 * 64
      sheet.canvas.height = 8 * 3 * 64
      const stats = []
      for (const action of ['run', 'idle'])
        for (const direction of ['ne', 'se', 'sw', 'nw']) {
          const clip = actor.clips[action + '_' + direction]
          const row = stats.length
          const samples = []
          stats.push(samples)
          for (const [i, f] of clip.entries()) {
            const x = Math.round(foot.px - f.pivot[0]),
              y = Math.round(foot.py - f.pivot[1])
            const left = Math.round(f.hand[0]) - 4,
              top = Math.round(f.hand[1]) + 1
            function sample(mode, pose) {
              api.draw(foot, 'volume', 0, pose, () => false)
              sheet.drawImage(g.canvas, x, y, 64, 64, i * 64, (row * 3 + mode) * 64, 64, 64)
              return new Uint32Array(g.getImageData(x, y, 64, 64).data.buffer)
            }
            // No foreground objects on this patch. Omitting the mask reproduces
            // the original always-on-top lantern, with the exact same lighting.
            const before = sample(0, { ...f, lampMask: undefined })
            const after = sample(1, f)
            $('mobileLight').click()
            const off = sample(2, f)
            $('mobileLight').click()
            let hidden = 0,
              light = 0
            for (let j = 0; j < 4096; j++) {
              const u = (j % 64) - left,
                v = (j >> 6) - top
              const inside = u >= 0 && u < 9 && v >= 0 && v < 11
              const occluded = inside && !!(f.lampMask[v] & (1 << u))
              if (occluded) hidden++
              if ((before[j] !== after[j]) !== occluded)
                throw Error('Unexpected change ' + action + ' ' + direction + ' ' + i + ' ' + j)
              if (!inside && after[j] !== off[j] && j >> 6 >= 57) light++
            }
            if (!light) throw Error('Ground light lost')
            samples.push(hidden)
          }
        }
      api.close()
      // A prop spanning only the middle pixel must not hide either edge.
      const probe = scratch(),
        meta = new Uint8Array(99 * 4),
        front = new Uint32Array(8)
      probe.canvas.width = 9
      probe.canvas.height = 11
      meta[49 * 4 + 2] = 35
      front[1] = 8
      drawLantern(probe, 4, 5, null, front, meta)
      const alpha = () => [...probe.getImageData(3, 5, 3, 1).data].filter((_, i) => i % 4 === 3)
      if (String(alpha()) !== '255,0,255') throw Error('Foreground clipping')
      drawLantern(probe, 4, 5, null, null, meta)
      if (String(alpha()) !== '255,255,255') throw Error('Detached lamp')
      return { png: sheet.canvas.toDataURL(), stats }
    })
    assert.deepEqual(errors, [])
    assert.equal(stats.flat().length, 56)
    assert(stats[0].includes(99))
    assert(Math.max(...stats[1]) - Math.min(...stats[1]) > 50)
    assert(Math.min(...stats[4]) > Math.max(...stats[6]))
    if (process.argv[2]) fs.writeFileSync(process.argv[2], Buffer.from(png.split(',')[1], 'base64'))
    console.log('56 poses verified', stats)
  } finally {
    await browser.close()
  }
})()
