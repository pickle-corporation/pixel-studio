import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { demo, root } from '../core/distribution.mjs'
import { local } from '../core/io.mjs'

const destination = path.resolve(process.argv[2] || path.join(root, 'dist/pages'))
fs.mkdirSync(path.dirname(destination), { recursive: true })
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pixel-studio-pages-'))
try {
  const gallery = path.join(temp, 'Gallery')
  const home = fs.readFileSync(demo(gallery), 'utf8')
  // Reviews are self-contained. Publish only the linked pages, artwork and runtime.
  const files = new Set([
    'index.html',
    'viewer/pixel-studio.png',
    'viewer/fonts/Jersey10-Regular.ttf',
    'viewer/fonts/OFL.txt',
    'adapters/pixelfx/LICENSE',
    'adapters/ply2d/LICENSE',
    'adapters/spritekiln/LICENSE',
  ])
  for (const [, url] of home.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const file = url.split('#')[0]
    if (files.has(file)) continue
    if (!/^(viewer|examples)\/.+\.(html|js|css|png)$/.test(file))
      throw new Error('Unexpected gallery link · ' + url)
    files.add(file)
  }
  const scenes = 'examples/crossing/reviews/scenes'
  for (const file of fs.readdirSync(local(gallery, scenes)))
    if (file.endsWith('.html')) files.add(scenes + '/' + file)
  fs.mkdirSync(destination)
  for (const file of files) {
    const target = local(destination, file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.copyFileSync(local(gallery, file), target, fs.constants.COPYFILE_EXCL)
  }
  console.log(destination + ' · ' + files.size + ' static files')
} finally {
  fs.rmSync(temp, { recursive: true, force: true })
}
