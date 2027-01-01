import * as fs from 'node:fs'
import path from 'node:path'
import { check, hash, json, local, replace } from './io.mjs'
import { effectScript, effectFiles } from './effects.mjs'
import { volumeScript, volumeFiles } from './volumes.mjs'
import { fieldFiles } from '../exporters/field/atlas.mjs'
import { proof } from '../exporters/panorama/proof.mjs'
import { panoramaFiles } from './panorama.mjs'
import { mapFiles } from './maps.mjs'
import { assemblyFiles } from './assemblies.mjs'
import { castFiles, sceneActor } from './cast.mjs'
import { characterFiles } from './characters.mjs'
import { loadProject } from './project.mjs'
import { scenes } from './scenes.mjs'
import { material } from '../exporters/scenes/materials.mjs'
import { mistTexture } from './atmosphere.mjs'
import { playback } from './playback.mjs'
import { decodeRGBA, encodeRGBA } from './png.mjs'

const template = (name) => fs.readFileSync(new URL('../viewer/' + name, import.meta.url), 'utf8')

// Sample the scene once per build process. Only these small, decorative planes
// go into the page, never the full-resolution textures used by the renderer.
let scenery
function forest() {
  if (scenery) return scenery
  const width = 512,
    height = 256
  const layers = ['Horizon', 'Oaks', 'Undergrowth'].map((name) => {
    const file = new URL('../examples/forest/sources/planes/' + name + '.png', import.meta.url)
    const source = decodeRGBA(fs.readFileSync(file), name)
    const pixels = Buffer.alloc(width * height * 4)
    for (let y = 0; y < height; y++) {
      const row = Math.floor(((y + 0.5) * source.height) / height) * source.width
      for (let x = 0; x < width; x++) {
        const pos = (row + Math.floor(((x + 0.5) * source.width) / width)) * 4
        const dst = (y * width + x) * 4
        if (!source.pixels[pos + 3]) continue
        for (let c = 0; c < 3; c++) pixels[dst + c] = source.pixels[pos + c] & 0xf0
        pixels[dst + 3] = source.pixels[pos + 3]
      }
    }
    const png = encodeRGBA({ width, height, pixels }).toString('base64')
    return '<img alt="" src="data:image/png;base64,' + png + '">'
  })
  scenery = '<div class="landscape" aria-hidden="true">' + layers.join('') + '</div>'
  return scenery
}

export function homeLogo(href = 'index.html') {
  return `<a class="studio-logo" href="${href}" aria-label="Pixel Studio home"><i class="spirit"></i></a>`
}

// Gallery pages move together. A standalone project opens its own review index.
export function homeLink(folder, prefix) {
  if (!fs.existsSync(path.join(folder, 'viewer/showcase.html'))) return 'index.html'
  for (const index of ['index.html', 'dist/Gallery/index.html']) {
    if (fs.existsSync(path.join(folder, index))) return prefix + index
  }
  return 'index.html'
}

export function page(name, data, home) {
  // Do not interpolate a project string into executable JS or an HTML attribute.
  const safe = JSON.stringify(data).replaceAll('<', '\\u003c')
  const panels = []
  if (name === 'review') {
    if (data.assets.some((a) => a.effect)) panels.push('effects')
    if (data.assets.some((a) => a.effect && a.effect.engine !== 'studio')) panels.push('catalog')
    if (data.assets.some((a) => a.panorama)) panels.push('panorama')
    if (data.assets.some((a) => a.volume)) panels.push('volumes')
    if (data.assets.some((a) => a.rig)) panels.push('character')
    if (data.assets.some((a) => a.assembly)) panels.push('assembly')
    if (data.assets.some((a) => a.map || a.terrain)) panels.push('maps')
    if (data.assets.some((a) => a.surfaces)) panels.push('surfaces')
  }
  const include = (ext) => panels.map((p) => template(p + '.' + ext)).join('\n')
  const runtime = panels.includes('effects') ? effectScript(data.assets) : ''
  const sceneryScripts =
    name === 'field' || data.renderer === 'courtyard'
      ? ['field-distance.js', 'field-plants.js', 'field-light.js']
      : []
  const fieldCode =
    name === 'field' || name === 'study'
      ? (name === 'field' || data.field ? ['motion', 'ground'] : [])
          .map((key) =>
            fs
              .readFileSync(new URL('./' + key + '.mjs', import.meta.url), 'utf8')
              .replaceAll('export function ', 'function '),
          )
          .concat(['field-input.js', ...sceneryScripts].map(template))
          .join('\n') + '\n'
      : ''
  const renderer = data.renderer ?? data.id
  const js =
    (name === 'study' && data.atmosphere ? template('studies/atmosphere.js') + '\n' : '') +
    (name === 'study' && data.subject === 'knight' ? template('studies/knight.js') + '\n' : '') +
    (name === 'study' && ['titan', 'relic', 'sanctum'].includes(renderer)
      ? template('studies/occlusion.js') + '\n'
      : '') +
    (name === 'study' && (['snow', 'composition'].includes(renderer) || data.id === 'forge')
      ? template('flame.js') + '\n'
      : '') +
    (name === 'study'
      ? template('studies/' + renderer + '.js') +
        '\nconst createScene = create' +
        renderer[0].toUpperCase() +
        renderer.slice(1) +
        '\n'
      : '') +
    fieldCode +
    runtime +
    (panels.includes('volumes') ? volumeScript(data.assets) : '') +
    include('js')
      .replace("'@@PANORAMA_SHADER@@'", () => JSON.stringify(template('panorama.frag')))
      .replace("'@@LIGHT_SHADER@@'", () => JSON.stringify(template('surfaces.frag')))
  // Reviews travel as a single HTML file, even outside the gallery.
  const logo = fs.readFileSync(new URL('../viewer/pixel-studio.png', import.meta.url), 'base64')
  const font = fs.readFileSync(
    new URL('../viewer/fonts/Jersey10-Regular.ttf', import.meta.url),
    'base64',
  )
  const theme = template('theme.css')
    .replace('pixel-studio.png', 'data:image/png;base64,' + logo)
    .replace('fonts/Jersey10-Regular.ttf', 'data:font/ttf;base64,' + font)
  return template(name + '.html')
    .replace('@@LOGO@@', () => homeLogo(home))
    .replace('@@FOREST@@', forest)
    .replace('@@PIXEL@@', () => template('pixel.css'))
    .replace('@@PANELS@@', () => include('html'))
    .replace(
      '@@CSS@@',
      () =>
        theme +
        include('css') +
        (fieldCode ? template('field-input.css') : '') +
        (['field', 'studies', 'study'].includes(name) ? template(name + '.css') : ''),
    )
    .replace('@@JS@@', () => js + '\n' + template(name + '.js') + '\n' + template('parallax.js'))
    .replace('@@DATA@@', () => safe)
}

function render(root, gallery = false) {
  const { project, inputs } = loadProject(root)
  const parent = path.dirname(path.resolve(root))
  const home = gallery
    ? '../../../index.html'
    : path.basename(parent) === 'examples'
      ? homeLink(path.dirname(parent), '../../../')
      : 'index.html'
  const comparisons = []
  for (const a of project.assets)
    if (a.panorama?.selected) {
      const captures = proof(root, a)
      if (captures) {
        a.panorama.proof = true
        comparisons.push({
          file: 'reviews/' + a.id + '-engines.html',
          bytes: Buffer.from(page('native', captures, home)),
        })
      }
    }
  const first = project.assets[0]
  let html
  if (first?.studies) {
    const { studies, ...night } = first
    const nestedHome = home === 'index.html' ? '../index.html' : '../' + home
    const cards = []
    function preview(id) {
      const file = new URL('../viewer/studies/' + id + '.preview.png', import.meta.url)
      return fs.existsSync(file) ? fs.readFileSync(file, 'base64') : null
    }
    function addScene(id, body) {
      comparisons.push({ file: 'reviews/scenes/' + id + '.html', bytes: Buffer.from(body) })
    }
    const recipes = scenes(first)
    const cast = new Map()
    for (const study of studies) {
      const { id, title, effects, custom } = study
      const primary = Object.keys(effects)[0]
      cards.push({
        id,
        title,
        effects: primary ? { [primary]: effects[primary] } : {},
        poster: custom ? null : preview(id),
      })
      let actor = !study.subject || study.subject === 'rowan' ? first.variants[0] : undefined
      if (study.design) {
        const key = JSON.stringify(study.design)
        if (!cast.has(key)) cast.set(key, sceneActor(study.design))
        actor = cast.get(key)
      }
      const recipe = recipes.find((scene) => scene.id === id)
      const components = recipe.renderer === 'composition' ? playback(recipe).fx : undefined
      const artwork = { ...study.artwork }
      if (study.atmosphere) artwork.mist = mistTexture().toString('base64')
      if (components && effects.wear) {
        const surface = { ...recipe, effects: { wear: 1 } }
        artwork.weathered = material(
          surface,
          playback(recipe).layers[0],
          Buffer.from(artwork.land, 'base64'),
        ).toString('base64')
      }
      addScene(id, page('study', { ...study, artwork, actor, components }, nestedHome))
    }
    cards.push({ id: 'night', title: first.title, effects: {}, poster: preview('night') })
    addScene('night', page('field', { ...project, assets: [night], back: true }, nestedHome))
    html = page('studies', { cards }, home)
  } else html = page(first?.field ? 'field' : 'review', project, home)
  const report = {
    version: 5,
    title: project.title,
    inputs,
    ...(project.style ? { style: project.style.name } : {}),
    sha256: hash(html),
    resources: project.assets.map((a) => ({
      id: a.id,
      size: a.size,
      ...(a.provenance
        ? {
            art: {
              provider: a.provenance.provider,
              reference: a.provenance.reference,
              checks: a.variants.map((v) => ({ id: v.id, base: v.base, ...v.metrics })),
            },
          }
        : {}),
      ...(a.rig ? { warnings: Object.fromEntries(a.variants.map((v) => [v.id, v.warnings])) } : {}),
      ...(a.assembly
        ? {
            modes: a.variants.map((v) => ({
              id: v.id,
              clips: v.clips.length,
              checks: v.checks.length,
            })),
          }
        : {}),
      ...(a.panorama
        ? {
            panorama: {
              layers: a.variants[0].layers.map((l) => l.name),
              selected: a.panorama.selected,
            },
          }
        : {}),
      ...(a.volume
        ? {
            volume: {
              engine: a.volume.engine,
              poses: a.volume.model.steps.length * 8,
              parts: a.volume.model.parts,
            },
          }
        : {}),
      ...(a.effect ? { effect: a.effect } : {}),
      ...(a.surfaces
        ? { surfaces: { lamps: a.surfaces.lamps.length, windows: a.surfaces.windows.length } }
        : {}),
      ...(a.map ? { navigation: a.map.stats } : {}),
      ...(a.terrain ? { tiles: Object.keys(a.terrain.catalog).length } : {}),
      variants: a.variants.length,
      clips: a.assembly
        ? new Set(a.variants.flatMap((v) => v.clips.map((c) => c.id))).size
        : a.variants[0].clips.length,
      frames: a.variants.reduce(
        (total, v) => total + v.clips.reduce((s, c) => s + c.frames.length, 0),
        0,
      ),
    })),
  }
  const sprites = project.assets
    .filter((a) => a.provenance)
    .map((a) => {
      const v = a.variants.find((v) => v.id === 'palette')
      return { file: 'reviews/sprites/' + a.id + '.png', bytes: Buffer.from(v.png, 'base64') }
    })
  for (const asset of project.assets) if (asset.field) sprites.push(...fieldFiles(asset))
  for (const asset of project.assets) if (asset.panorama) sprites.push(...panoramaFiles(asset))
  for (const asset of project.assets) if (asset.volume) sprites.push(...volumeFiles(asset))
  for (const asset of project.assets) if (asset.effect) sprites.push(...effectFiles(asset))
  for (const asset of project.assets) {
    if (asset.cast) sprites.push(...castFiles(asset))
    else if (asset.rig) sprites.push(...characterFiles(asset))
  }
  for (const asset of project.assets) if (asset.assembly) sprites.push(...assemblyFiles(asset))
  for (const asset of project.assets)
    if (asset.map || asset.terrain) sprites.push(...mapFiles(asset))
  sprites.push(...comparisons)
  if (sprites.length)
    report.sprites = Object.fromEntries(sprites.map((s) => [s.file, hash(s.bytes)]))
  return { html, report, sprites }
}

export function build(root, { gallery = false } = {}) {
  const { html, report, sprites } = render(root, gallery)
  const dest = local(root, 'reviews/index.html')
  const manifest = local(root, 'reviews/build.json')
  const files = sprites.map(({ file, bytes }) => [local(root, file), bytes])
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  for (const [file, bytes] of files) {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    replace(file, bytes)
  }
  replace(dest, html)
  replace(manifest, json(report))
  return report
}

export function verify(root) {
  const { report } = render(root)
  for (const [file, expected] of Object.entries(report.sprites ?? {}))
    check(hash(fs.readFileSync(local(root, file))) === expected, 'Sprite mismatch · ' + file)
  check(
    fs.readFileSync(local(root, 'reviews/build.json'), 'utf8') === json(report),
    'Inputs or viewer changed · rebuild the review',
  )
  check(
    hash(fs.readFileSync(local(root, 'reviews/index.html'))) === report.sha256,
    'Viewer does not match the project',
  )
  return report
}
