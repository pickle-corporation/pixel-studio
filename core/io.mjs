import * as fs from 'node:fs'
import path from 'node:path'
import { createHash, randomUUID } from 'node:crypto'

export function check(condition, message) {
  if (!condition) throw new Error(message)
}
export const hash = (data) => createHash('sha256').update(data).digest('hex')
export const json = (data) => JSON.stringify(data, null, 2) + '\n'

// All project references are relative. Refuse aliases, including directory symlinks.
export function local(root, file) {
  check(typeof file === 'string' && !/[\\:\0]/.test(file), 'Invalid path')
  let dir = path.resolve(root)
  for (const part of file.split('/')) {
    check(part && part !== '.' && part !== '..', 'Forbidden path · ' + file)
    dir = path.join(dir, part)
    check(
      !fs.lstatSync(dir, { throwIfNoEntry: false })?.isSymbolicLink(),
      'Symbolic link forbidden · ' + file,
    )
  }
  return dir
}

export function replace(file, data) {
  const temp = file + '.' + randomUUID() + '.tmp'
  try {
    fs.writeFileSync(temp, data, { flag: 'wx' })
    fs.renameSync(temp, file)
  } finally {
    fs.rmSync(temp, { force: true })
  }
}

// A build reads each file once. The bytes hashed are the bytes in the viewer.
export function snapshot(root) {
  const files = new Map()
  function read(file) {
    if (!files.has(file)) {
      const absolute = local(root, file)
      check(fs.statSync(absolute).isFile(), 'Expected a file · ' + file)
      files.set(file, fs.readFileSync(absolute))
    }
    return files.get(file)
  }
  function parse(file) {
    try {
      return JSON.parse(read(file).toString('utf8'))
    } catch (error) {
      throw new Error(file + ' · ' + error.message)
    }
  }
  function hashes() {
    return Object.fromEntries([...files.keys()].sort().map((key) => [key, hash(files.get(key))]))
  }
  return { read, parse, hashes }
}
