import * as fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { check, hash, local, replace } from './io.mjs'
import { homeLink, page } from './build.mjs'

export const libraryRoot = fileURLToPath(new URL('../library/', import.meta.url))
export function catalog(root = libraryRoot) {
  const parse = (file) => JSON.parse(fs.readFileSync(local(root, file), 'utf8'))
  const files = parse('inventory.json')
  for (const [file, digest] of Object.entries(files)) {
    check(hash(fs.readFileSync(local(root, file))) === digest, 'Reference changed · ' + file)
  }
  const register = parse('assets/index.json')
  const courses = parse('assets/courses.json')
  const present = (file) => check(Object.hasOwn(files, file), 'Unknown reference · ' + file)
  const credits = new Set()
  for (const [, file, page, original] of register) {
    present(file)
    check(page && original, 'Missing attribution · ' + file)
    credits.add(file)
  }
  const codes = new Set()
  for (const c of courses) {
    check(!codes.has(c.code) && c.page.startsWith('https://'), 'Invalid lesson · ' + c.code)
    codes.add(c.code)
    c.author ??= c.code.startsWith('S') ? 'Raymond Schlitter · SLYNYRD' : 'Pedro Medeiros · Saint11'
    for (const [file] of c.images) {
      present(file)
      check(
        credits.has(file) || (file.startsWith('assets/studies/') && c.author),
        'Missing attribution · ' + file,
      )
    }
  }
  return { courses, files: Object.keys(files).length, illustrations: credits.size }
}

export function buildLibrary(root = libraryRoot) {
  check(
    fs.existsSync(local(root, 'assets/index.json')),
    'Reference library unavailable · specify its directory',
  )
  const data = catalog(root)
  const home = homeLink(root + '/..', '../')
  replace(local(root, 'index.html'), page('library', data, home))
  return data
}
