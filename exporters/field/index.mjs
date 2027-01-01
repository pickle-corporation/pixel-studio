import { controller } from '../motion.mjs'
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fieldFiles } from './atlas.mjs'
import { scenes } from '../../core/scenes.mjs'
import { mistTexture } from '../../core/atmosphere.mjs'
import { playback } from '../../core/playback.mjs'
import { brushes } from '../../core/brushes.mjs'
import { sceneActor } from '../../core/cast.mjs'
import { check, json, hash } from '../../core/io.mjs'
import { material } from '../scenes/materials.mjs'

const template = (name) => readFileSync(new URL(name, import.meta.url))
const unityRoot = 'Unity/Assets/PixelStudio'
const res = unityRoot + '/Resources/Crossing'

export function templates(save, plan = { rules: [] }, scripts) {
  function asset(dir, file) {
    const script = file === 'Crossing.cs' || file === 'Field.gd'
    const bytes = script && scripts ? scripts(file) : template(dir + '/' + file)
    return controller(file, bytes, plan)
  }
  save(res, 'Tree.shader', template('unity/Tree.shader'))
  for (const file of ['project.godot', 'Field.tscn', 'Field.gd']) save('Godot', file, asset('godot', file))
  for (const file of ['Crossing.cs', 'Crossing.cs.meta', 'Crossing.unity', 'Crossing.unity.meta'])
    save(unityRoot, file, asset('unity', file))
  save('Unity/ProjectSettings', 'ProjectVersion.txt', 'm_EditorVersion: 6000.7.1f1\n')
  save('Unity/ProjectSettings', 'EditorBuildSettings.asset', template('unity/EditorBuildSettings.asset'))
  save(
    'Unity/Packages',
    'manifest.json',
    json({
      dependencies: {
        'com.unity.modules.imageconversion': '1.0.0',
        'com.unity.modules.jsonserialize': '1.0.0',
      },
    }),
  )
}

function compile(asset, selection, save) {
  const names = new Set()
  function texture(name, bytes) {
    save('Godot', name + '.png', bytes)
    save(res, name + '.bytes', bytes)
    names.add(name)
  }
  for (const [name, bytes] of Object.entries(brushes())) texture(name, bytes)
  if (selection.some((s) => s.atmosphere)) texture('mist', mistTexture())
  for (const subject of new Set(selection.map((s) => s.subject))) {
    if (subject === 'cast') continue
    if (subject === 'rowan') texture('rowan', Buffer.from(asset.variants[0].png, 'base64'))
    else texture(subject, template('../scenes/' + subject + '.png'))
  }
  const entries = selection.map((scene) => {
    const data = playback(scene)
    data.custom = scene.renderer === 'composition'
    if (scene.design) {
      data.form = scene.design.form
      data.sprite = 'actor-' + hash(JSON.stringify(scene.design)).slice(0, 20)
      if (!names.has(data.sprite)) texture(data.sprite, Buffer.from(sceneActor(scene.design).png, 'base64'))
    }
    for (const layer of data.layers) {
      const key = layer.key
      layer.file = data.custom ? 'custom-' + scene.id + '-' + key : key
      if (names.has(layer.file)) continue
      const encoded = key.startsWith('tree-')
        ? scene.field.trees[Number(key.slice(5))].png
        : scene.artwork[key]
      const png = Buffer.from(encoded, 'base64')
      texture(layer.file, material(scene, layer, png))
    }
    return data
  })
  const clips = selection.some((s) => s.subject === 'rowan')
    ? asset.variants[0].clips.map(({ id, stride, frames }) => ({
        id,
        stride,
        period: (frames.length * frames[0].ms) / 1000,
        frames: frames.map(({ x, y, contacts, points }) => ({
          x,
          y,
          feet: contacts.map((name) => ({ x: points[name][0], y: points[name][1] })),
        })),
      }))
    : []
  const manifest = json({ version: 1, scenes: entries, clips })
  save('Godot', 'scenes.json', manifest)
  save(res, 'scenes.json', manifest)
}

export function exportField(asset, dest, id = asset.id) {
  const selection = scenes(asset).filter((scene) => id === asset.id || scene.id === id)
  check(selection.length, 'Unknown playable scene ' + id)
  mkdirSync(dest)
  function save(folder, name, bytes) {
    const dir = join(dest, folder)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, name), bytes, { flag: 'wx' })
  }
  try {
    if (selection.some((s) => s.subject === 'rowan'))
      for (const { file, bytes } of fieldFiles(asset)) save('Rowan', file.split('/').at(-1), bytes)
    templates(save)
    compile(asset, selection, save)
    return dest
  } catch (error) {
    rmSync(dest, { recursive: true, force: true })
    throw error
  }
}
