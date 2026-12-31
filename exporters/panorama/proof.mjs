import { gzipSync } from 'node:zlib'
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { local, json, hash, check } from '../../core/io.mjs'
import { decodeRGBA } from '../../core/png.mjs'
import { nativeData, shots } from './index.mjs'
import { godotShader, unityShader } from './shader.mjs'

function fingerprint(asset) {
  const { travel, maps } = nativeData(asset)
  const scripts = [
    'Forest.gd',
    'PixelForest.cs',
    '../../viewer/panorama.frag',
    '../../viewer/panorama.js',
  ].map((name) => hash(readFileSync(new URL(name, import.meta.url))))
  // Node versions may compress the generated noise texture differently.
  const textures = maps.map((bytes, i) => {
    if (travel.textures[i] !== 'field') return hash(bytes)
    const { width, height, pixels } = decodeRGBA(bytes, 'field')
    return [width, height, hash(pixels)]
  })
  return hash(json([travel, textures, godotShader(), unityShader(), scripts]))
}
// Store real GPU readbacks losslessly. Unsigned subtraction wraps modulo
// 256. The viewer adds the residual to the reference to recover each byte.
export function residual(base, pixels) {
  check(pixels.length === base.length && base.length > 0, 'Invalid capture size')
  const delta = Buffer.alloc(pixels.length)
  let max = 0,
    total = 0
  for (let i = 0; i < pixels.length; i++) {
    if (i % 4 === 3) check(base[i] === 255 && pixels[i] === 255, 'Invalid capture alpha')
    const d = pixels[i] - base[i]
    total += Math.abs(d)
    max = Math.max(max, Math.abs(d))
    delta[i] = d
  }
  return {
    max,
    mean: (total * 4) / (pixels.length * 3),
    pixels: hash(pixels),
    data: gzipSync(delta, { level: 6 }),
  }
}
export function record(asset, folder, dest) {
  const { id } = asset
  const report = { id, digest: fingerprint(asset), shots: [] }
  const images = new Map()
  for (const shot of shots) {
    const read = (engine) => {
      const file = engine + '-' + shot.id + '.png'
      const bytes = readFileSync(local(folder, file))
      const { width, height, pixels } = decodeRGBA(bytes, file)
      check(
        width === asset.size[0] && height === asset.size[1],
        'Invalid capture dimensions',
      )
      return { bytes, pixels }
    }
    const { bytes, pixels } = read('studio')
    images.set(shot.id + '.png', bytes)
    const result = { ...shot, reference: hash(bytes) }
    for (const engine of ['godot', 'unity']) {
      const { data, ...metrics } = residual(pixels, read(engine).pixels)
      images.set(shot.id + '-' + engine + '.gz', data)
      result[engine] = { ...metrics, hash: hash(data) }
    }
    report.shots.push(result)
  }
  check(new Set(report.shots.map((s) => s.reference)).size === shots.length, 'Identical captures')
  mkdirSync(dest)
  for (const [name, data] of images) writeFileSync(local(dest, name), data, { flag: 'wx' })
  writeFileSync(local(dest, 'report.json'), json(report), { flag: 'wx' })
  return report
}
export function proof(root, asset) {
  const path = 'sources/proofs/' + asset.id + '/'
  if (!existsSync(local(root, path + 'report.json'))) return
  const report = JSON.parse(readFileSync(local(root, path + 'report.json')))
  if (report.digest !== fingerprint(asset)) return
  const image = (name, digest) => {
    const bytes = readFileSync(local(root, path + name))
    check(hash(bytes) === digest, 'Capture changed · ' + name)
    return bytes.toString('base64')
  }
  check(report.shots.length === shots.length, 'Missing captures')
  for (const [index, s] of report.shots.entries()) {
    check(s.id === shots[index].id, 'Unknown capture')
    const p = asset.panorama,
      [width, height] = asset.size
    const frames = asset.variants[0].clips[0].frames
    const pos = frames[Math.floor(s.ms / frames[0].ms) % frames.length].position
    const axis = Math.sin((s.ms * 2 * Math.PI) / (frames[0].ms * frames.length)) * 0.88 * p.camera
    const depth = Math.min(1, Math.max(0.055, (pos.y - p.horizon) / (height * 0.5 + 4)))
    s.focus = [
      pos.x - (p.dimensions[0] - width) / 2 - Math.round(axis * depth),
      pos.y - (p.dimensions[1] - height) / 2 - Math.round(-axis * 0.059 * depth) - 40 * pos.scale,
    ]
    s.png = image(s.id + '.png', s.reference)
    for (const engine of ['godot', 'unity'])
      s[engine].bytes = image(s.id + '-' + engine + '.gz', s[engine].hash)
  }
  return report
}
