import fs from 'node:fs'
import { expect, it } from 'vitest'
import { type Q, Quality, type Guide, type Form } from '../src/domain'
import { classify, violations } from '../src/engine/audit'
import { eligible, ordinary } from '../src/engine/skills'
import { auditClusters } from '../src/engine/diversity'
import { validateImports } from '../src/engine/quality'
import { formIds } from '../src/engine/forms'
import { create } from '../src/engine/session'
const read = (key: string) => JSON.parse(fs.readFileSync('public/bank/' + key + '.json', 'utf8'))
const bank: Q[] = read('manifest').files.flatMap(read),
  q = bank.find((x) => x.type === 'single')!,
  lessons: Guide[] = read('lessons')
it('groups shuffled options and superficial substitutions without deleting them', () => {
  const b = structuredClone(q)
  b.id = 'shuffled'
  if ('options' in b.interaction) b.interaction.options.reverse()
  const { clusters } = auditClusters([q, b, { ...b, id: 'sub', stem: b.stem.replace(/\d+/g, '7') }])
  expect(clusters.map((c) => c.kind)).toEqual(
    expect.arrayContaining(['normalized', 'reordered', 'number mask']),
  )
})
it('links near stimuli while ignoring unrelated text', () => {
  const a = {
    ...q,
    stem: 'A new campus library can reduce costs for each student by sharing the cost of an annual subscription with a second department.',
  }
  const copy = { ...a, id: 'second', stem: a.stem.replace('new', 'small') }
  const { clusters } = auditClusters([a, copy, { ...a, id: 'third', stem: 'An unrelated instruction.' }])
  expect(clusters.find((c) => c.kind === 'near stimulus')?.ids).toEqual([a.id, 'second'])
})
it('quarantines broken keys, references, timing and empty explanations', () => {
  for (const bad of [
    { ...q, answer: ['invalid'] },
    { ...q, explanation: ' ' },
    { ...q, target: -1 },
    { ...q, lesson: 'missing' },
  ]) {
    const reasons = violations(bad, new Set([q.lesson]))
    expect(reasons.length).toBeGreaterThan(0)
    bad.quality = classify(bad, 'test', reasons)
    expect(ordinary(bad) || eligible(bad)).toBe(false)
    expect(() => create([bad], 'practice', 'x')).toThrow()
  }
})
it('requires provenance to elevate review or calibration state', () => {
  const quality = classify(q, 'manual-test', [])
  for (const state of ['editorially reviewed', 'empirically calibrated'])
    expect(Quality.safeParse({ ...quality, state }).success).toBe(false)
})
it('refuses duplicate imports and strips claims on skill packs', () => {
  expect(() => validateImports([structuredClone(q)], bank, lessons)).toThrow()
  const extra = { ...q, id: 'new', stem: 'Practice ' + q.stem, protected: undefined, fingerprint: 'new_fp' }
  validateImports([extra], bank, lessons)
  expect(eligible(extra)).toBe(false)
})
it('holds reserved keys out of ordinary sessions and checks all five demand bands', () => {
  const forms: Form[] = read('forms')
  const ids = forms.flatMap(formIds)
  expect(new Set(ids).size).toBe(ids.length)
  const reserved = bank.filter((x) => x.protected)
  expect(reserved.length).toBeGreaterThan(300)
  expect(() => create([reserved[0]], 'practice', 'drill')).toThrow()
  expect(bank.every((x) => x.quality?.evidence.length && x.quality?.state === 'automatically checked')).toBe(
    true,
  )
  expect(new Set(bank.filter((x) => x.section === 'Quant').map((x) => x.quality?.level)).size).toBe(5)
})
