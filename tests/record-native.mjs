import { record } from '../exporters/panorama/proof.mjs'
import { loadProject } from '../core/project.mjs'
const [root, id, folder, dest] = process.argv.slice(2)
const asset = loadProject(root).project.assets.find((a) => a.id === id)
const report = record(asset, folder, dest)
for (const s of report.shots) console.log(s.title, s.godot.max, s.unity.max)
