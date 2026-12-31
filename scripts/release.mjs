import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { root, identify, inspect, packageFiles } from '../core/distribution.mjs'
import { check, hash, json, local } from '../core/io.mjs'
const version = identify()
const dest = path.resolve(process.argv[2] || path.join(root, 'dist', version))
const folder = path.join(dest, 'marketplace', 'pixel-studio')
const name = 'pixel-studio-' + version + '.zip'
const archive = path.join(dest, name)
const market = JSON.parse(fs.readFileSync(path.join(root, '.agents/plugins/marketplace.json')))
check(
  market.plugins.length === 1 && market.plugins[0].name === 'pixel-studio',
  'Unexpected marketplace',
)
market.plugins[0].source.path = './pixel-studio'
check(!fs.existsSync(dest), 'Destination already exists · ' + dest)
fs.mkdirSync(folder, { recursive: true })
function write(name, bytes) {
  const file = local(folder, name)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, bytes, { flag: 'wx' })
  fs.chmodSync(file, name === 'studio.mjs' ? 0o755 : 0o644)
  fs.utimesSync(file, 946684800, 946684800)
}
const files = {}
for (const key of packageFiles()) {
  check(!/[\r\n]/.test(key) && !key.startsWith('-'), 'Invalid file name')
  let bytes = fs.readFileSync(local(root, key))
  if (key === 'package.json') {
    const pkg = JSON.parse(bytes)
    delete pkg.scripts.test
    delete pkg.scripts.release
    pkg.scripts.doctor = 'node studio.mjs doctor'
    bytes = Buffer.from(json(pkg))
  }
  write(key, bytes)
  files[key] = hash(bytes)
}
write('integrity.json', json({ version, files }))
inspect(folder)
const registry = path.join(dest, 'marketplace', '.agents/plugins')
fs.mkdirSync(registry, { recursive: true })
fs.writeFileSync(path.join(registry, 'marketplace.json'), json(market))
const list = [...Object.keys(files), 'integrity.json'].sort()
execFileSync('zip', ['-X', '-q', archive, '-@'], {
  cwd: folder,
  input: list.join('\n') + '\n',
  env: { ...process.env, TZ: 'UTC', ZIPOPT: '' },
})
execFileSync('unzip', ['-tqq', archive])
check(
  execFileSync('unzip', ['-Z1', archive], { encoding: 'utf8' })
    .trim()
    .split('\n')
    .sort()
    .join('\n') === list.join('\n'),
  'Unexpected ZIP contents',
)
const digest = hash(fs.readFileSync(archive))
fs.writeFileSync(archive + '.sha256', digest + '  ' + name + '\n')
console.log(archive + ' · ' + list.length + ' files · ' + digest)
