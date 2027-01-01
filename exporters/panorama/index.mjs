import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { check, json } from '../../core/io.mjs'
import { loadProject } from '../../core/project.mjs'
import { encodeRGBA } from '../../core/png.mjs'
import { exportField } from '../field/index.mjs'
import { godotShader, unityShader, textures } from './shader.mjs'
export const shots = [
  { id: 'departure', title: 'Departure', ms: 455 },
  { id: 'downpour', title: 'Downpour', ms: 2100, rain: 1, wind: 0.84 },
  { id: 'night', title: 'Lights out', ms: 2100, rain: 1, wind: 0.84, lum: 0 },
  { id: 'mist', title: 'Mist', ms: 5880, rain: 0, fog: 1, reflection: 0 },
  { id: 'arrival', title: 'Arrival', ms: 11970, fog: 0.1, rain: 0 },
].map((s) => ({ rain: 0.38, wind: 0.33, reflection: 1, lum: 1.08, fog: 0.62, detail: 0, ...s }))
function noise() {
  let seed = 44111
  const pixels = Buffer.alloc(256 * 256 * 4)
  for (let i = 0; i < pixels.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    pixels[i] = seed >>> 24
    pixels[i + 3] = 255
  }
  return encodeRGBA({ width: 256, height: 256, pixels })
}
const template = (name) => readFileSync(new URL(name, import.meta.url))
export function nativeData(asset) {
  const p = asset?.panorama
  const actor = p?.studies?.find((a) => a.id === p.selected)
  check(actor, 'Select a walk before exporting the scene')
  const [v] = asset.variants
  const [width, height] = asset.size,
    [w, h] = p.dimensions
  const maps = [...v.layers.map((l) => l.png), p.material, actor.png, p.fill].map((s) =>
    Buffer.from(s, 'base64'),
  )
  maps.push(noise())
  const frames = v.clips[0].frames.map(({ x: u, y: v, position: { x, y, scale } }, i) => {
    const [lx, ly] = actor.lights[i]
    const [[ax, ay, a], [bx, by, b]] = actor.supports[i]
    return { x, y, u, v, scale, lx, ly, ax, ay, a, bx, by, b }
  })
  const travel = {
    width,
    height,
    w,
    h,
    actor: actor.id,
    ms: v.clips[0].frames[0].ms,
    frames,
    textures,
    shots,
    lx: p.light[0],
    ly: p.light[1],
    moon: p.moon,
    skyline: p.horizon,
    camera: p.camera,
  }
  return { travel, maps }
}
export function nativeExport(root, id, dest) {
  const { assets } = loadProject(root).project
  if (assets[0]?.field) return exportField(assets[0], dest, id)
  const asset = assets.find((a) => a.id === id)
  const { travel, maps } = nativeData(asset)
  const base = dest
  mkdirSync(base)
  function save(folder, name, data) {
    mkdirSync(join(base, folder), { recursive: true })
    writeFileSync(join(base, folder, name), data, { flag: 'wx' })
  }
  const unity = 'Unity/Assets/PixelStudio',
    res = unity + '/Resources/PixelForest'
  for (const name of ['PixelForest.cs', 'PixelForest.cs.meta', 'Forest.unity'])
    save(unity, name, template(name))
  save('Unity/ProjectSettings', 'ProjectVersion.txt', 'm_EditorVersion: 6000.7.1f1\n')
  save(
    'Unity/Packages',
    'manifest.json',
    json({
      dependencies: {
        'com.unity.modules.imageconversion': '1.0.0',
        'com.unity.modules.imgui': '1.0.0',
        'com.unity.modules.jsonserialize': '1.0.0',
      },
    }),
  )
  save(res, 'Surface.shader', unityShader())
  save(res, 'travel.json', json(travel))
  save('Godot', 'travel.json', json(travel))
  save('Godot', 'Forest.gd', template('Forest.gd'))
  save('Godot', 'Surface.gdshader', godotShader())
  save(
    'Godot',
    'project.godot',
    `config_version=5
[application]
config/name="Pixel Studio"
run/main_scene="res://Forest.tscn"
[display]
window/size/viewport_width=${travel.width}
window/size/viewport_height=${travel.height}
window/stretch/mode="viewport"
[rendering]
renderer/rendering_method="gl_compatibility"
`,
  )
  save(
    'Godot',
    'Forest.tscn',
    `[gd_scene load_steps=2 format=3]

[ext_resource path="res://Forest.gd" type="Script" id="1"]

[node name="Forest" type="ColorRect"]
anchor_right = 1.0
anchor_bottom = 1.0
script = ExtResource("1")
`,
  )
  textures.forEach((name, i) => {
    save(res, name + '.bytes', maps[i])
    save('Godot/images', name + '.bin', maps[i])
  })
  return base
}
