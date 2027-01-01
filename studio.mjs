#!/usr/bin/env node
import { catalog } from './core/effects.mjs'
import { gameplay } from './core/gameplay.mjs'
import { enemyJobs } from './core/art-requests.mjs'
import { playPlan } from './exporters/play/plan.mjs'
import { play, playPassage } from './exporters/play/index.mjs'
import { passagePlan } from './core/passage/plan.mjs'
import { passage, verifyPassage } from './core/passage/index.mjs'
import { characterStudies } from './core/character-studies.mjs'
import {generate} from './exporters/generate.mjs'
import {sideView} from './exporters/platform/plan.mjs'
import {sideCast} from './exporters/platform/index.mjs'
import { createCast } from './core/cast.mjs'
import { demo, inspect, marketplace, projects } from './core/distribution.mjs'
import { selectStudies } from './core/studies.mjs'
import { createCompositions, createField } from './core/field.mjs'
import { edit, retouch } from './core/retouch.mjs'
import { nativeExport } from './exporters/panorama/index.mjs'
import { setStyle, brief, collect, anchor } from './core/direction.mjs'
import { setMode, character, init, add, addVariant, loadProject } from './core/project.mjs'
import { build, verify } from './core/build.mjs'
import { bakeVolume } from './core/volumes.mjs'
import { buildLibrary } from './core/library.mjs'

const [command, root, ...args] = process.argv.slice(2)
const count = (n) => n + (n === 1 ? ' asset' : ' assets')
const usage = [
  'node studio.mjs effect-catalog',
  'node studio.mjs play-plan PROMPT [--enemy [GAMEPLAY_JSON]]',
  'node studio.mjs play NEW_DIR PROMPT [WORLD.json]',
  'node studio.mjs passage-plan PROMPT',
  'node studio.mjs passage NEW_DIR PROMPT [DIRECTION.json] [--preview]',
  'node studio.mjs verify-passage DIR',
  'node studio.mjs compose NEW_DIR RECIPE.json',
  'node studio.mjs studies NEW_DIR [SCENE ...]',
  'node studio.mjs field NEW_DIR [LANDSCAPE.png] [--trees]',
  'node studio.mjs init DIR [TITLE]',
  'node studio.mjs add DIR ID IMAGE.png [TITLE]',
  'node studio.mjs variant DIR ID VERSION IMAGE.png [TITLE]',
  'node studio.mjs check|build|verify DIR',
  'node studio.mjs style DIR PROFILE.json',
  'node studio.mjs brief DIR ID TITLE SUBJECT [GUIDE]',
  'node studio.mjs collect DIR ID IMAGE.png',
  'node studio.mjs anchor DIR ID',
  'node studio.mjs mode DIR ID layers|volume|both',
  'node studio.mjs character DIR ID',
  'node studio.mjs study-cast PROMPT',
  'node studio.mjs cast NEW_DIR ID PROMPT [DESIGN.json]',
  'node studio.mjs volume DIR ID',
  'node studio.mjs edit DIR ID DESTINATION',
  'node studio.mjs retouch DIR ID WORKSHOP',
  'node studio.mjs native DIR ID DESTINATION',
  'node studio.mjs library [LIBRARY_DIR]',
  'node studio.mjs doctor',
  'node studio.mjs marketplace',
  'node studio.mjs demo NEW_DIR',
].join('\n')

try {
  if (command === 'effect-catalog' && !root) {
    console.log(JSON.stringify(catalog().entries.map(({key,title,keywords,loop})=>({preset:key,title,keywords,loop}))))
  } else if (command === 'play-plan' && root && args.length <= 2 && args[0] === '--enemy') {
    const rules = args.length === 2 ? gameplay(root, sideView(root), JSON.parse(args[1])) : null
    const jobs = rules ? (rules.combat ? enemyJobs(root, rules.combat) : []) : enemyJobs(root)[0]
    console.log(JSON.stringify(jobs,null,2))
  } else if (command === 'play-plan' && root && !args.length) {
    console.log(JSON.stringify(playPlan(root),null,2))
  } else if(command==='play' && root && args.length>=1 && args.length<=2){
    console.log(args[1]?play(root,args[0],args[1]):await generate(root,args[0]))
  } else if (command === 'passage-plan' && root && !args.length) {
    console.log(JSON.stringify(passagePlan(root), null, 2))
  } else if (command === 'passage' && root && args.length) {
    const preview = args.at(-1) === '--preview'
    if (preview) args.pop()
    if (!args.length || args.length > 2) throw Error('Expected PROMPT [DIRECTION.json] [--preview]')
    console.log(await passage(root, args[0], args[1], preview))
  } else if (command === 'verify-passage' && root && !args.length) {
    console.log(JSON.stringify(verifyPassage(root)))
  } else if (command === 'marketplace' && !root) {
    console.log(marketplace())
  } else if (command === 'doctor' && !root) {
    const info = inspect()
    console.log(
      'Pixel Studio ' +
        info.version +
        ' · Node ' +
        process.versions.node +
        ' · ' +
        info.files.length +
        ' files ' +
        (info.installed ? 'verified' : 'in repository') +
        ' · ' +
        projects.length +
        ' projects',
    )
  } else if (command === 'demo' && root && !args.length) {
    console.log(demo(root))
  } else if (command === 'edit' && root && args.length === 2) {
    verify(root)
    console.log(edit(root, ...args))
  } else if (command === 'retouch' && root && args.length === 2) {
    console.log(retouch(root, ...args))
  } else if (command === 'native' && root && args.length === 2) {
    console.log(args[0]==='passage'?playPassage(root,args[1]):nativeExport(root, ...args))
  } else if (command === 'volume' && root && args.length === 1) {
    console.log(bakeVolume(root, args[0]))
  } else if (command === 'mode' && root && args.length === 2) {
    setMode(root, ...args)
    console.log(args[0] + ' · ' + args[1])
  } else if (command === 'study-cast' && root && !args.length) {
    console.log(JSON.stringify(characterStudies(root),null,2))
  } else if (command === 'cast' && root && [2, 3].includes(args.length)) {
    if (!args[2]) await generate(root,args[1],{id:args[0]})
    else if (sideView(args[1])) sideCast(root,...args)
    else {
      createCast(root, ...args)
      build(root)
      verify(root)
    }
    console.log(root + '/reviews/index.html')
  } else if (command === 'character' && root && args.length === 1) {
    console.log(character(root, args[0]))
  } else if (command === 'style' && root && args.length === 1) {
    setStyle(root, args[0])
    console.log(root + '/art-direction/style.json')
  } else if (command === 'brief' && root && [3, 4].includes(args.length)) {
    console.log(JSON.stringify(brief(root, ...args)))
  } else if (command === 'collect' && root && args.length === 2) {
    console.log(collect(root, ...args))
  } else if (command === 'anchor' && root && args.length === 1) {
    console.log(JSON.stringify(anchor(root, args[0])))
  } else if (command === 'library' && !args.length) {
    const data = buildLibrary(root)
    console.log(
      (root ?? 'library') +
        '/index.html · ' +
        data.courses.length +
        ' lessons · ' +
        data.files +
        ' verified files',
    )
  } else if (
    (command === 'compose' && root && args.length === 1) ||
    (command === 'studies' && root)
  ) {
    if (command === 'compose') createCompositions(root, args[0])
    else createField(root, undefined, false, selectStudies(args))
    build(root)
    verify(root)
    console.log(root + '/reviews/index.html')
  } else if (command === 'field' && root) {
    const trees = args.at(-1) === '--trees'
    if (trees) args.pop()
    if (args.length > 1 || args[0]?.startsWith('--'))
      throw new Error('Expected [LANDSCAPE.png] [--trees]')
    createField(root, args[0], trees)
    build(root)
    console.log(root + '/reviews/index.html')
  } else if (command === 'init' && root && args.length <= 1) {
    init(root, args[0])
    console.log(root + '/studio.json')
  } else if (command === 'add' && root && [2, 3].includes(args.length)) {
    add(root, ...args)
    console.log(root + '/assets/objects/' + args[0] + '.json')
  } else if (command === 'variant' && root && [3, 4].includes(args.length)) {
    addVariant(root, ...args)
    console.log('Version added · ' + args[1])
  } else if (command === 'check' && root && !args.length) {
    const { project } = loadProject(root)
    console.log(project.title + ' · ' + count(project.assets.length) + ' · checks passed')
    const field = project.assets[0]?.field
    for (const tree of field?.passes ?? []) {
      const sides = [tree.behind && 'behind', tree.front && 'in front'].filter(Boolean)
      const label = `${tree.source} (${tree.x}, ${tree.y})`
      console.log(label + ' · Auto · ' + (sides.join(' + ') || 'no crossing'))
    }
    for (const { x, y, brushed, blocked } of field?.flowers ?? []) {
      const status = blocked ? 'blocked by an obstacle' : brushed ? 'crossed' : 'no crossing'
      console.log(`Flowers (${x}, ${y}) · Auto · ${status}`)
    }
  } else if (['build', 'verify'].includes(command) && root && !args.length) {
    const report = command === 'build' ? build(root) : verify(root)
    console.log(
      root + '/reviews/index.html · ' + count(report.resources.length) + ' · ' + report.sha256,
    )
  } else {
    console.log(usage)
    if (command && command !== '--help') process.exitCode = 1
  }
} catch (error) {
  console.error('Pixel Studio · ' + error.message)
  process.exitCode = 1
}
