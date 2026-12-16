import { expect, it } from 'vitest'
import { gre, reservedVerbal, verbalChecks, verbalFrame } from '../scripts/semantic'
import { grade } from '../src/engine/grading'
import { violations } from '../src/engine/audit'
import { allOptions } from '../src/domain'
const bank = gre()
const verbal = bank.filter((q) => q.section === 'Verbal')
const protectedPool = verbal.filter(reservedVerbal)
it('retains verbal IDs and checks every question against source words and passage evidence', () => {
  expect(verbal).toHaveLength(2500)
  expect(bank).toHaveLength(2600)
  const lessons = new Set(bank.map((q) => q.skill))
  const errors = bank.flatMap((q) =>
    [...verbalChecks(q), ...violations(q, lessons)].map((err) => q.id + ' ' + err),
  )
  expect(errors.slice(0, 12)).toEqual([])
  expect(bank.every((q) => q.version === '3.0.0')).toBe(true)
  expect(new Set(bank.map((q) => q.id)).size).toBe(bank.length)
  expect(new Set(bank.map((q) => [q.type, q.passage, q.stem].join(' '))).size).toBe(bank.length)
  for (const [prefix, count] of [
    ['tc', 900],
    ['se', 700],
    ['issue', 100],
  ] as const) {
    const ids = new Set(bank.map((q) => q.id))
    expect(Array.from({ length: count }, (_, i) => ids.has(prefix + i)).every(Boolean)).toBe(true)
  }
  const passages = Object.groupBy(
    verbal.filter((q) => q.group),
    (q) => q.group!,
  )
  expect(Object.keys(passages)).toHaveLength(150)
  for (let i = 0; i < 150; i++) {
    const group = passages['rc' + i]!
    expect(group.map((q) => q.id)).toEqual(Array.from({ length: 6 }, (_, j) => 'rc' + i + '-' + j))
    expect(new Set(group.map((q) => q.passage)).size).toBe(1)
  }
})
it('reserves complete testlets and single-use frames for two forms across every branch', () => {
  expect(
    [1, 2, 3].map(
      (n) => protectedPool.filter((q) => q.type === 'completion' && q.answer.length === n).length,
    ),
  ).toEqual([12, 12, 14])
  expect(protectedPool.filter((q) => q.type === 'equivalence')).toHaveLength(28)
  expect(protectedPool.filter((q) => q.type === 'comprehension')).toHaveLength(48)
  const reserved = new Set(protectedPool.map(verbalFrame))
  expect(reserved.size).toBe(74)
  expect(bank.filter((q) => !reservedVerbal(q) && reserved.has(verbalFrame(q)))).toEqual([])
})
it('detects answer corruption and fabricated citations', () => {
  for (const q of protectedPool) {
    const wrong = allOptions(q).find((o) => !q.answer.includes(o.id))!
    const answer = [wrong.id, ...q.answer.slice(1)]
    expect(verbalChecks({ ...q, answer }).length).toBeGreaterThan(0)
    expect(grade(q, answer).points).toBe(0)
    if (q.passage)
      expect(verbalChecks({ ...q, explanation: '“Other text.”' })).toContain('Unsupported reading evidence')
  }
})
