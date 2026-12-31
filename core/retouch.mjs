import { mkdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { decodeRGBA, encodeRGBA } from './png.mjs'
import { check, local, hash, replace, json } from './io.mjs'

export function changes(original, edited) {
  const a = decodeRGBA(original, 'Base'),
    b = decodeRGBA(edited, 'Aseprite')
  check(a.width === b.width && a.height === b.height, 'Dimensions changed')
  const edits = []
  for (let i = 0; i < a.pixels.length; i += 4) {
    const before = a.pixels.readUInt32BE(i),
      after = b.pixels.readUInt32BE(i)
    if (before !== after && (before | after) & 255) edits.push([i / 4, before, after])
  }
  return { width: a.width, height: a.height, edits }
}
export function merge(current, patch) {
  const image = decodeRGBA(current, 'Marche')
  check(
    image.width === patch.width && image.height === patch.height && Array.isArray(patch.edits),
    'Incompatible edit',
  )
  let prev = -1
  for (const [index, before, after] of patch.edits) {
    check(
      Number.isInteger(index) &&
        index > prev &&
        index < image.width * image.height &&
        [before, after].every((c) => Number.isInteger(c) && c >= 0 && c <= 0xffffffff),
      'Invalid edited pixel',
    )
    const current = image.pixels.readUInt32BE(4 * index)
    check(
      current === before || current === after,
      'Edit conflict at pixel ' +
        (index % image.width) +
        ', ' +
        Math.floor(index / image.width),
    )
    image.pixels.writeUInt32BE(after, 4 * index)
    prev = index
  }
  return encodeRGBA(image)
}
function selection(root, id) {
  check(/^[a-z][a-z0-9-]*$/.test(id), 'Invalid ID')
  const p = JSON.parse(readFileSync(local(root, 'scenes/' + id + '.json'))).panorama
  check(/^[a-z]$/.test(p.selected), 'No walk selected')
  return p.selected
}
export function edit(root, id, dest) {
  const actor = selection(root, id)
  const src = 'reviews/scenes/' + id + '/rowan'
  const base = readFileSync(local(root, 'sources/walker/' + actor + '-walk.png'))
  const doc = readFileSync(local(root, src + '.aseprite'))
  const frames = JSON.parse(readFileSync(local(root, src + '.json'))).travel
  mkdirSync(dest)
  for (const [name, bytes] of [
    ['base.png', base],
    ['Rowan.aseprite', doc],
    ['source.json', json({ actor, id, base: hash(base), count: frames.length })],
  ])
    writeFileSync(join(dest, name), bytes, { flag: 'wx' })
  return join(dest, 'Rowan.aseprite')
}
export function retouch(root, id, folder) {
  const actor = selection(root, id)
  const ref = JSON.parse(readFileSync(local(folder, 'source.json')))
  const base = readFileSync(local(folder, 'base.png'))
  check(
    ref.id === id && ref.actor === actor && ref.base === hash(base),
    'Base changed or different walk selected',
  )
  const temp = mkdtempSync(join(tmpdir(), 'studio-'))
  try {
    const output = join(temp, 'sheet.png')
    const result = spawnSync(
      process.env.ASEPRITE || 'aseprite',
      [
        '-b',
        '--script-param',
        'input=' + local(folder, 'Rowan.aseprite'),
        '--script-param',
        'output=' + output,
        '--script-param',
        'count=' + ref.count,
        '--script',
        fileURLToPath(new URL('../exporters/panorama/flatten.lua', import.meta.url)),
      ],
      { encoding: 'utf8' },
    )
    check(
      result.status === 0 && result.stdout.includes('PIXEL_OK'),
      result.error?.message || result.stderr || result.stdout || 'Aseprite failed',
    )
    const patch = changes(base, readFileSync(output))
    const file = local(root, 'overrides/' + id + '-' + actor + '.json')
    merge(readFileSync(local(root, 'sources/walker/' + actor + '-walk.png')), patch)
    mkdirSync(local(root, 'overrides'), { recursive: true })
    replace(file, JSON.stringify(patch) + '\n')
    return file + ' · ' + patch.edits.length + ' pixels'
  } finally {
    rmSync(temp, { force: true, recursive: true })
  }
}
