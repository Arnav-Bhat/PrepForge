import fs from 'node:fs'
import { test, expect } from 'vitest'
import { defaults, day, spec, type Q, type Exam, type Form, type Result } from '../src/domain'
import { grade } from '../src/engine/grading'
import { create } from '../src/engine/session'
import { comparison, scoreHistory, progression, personalGap, targetFor } from '../src/engine/scores'
const load = (k: string) => JSON.parse(fs.readFileSync('public/bank/' + k + '.json', 'utf8'))
const index = new Map((['gre', 'toefl', 'quant'].flatMap(load) as Q[]).map((q) => [q.id, q]))
function sitting(exam: Exam, correct = true, branch = correct ? 'upper' : 'lower') {
  const f: Form = load('forms').find((f: Form) => f.exam === exam && f.protected)
  const ids = spec.order[exam].flatMap((b) => f.blocks[b].base || f.blocks[b][branch])
  const pool = ids.map((k) => structuredClone(index.get(k)!))
  const r = create(pool, 'mock', 'Test', 0, f, spec.order[exam])
  r.state = 'completed'
  r.completed = r.order
  r.route = Object.fromEntries(r.order.map((b) => [spec.modules[b].section, branch]))
  const rows = pool.map((q, i) => {
    r.events.push({ at: r.started + i, kind: 'presented', q: q.id })
    const open = ['essay', 'record'].includes(q.interaction.kind)
    const value = open ? ['submitted work'] : correct ? q.answer : Array(q.slots).fill('incorrect')
    return {
      q,
      session: r.id,
      first: true,
      assisted: false,
      seconds: 30,
      at: r.started + i,
      value,
      self: open ? (correct ? 6 : exam === 'GRE' ? 0 : 1) : undefined,
      ...grade(q, value),
    } as Result
  })
  return { r, rows, read: () => scoreHistory(exam, [r], rows)[0] }
}
test('GRE range, Issue evidence and independent same-mock sum', () => {
  for (const pass of [true, false]) {
    const { read, rows } = sitting('GRE', pass)
    const s = read().scores
    expect(s.Quant.value).toBe(pass ? 170 : 130)
    expect(s.Verbal.value).toBe(pass ? 170 : 130)
    expect(s.Combined.value).toBe(pass ? 340 : 260)
    expect(s.Writing.value).toBe(pass ? 6 : 0)
    rows[0].self = undefined
    expect(read().scores.Writing).toBeUndefined()
    expect(read().scores.Combined.value).toBe(s.Combined.value)
  }
})
test('TOEFL complete ratings, rounding and published legacy intervals', () => {
  for (const pass of [true, false]) {
    const { read, rows } = sitting('TOEFL', pass)
    expect(read().scores.Overall.value).toBe(pass ? 6 : 1)
    const essay = rows.find((x) => x.q.type === 'email')!,
      spoken = rows.find((x) => x.q.type === 'repeat')!
    essay.self = undefined
    spoken.self = undefined
    expect(Object.keys(read().scores).sort()).toEqual(['Listening', 'Reading'])
    essay.self = 5
    spoken.self = 4
    spoken.value = []
    expect(read().scores.Overall).toBeUndefined()
  }
  expect(comparison(5)).toEqual({ low: 95, high: 106, mid: 100.5 })
  expect(comparison(1)?.low).toBe(0)
  expect(comparison(6)?.high).toBe(120)
  expect(comparison(4.25)).toBeUndefined()
})
test('hints, coaching, prior presentations, repeats and missing blocks remove evidence', () => {
  const { r, rows, read } = sitting('GRE')
  const q = rows.filter((a) => a.q.section === 'Quant')
  q[0].assisted = true
  q[1].hintLevel = 1
  expect(read().scores.Quant.count).toBe(25)
  q[2].first = false
  expect(read().scores.Combined).toBeUndefined()
  expect(read().scores.Verbal).toBeDefined()
  const prior = { ...r, id: 'old', started: r.started - 1, state: 'abandoned' as const }
  expect(scoreHistory('GRE', [r, prior], rows)[0].scores).toEqual({})
  r.completed = r.order.filter((b) => b !== 'Verbal II')
  expect(read().scores.Verbal).toBeUndefined()
  r.coaching = { kind: 'remediation', skill: 'test' }
  expect(read()).toBeUndefined()
})
test('section report never contributes a mock total. No credit for mass nonresponse', () => {
  const { r, rows, read } = sitting('GRE')
  r.mode = 'section'
  r.block = 'Quant I'
  r.ids = r.form!.blocks[r.block].base
  r.completed = [r.block]
  expect(Object.keys(read().scores)).toEqual(['Quant'])
  for (const a of rows) {
    a.value = []
    a.points = 0
  }
  expect(read().scores).toEqual({})
})
test('challenge adjustment, comparable history and personal calibration remain deterministic', () => {
  const { rows, read } = sitting('GRE')
  const qs = rows.filter((a) => a.q.section === 'Quant')
  qs.slice(13).forEach((a) => {
    a.value = ['incorrect']
    a.points = 0
  })
  for (const x of qs) x.q.quality!.level = 1
  const low = read().scores.Quant.value
  for (const x of qs) x.q.quality!.level = 5
  const high = read().scores.Quant.value
  expect(high).toBeGreaterThan(low)
  const s = read(),
    history = [140, 151, 151, 152].map((value, i) => ({
      ...s,
      id: String(i),
      scores: { Quant: { ...s.scores.Quant, value } },
    }))
  const p = {
    ...defaults,
    targets: { GRE: 'Q 165 V 160' },
    benchmarks: [{ exam: 'GRE' as const, id: 'x', measure: 'Quant' as const, score: 145, date: day() }],
  }
  expect(targetFor(p, 'GRE', 'Quant')).toBe(165)
  expect(progression(history, 'Quant')).toMatchObject({
    best: 152,
    baseline: 140,
    average: 454 / 3,
    change: 12,
    plateau: true,
  })
  expect(personalGap(p, history, 'GRE', 'Quant')).toEqual({ n: 1, delta: 5 })
  expect(progression(history, 'Quant')!.latest.value).toBe(152)
  expect(progression(history, 'Quant', 'Quant I')).toBeUndefined()
})
