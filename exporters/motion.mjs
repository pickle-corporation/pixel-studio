import { readFileSync } from 'node:fs'
import { check } from '../core/io.mjs'

const baseline = { lift: 0, limit: 468, scale: 1, boost: 0, meter: -1 }
const triggers = {
  jump: 'jump',
  press: 'action && !previous',
  action: 'action',
  held: 'held',
  move: 'moving',
}
const contexts = { any: '', air: '!grounded', ground: 'grounded' }

function source(rules, gd) {
  const fields = [],
    body = []
  const number = (n) => String(n) + (gd ? (Number.isInteger(n) ? '.0' : '') : 'f')
  const field = (k, n) =>
    fields.push(gd ? 'var ' + k + ' := ' + number(n) : 'public float ' + k + ' = ' + number(n) + ';')
  const assign = (k, value) => k + ' = ' + value
  const emit = (lines, condition) => {
    if (!lines.length) return
    if (condition) body.push(gd ? 'if ' + condition + ':' : 'if (' + condition + ') {')
    for (const line of lines) body.push((condition ? '    ' : '') + line + (gd ? '' : ';'))
    if (condition && !gd) body.push('}')
  }
  for (const [name, n] of Object.entries(baseline)) field(name, n)
  emit(
    Object.entries(baseline)
      .filter(([k]) => k !== 'meter')
      .map(([k, n]) => assign(k, number(n))),
  )
  const edge = rules.some((r) => r.trigger === 'press')
  if (edge) fields.push(gd ? 'var previous := false' : 'bool previous;')
  let gauge = false
  for (const [i, rule] of rules.entries()) {
    const { trigger, when, cooldown, duration, charges, effects } = rule
    const ready = [triggers[trigger], contexts[when]]
    const start = [],
      active = []
    const stock = 'stock' + i,
      wait = 'wait' + i,
      time = 'time' + i
    function timer(key, seconds) {
      field(key, 0)
      emit([key + ' -= dt'], key + ' > 0')
      start.push(assign(key, number(seconds)))
    }
    if (charges) {
      field(stock, charges)
      emit([assign(stock, number(charges))], 'grounded')
      ready.push(stock + ' > 0')
      start.push(stock + ' -= 1')
    }
    if (cooldown) {
      timer(wait, cooldown)
      ready.push(wait + ' <= 0.00001')
    }
    if (duration) timer(time, duration)
    for (const [k, n] of Object.entries(effects)) {
      const target = duration && k !== 'lift' ? active : start
      target.push(assign(k, number(n)))
    }
    emit(start, ready.filter(Boolean).join(' && '))
    emit(active, time + ' > 0.00001')
    if (charges && !gauge) {
      emit([assign('meter', stock + ' / ' + number(charges))])
      gauge = true
    }
  }
  if (edge) emit(['previous = action'])
  const params = ['grounded', 'jump', 'action', 'held', 'moving']
  const step = gd
    ? 'func step(dt: float, ' + params.map((p) => p + ': bool').join(', ') + '):'
    : 'public void step(float dt, ' + params.map((p) => 'bool ' + p).join(', ') + ') {'
  return [
    gd ? 'class Motion:' : 'sealed class Motion {',
    ...fields.map((s) => '    ' + s),
    '    ' + step,
    ...body.map((s) => '        ' + s),
    ...(gd ? [] : ['    }', '}']),
  ].join('\n')
}

export function controller(file, bytes, plan) {
  const gd = file === 'Field.gd'
  if (!gd && file !== 'Crossing.cs') return bytes
  const marker = gd ? '# MOTION' : '// MOTION'
  const code = String(bytes)
  check(code.includes(marker), 'Missing controller insertion point')
  const indent = code.slice(code.lastIndexOf('\n', code.indexOf(marker)) + 1, code.indexOf(marker))
  const units = ['Combat', 'CombatView', 'SceneFX'].map((name) =>
    readFileSync(new URL(name + (gd ? '.gd' : '.cs'), import.meta.url), 'utf8').trimEnd(),
  )
  const native = [source(plan.rules, gd), ...units].join('\n\n')
  return code.replace(marker, () =>
    native
      .split('\n')
      .map((line, i) => (i && line ? indent + line : line))
      .join('\n'),
  )
}
