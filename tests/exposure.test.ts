import { expect, it } from 'vitest'
import { withholdNeighbors, protectedIndex } from '../src/engine/exposure'
import { auditClusters } from '../src/engine/diversity'
import { classify } from '../src/engine/audit'
import { eligible, ordinary } from '../src/engine/skills'
import { Question, Benchmark } from '../src/domain'
import legacy from './fixtures/legacy.json'
const q = {
  ...Question.parse(legacy),
  section: 'Verbal',
  type: 'comprehension',
  group: 'reserved',
  passage:
    'A long debate over urban housing policy had subsided by the time the survey of renters was published in London.',
  stem: 'What did the survey establish?',
  protected: 'mock',
}
it('removes near-equivalent groups from assessment and instruction while preserving snapshots', () => {
  const b = {
    ...q,
    id: 'copy',
    fingerprint: 'other',
    passage: q.passage.replace('London', 'Newcastle'),
    protected: undefined,
    group: 'second',
    quality: classify(q, 'comparison', []),
  }
  const c = { ...b, id: 'peer', passage: 'A second passage', quality: classify(q, 'comparison', []) }
  expect(protectedIndex([q])(b)).toBe(q.id)
  withholdNeighbors([q, b, c])
  expect([ordinary(b), ordinary(c), eligible(c)]).toEqual([false, false, false])
  expect(q.protected).toBe('mock')
})
it('does not label one grouped passage as duplicated across the bank', () => {
  const second = { ...q, stem: 'Who responded?', id: 'second' }
  expect(auditClusters([q, second]).clusters.map((c) => c.kind)).not.toContain('passage')
  expect(auditClusters([q, { ...second, group: 'new' }]).clusters.map((c) => c.kind)).toContain('passage')
})
it('validates manual benchmarks without a raw conversion', () => {
  const b = { exam: 'GRE', id: 'trial', date: '2026-12-16', measure: 'Verbal', score: 155 }
  expect(Benchmark.safeParse(b).success).toBe(true)
  expect(Benchmark.safeParse({ ...b, score: 155.5 }).success).toBe(false)
  expect(Benchmark.safeParse({ ...b, exam: 'TOEFL', measure: 'Overall', score: 5.5 }).success).toBe(true)
})
