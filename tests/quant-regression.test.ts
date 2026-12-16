import { it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { Question, allOptions, type Q } from '../src/domain'
import { generate, families, verifyQuant } from '../src/engine/quant'
import { mathTeaching } from '../src/engine/mathTeaching'
import { grade } from '../src/engine/grading'

function selected(q: Q) {
  const options = allOptions(q)
  return options.length ? q.answer.map((id) => options.find((o) => o.id === id)!.text) : q.answer
}
it('preserves original identities and checks the parsed V3 release candidates in memory', () => {
  const rows: [string, number, number][] = JSON.parse(readFileSync('content/quant-seeds.json', 'utf8'))
  expect(rows.length).toBe(7000)
  expect(families).toHaveLength(63)
  expect(new Set(rows.map((r) => r[0]))).toEqual(new Set(families.slice(0, 49)))
  const lessons = readFileSync('content/quant-lessons.txt', 'utf8')
    .trim()
    .split(/\r?\n/)
    .map((row) => row.split('|'))
  expect(lessons.every((r) => r.length === 3 && r.every((t) => t.trim()))).toBe(true)
  expect(lessons.map((r) => r[0])).toEqual(families)
  for (const skill of families.slice(49))
    for (let j = 0; j < 48; j++) rows.push([skill, 20261216 + j, 1 + (j % 3)])
  const ids = new Set<string>(),
    fingerprints = new Set<string>(),
    levels = new Set<number>()
  for (const [skill, seed, d] of rows) {
    const q = Question.parse(generate(seed, skill, d))
    if (q.id !== 'q-' + skill + '-' + seed || q.version !== '3.0.0' || !verifyQuant(q)) throw Error(q.id)
    ids.add(q.id)
    fingerprints.add(q.fingerprint)
    const t = mathTeaching(q)
    if (
      q.hints.length !== 5 ||
      new Set(q.hints).size !== 5 ||
      q.hints[4] !== q.explanation ||
      !t.alternative ||
      !t.steps
    )
      throw Error('Teaching ' + q.id)
    levels.add(t.level)
    const opts = allOptions(q)
    if (new Set(opts.map((o) => o.text)).size !== opts.length || opts.some((o) => !o.why.trim()))
      throw Error('Option ' + q.id)
    if (q.interaction.kind === 'single' && opts.length !== 5) throw Error('Choice count ' + q.id)
  }
  expect(ids.size).toBe(7672)
  expect(fingerprints.size).toBe(ids.size)
  expect(levels).toEqual(new Set([1, 2, 3, 4, 5]))
}, 20000)
it('represents all four relations in each comparison family at each recipe band', () => {
  for (const skill of ['comparison', 'quadratic_comparison', 'cancellation']) {
    for (const d of [1, 2, 3]) {
      const answers = new Set<string>()
      for (let seed = 0; seed < 4; seed++) {
        const q = generate(seed, skill, d)
        expect(verifyQuant(q)).toBe(true)
        answers.add(q.answer[0])
        for (const o of allOptions(q))
          if (o.id !== q.answer[0]) expect(verifyQuant({ ...q, answer: [o.id] })).toBe(false)
      }
      expect(answers).toEqual(new Set(['o0', 'o1', 'o2', 'o3']))
    }
  }
  const q = generate(20261216, 'cancellation', 3)
  expect(q.stem).toContain('x ≠ 36')
  expect(verifyQuant({ ...q, stem: q.stem.replace('≠', '=') })).toBe(false)
  expect(selected(generate(20261216, 'quadratic_comparison', 3))).toEqual(['The quantities are equal'])
})
it('rejects drift in keys, explanations, options, seeds and data', () => {
  for (const family of families) {
    const q = generate(3, family, 3)
    expect(verifyQuant({ ...q, seed: 4 })).toBe(false)
    expect(verifyQuant({ ...q, answer: ['-999999'] })).toBe(false)
    expect(verifyQuant({ ...q, explanation: q.explanation + ' Incorrect.' })).toBe(false)
    if (q.data) q.data.values[0]++
    else if ('options' in q.interaction) q.interaction.options[0].text = '999999'
    else q.stem += ' Round down.'
    expect(verifyQuant(q)).toBe(false)
  }
  for (const seed of [-1, NaN, Infinity, 1.5]) expect(() => generate(seed, 'discount', 3)).toThrow()
  expect(() => generate(1, 'constructor', 2)).toThrow()
  expect(() => generate(1, 'mean', 0)).toThrow()
})
it('checks zero, negative answers, fractions, strict endpoints and half-up rounding', () => {
  expect(selected(generate(20261444, 'remainders', 3))).toEqual(['0'])
  expect(selected(generate(20261227, 'discount', 3))).toEqual(['-27734'])
  expect(selected(generate(20261332, 'mean', 3))).toEqual(['-25'])
  expect(selected(generate(20261271, 'estimate', 3))).toEqual(['4'])
  expect(selected(generate(20261278, 'trend', 3))).toEqual(['55'])
  expect(selected(generate(20261216, 'integer_points', 3))).toEqual(['5', '7', '9'])
  expect(selected(generate(20261216, 'mode', 3))).toEqual(['8', '9'])
  const p = generate(20261216, 'without_replacement', 3)
  // Four red and two blue plus twelve yellow. Six of 62 eligible unordered pairs are both red.
  expect(grade(p, ['3/31']).points).toBe(1)
  expect(grade(p, ['3/0']).points).toBe(0)
})
it('pairs each data set by seed, without sharing the answer or mutable data', () => {
  for (let j = 0; j < 48; j++) {
    const seed = 20261216 + j,
      d = 1 + (j % 3)
    const trend = generate(seed, 'trend', d),
      target = generate(seed, 'order_target', d)
    expect(trend.group).toBe('orders-' + seed)
    expect(trend.group).toBe(target.group)
    expect(trend.data).toEqual(target.data)
    expect(trend.data).not.toBe(target.data)
    expect(trend.fingerprint).not.toBe(target.fingerprint)
  }
})
