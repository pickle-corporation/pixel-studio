import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { check, json } from './io.mjs'
import { encodeRGBA, decodeRGBA, inspectPNG } from './png.mjs'
import { catalogRuntime } from './catalog-runtime.mjs'
import { effectRuntime } from './effect-runtime.mjs'
import { animationDocument } from './animation-aseprite.mjs'

const require = createRequire(import.meta.url)
const adapter = '../adapters/pixelfx/pixelfx.cjs'
const catalogPath = '../adapters/pixelfx/catalog.cjs'
const referencePath = '../adapters/pixelfx/reference.json'
let library
export function catalog() {
  return (library ??= catalogRuntime(require(catalogPath), require(referencePath)))
}
const labels = { studio: 'Pixel Studio', pixelfx: 'Catalog' }
export function makeEffect(a) {
  const { effect } = a
  check(
    a.kind === 'effects' &&
      effect &&
      !a.variants &&
      !a.generation &&
      !a.assembly &&
      !a.rig &&
      !a.terrain &&
      !a.layout,
    'Invalid effect record',
  )
  const { preset, engine = 'studio', settings = {} } = effect
  check(['studio', 'pixelfx', 'both'].includes(engine), 'Unknown effect renderer')
  const full = typeof preset === 'string' && preset.includes('/')
  check(!full || engine === 'pixelfx', 'Choose the catalog renderer for this preset')
  const runtime = effectRuntime(
    engine === 'studio' || full ? undefined : require(adapter).pixelSequence,
    full ? catalog() : null,
  )
  const index = runtime.definitions.findIndex((d) => d.key.toLowerCase() === preset)
  check(index >= 0, 'Unknown effect')
  const d = runtime.definitions[index]
  check(a.size[0] === d.w && a.size[1] === d.h, 'Incorrect base dimensions · ' + preset)
  const defaults = runtime.defaults(index)
  check(
    settings &&
      typeof settings === 'object' &&
      !Array.isArray(settings) &&
      Object.keys(settings).every((k) => Object.hasOwn(defaults, k)) &&
      Object.keys(effect).every((k) => ['preset', 'engine', 'settings'].includes(k)),
    'Unknown effect parameter',
  )
  const options = runtime.checked({ ...defaults, ...settings })
  const engines = engine === 'both' ? ['studio', 'pixelfx'] : [engine]
  let size
  const variants = engines.map((id) => {
    const seq = runtime.generate(id, index, options)
    size = [seq.w, seq.h]
    const atlas = runtime.atlas(seq)
    return { id, title: labels[id], png: encodeRGBA(atlas).toString('base64'), clips: [atlas.clip] }
  })
  return {
    id: a.id,
    title: a.title,
    kind: a.kind,
    size,
    effect: { preset, engine, settings: options },
    variants,
  }
}

export function backdrop(snap, source) {
  check(typeof source === 'string' && /^sources\/.+\.png$/.test(source), 'Invalid effect background')
  const bytes = snap.read(source)
  inspectPNG(bytes, source)
  return bytes.toString('base64')
}

// Bundle only the requested engines. Project values stay in the JSON data block.
export function effectScript(assets) {
  const extra = assets.some((a) => a.effect && a.effect.engine !== 'studio')
  const source = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')
  const code = [animationDocument.toString()]
  if (extra) {
    const sheet = readFileSync(
      new URL('../adapters/pixelfx/thumbnails.png', import.meta.url),
    ).toString('base64')
    code.push(
      source(adapter),
      source(catalogPath),
      "const fxThumbSource='data:image/png;base64," + sheet + "'",
      'const fxCatalog=(' +
        catalogRuntime.toString() +
        ')(PixelCatalog,' +
        source(referencePath) +
        ')',
    )
  }
  code.push(
    'const effects=(' +
      effectRuntime.toString() +
      ')(' +
      (extra ? 'PixelFX.pixelSequence,fxCatalog' : '') +
      ')',
  )
  return code.join('\n') + '\n'
}

export function effectFiles(a) {
  const [w, h] = a.size
  return a.variants.flatMap((v) => {
    const file = 'reviews/effects/' + a.id + '/' + v.id
    const png = Buffer.from(v.png, 'base64')
    const clip = v.clips[0]
    // Only internally generated sheets may exceed the PNG import cap.
    // Nuke at 125% occupies 57 MP including the last row's unused cells.
    const columns = Math.max(...clip.frames.map((f) => f.x / w + 1))
    const rows = Math.ceil(clip.frames.length / columns)
    const { pixels, width } = decodeRGBA(png, a.id, columns * w * rows * h)
    const stops = [0]
    const frames = clip.frames.map((f) => {
      stops.push(stops.at(-1) + f.ms)
      const frame = Buffer.alloc(w * h * 4)
      for (let j = 0; j < h; j++) {
        const at = ((f.y + j) * width + f.x) * 4
        pixels.copy(frame, j * w * 4, at, at + 4 * w)
      }
      return frame
    })
    const seq = { w, h, frames, stops, key: clip.id, loop: clip.loop, settings: a.effect.settings }
    const writer = animationDocument(seq)
    let step = writer.next()
    while (!step.done) step = writer.next(deflateSync(step.value))
    const meta = { file: v.id + '.png', size: a.size, ...a.effect, engine: v.id, clip }
    return [
      { file: file + '.png', bytes: png },
      { file: file + '.json', bytes: Buffer.from(json(meta)) },
      { file: file + '.aseprite', bytes: step.value },
    ]
  })
}
