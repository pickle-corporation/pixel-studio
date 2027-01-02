import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { hash, check, local } from './io.mjs'
import { makeEffect } from './effects.mjs'
import { build, homeLogo, verify } from './build.mjs'

export const root = fileURLToPath(new URL('../', import.meta.url))
const read = (dir, key) => fs.readFileSync(local(dir, key))
const load = (dir, key) => JSON.parse(read(dir, key))
export const projects = ['forest', 'marlow', 'compass', 'harbor', 'chest', 'effects', 'outpost', 'crossing']

export const skills = ['enhance', 'observe', 'pixel-character', 'pixel-effects', 'pixel-environment', 'pixel-gallery', 'pixel-object', 'pixel-scene']

// Release from tracked sources only. A copy installed by Codex carries
// its own inventory, so the end user never needs Git to open the demos.
export function packageFiles(dir = root) {
  const list = execFileSync(
    'git',
    [
      'ls-files',
      '-z',
      '--',
      'adapters',
      'core',
      'docs',
      'examples',
      'exporters',
      'library/README.md',
      'library/inventory.json',
      'library/assets',
      'skills',
      'viewer',
      'studio.mjs',
      'package.json',
      'plugin.json',
      'README.md',
    ],
    { cwd: dir, encoding: 'utf8' },
  )
    .split('\0')
    .filter(Boolean)
    .filter((f) => !/^adapters\/pixelfx\/(NOTICE\.md|REVISION|bundle\.mjs|reference\.mjs)$/.test(f))
  return list
    .filter((f) => !f.endsWith('.mp4') && !f.includes('/reviews/') && !f.includes('/exports/'))
    .sort()
}
export function identify(dir = root) {
  const manifest = load(dir, 'plugin.json')
  const pkg = load(dir, 'package.json')
  check(
    manifest.name === 'pixel-studio' &&
      pkg.name === manifest.name &&
      manifest.version === pkg.version,
    'Plugin versions do not match',
  )
  check(/^\d+\.\d+\.\d+$/.test(pkg.version), 'Invalid release version')
  const ui = manifest.extensions['com.openai'].interface
  check(ui.shortDescription.length <= 30 && ui.shortDescription.trim(), 'Invalid plugin subtitle')
  for (const name of skills) {
    const source = read(dir, 'skills/' + name + '/SKILL.md').toString()
    const header = /^---\r?\nname: ([a-z-]+)\r?\ndescription: .+\r?\n---/.exec(source)
    check(header?.[1] === name, 'Invalid Pixel Studio skill · ' + name)
  }
  return pkg.version
}
export function inspect(dir = root) {
  const version = identify(dir)
  const [major, minor] = process.versions.node.split('.').map(Number)
  check(major > 22 || (major === 22 && minor >= 15), 'Node.js 22.15 or later required')
  const hasList = fs.existsSync(local(dir, 'integrity.json'))
  const inventory = hasList ? load(dir, 'integrity.json') : null
  if (inventory) check(inventory.version === version, 'Incompatible inventory')
  const files = inventory ? Object.keys(inventory.files) : packageFiles(dir)
  for (const name of files) {
    const file = local(dir, name)
    check(fs.statSync(file).isFile(), 'Missing file · ' + name)
    if (inventory) check(hash(read(dir, name)) === inventory.files[name], 'File changed · ' + name)
  }
  for (const id of projects)
    check(files.includes('examples/' + id + '/studio.json'), 'Missing example · ' + id)
  return { version, files, installed: hasList }
}
export function marketplace() {
  const info = inspect()
  check(info.installed, 'The repository already includes a local marketplace')
  const file = local(root, '.agents/plugins/marketplace.json')
  const entry = {
    name: 'pixel-studio',
    source: { source: 'local', path: './' },
    policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' },
    category: 'Productivity',
  }
  const descriptor = {
    name: 'pixel-studio',
    interface: { displayName: 'Pixel Studio' },
    plugins: [entry],
  }
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(descriptor, null, 2) + '\n', { flag: 'wx' })
  return root
}
// Use the same poses as the viewers. Only pass numeric frame coordinates to the page.
function previews(folder) {
  const sprite = (file, id) => {
    const { size, clips } = load(folder, file)
    return { size, frames: clips.find((c) => c.id === id).frames.map((f) => [f.x, f.y]) }
  }
  const fire = makeEffect({
    id: 'ring',
    kind: 'effects',
    size: [224, 128],
    effect: { engine: 'pixelfx', preset: 'fire/fire-ring' },
  })
  const [atlas] = fire.variants
  fs.writeFileSync(local(folder, 'viewer/previews/ring.png'), Buffer.from(atlas.png, 'base64'), {
    flag: 'wx',
  })
  return {
    marlow: sprite('examples/marlow/reviews/characters/marlow/full/sheet.json', 'idle_se'),
    chest: sprite('examples/chest/reviews/volumes/chest/painted.json', 'open_045'),
    ring: { size: fire.size, frames: atlas.clips[0].frames.map((f) => [f.x, f.y]) },
  }
}
export function demo(dest) {
  const { version, files: pluginFiles } = inspect()
  // Keep the study library with the agent instead of copying it into each gallery.
  const files = pluginFiles.filter((file) => !file.startsWith('library/'))
  const folder = path.resolve(dest)
  check(!fs.existsSync(folder), 'Directory already exists · ' + folder)
  fs.mkdirSync(folder)
  try {
    // Each example has independent sources. Keep sibling modules so that
    // regeneration scripts still resolve after leaving the plugin cache.
    for (const name of files) {
      const target = local(folder, name)
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.copyFileSync(local(root, name), target, fs.constants.COPYFILE_EXCL)
    }
    const inventory = Object.fromEntries(files.map((name) => [name, hash(read(folder, name))]))
    fs.writeFileSync(
      local(folder, 'integrity.json'),
      JSON.stringify({ version, files: inventory }),
      { flag: 'wx' },
    )
    // Preview frames come from the builds, so the home page does not exist yet.
    const dirs = projects.map((id) => path.join(folder, 'examples', id))
    for (const dir of dirs) build(dir, { gallery: true })
    const page = read(folder, 'viewer/showcase.html')
      .toString()
      .replace('@@LOGO@@', homeLogo())
      .replace('@@PREVIEWS@@', JSON.stringify(previews(folder)))
    fs.writeFileSync(local(folder, 'index.html'), page, { flag: 'wx' })
    for (const dir of dirs) verify(dir)
    return path.join(folder, 'index.html')
  } catch (error) {
    // A concurrent edit must never be deleted on a failed build.
    throw new Error('Incomplete gallery in ' + folder + ' · ' + error.message)
  }
}
