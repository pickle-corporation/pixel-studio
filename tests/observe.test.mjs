import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

test('Observe samples local video once per timestamp and preserves existing evidence', (t) => {
  for (const tool of ['python3', 'ffmpeg', 'ffprobe']) {
    if (spawnSync(tool, [tool === 'python3' ? '--version' : '-version']).error?.code === 'ENOENT')
      return t.skip('Missing optional tool · ' + tool)
  }
  const cwd = fs.mkdtempSync(join(tmpdir(), 'observe-'))
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }))
  execFileSync('ffmpeg', [
    '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=64x64:rate=4:duration=1',
    '-c:v', 'ffv1', 'clip.mkv',
  ], { cwd })
  const clip = fs.readFileSync(join(cwd, 'clip.mkv'))
  const extract = () => execFileSync('python3', [
    '-B', resolve('skills/observe/scripts/observe.py'), 'clip.mkv', '--out', 'frames',
    '--at', '0.24', '--at', '0.26', '--at', '0.75',
  ], { cwd, stdio: 'pipe' })
  extract()
  const read = (file) => fs.readFileSync(join(cwd, 'frames', file))
  const manifest = read('manifest.json')
  const { frames, contact_sheet } = JSON.parse(manifest)
  assert.deepEqual(frames.map((frame) => frame.actual_seconds), [0.25, 0.75])
  assert.deepEqual(frames[0].requested_times_seconds, [0.24, 0.26])
  for (const name of [contact_sheet, ...frames.map((frame) => frame.file)])
    assert.equal(read(name).readUInt32BE(), 0x89504e47)
  assert.throws(extract, /already exists/)
  assert.deepEqual(read('manifest.json'), manifest)
  assert.deepEqual(fs.readFileSync(join(cwd, 'clip.mkv')), clip)
})
