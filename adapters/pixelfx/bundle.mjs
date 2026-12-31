// Maintainer-only refresh from a reviewed upstream checkout. No tooling at runtime.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const file = (name) => new URL(name, import.meta.url)
const cwd = resolve(process.argv[2])
const revision = readFileSync(file('REVISION'), 'utf8').trim()
const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
if (git('rev-parse', 'HEAD') !== revision || git('status', '--porcelain', '--', 'src', 'LICENSE'))
  throw Error('Unexpected upstream sources')
const input = `export {effects,categories} from './src/fx/index.js'
export {createFx,createFrame,clearFrame,composite} from './src/core/index.js'`
const license = readFileSync(file('LICENSE'), 'utf8')
const result = execFileSync(
  process.argv[3] ? resolve(process.argv[3]) : 'esbuild',
  [
    '--bundle',
    '--global-name=PixelCatalog',
    '--format=iife',
    '--minify-whitespace',
    '--charset=utf8',
    '--legal-comments=none',
    '--footer:js=if(typeof module!=="undefined") module.exports=PixelCatalog',
  ],
  { cwd, input, maxBuffer: 8 * 1024 * 1024, encoding: 'utf8' },
)
writeFileSync(
  file('catalog.cjs'),
  '/*! PixelFX ' +
    revision +
    '\n' +
    'Additional attribution for src/core/act.js, MIT License, Copyright (c) 2026 rehan-remade\n' +
    license +
    '*/\n' +
    result.replaceAll(/<\/script/gi, '<\\/script'),
)
