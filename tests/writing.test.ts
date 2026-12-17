import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import type { Q } from '../src/domain'
import { evaluateWriting } from '../src/engine/writing'

function examples(file: string, type: string) {
  const bank: Q[] = JSON.parse(readFileSync('public/bank/' + file + '.json', 'utf8'))
  return bank.find((q) => q.id === type + '0')!
}
const email = examples('toefl', 'email')
const discussion = examples('toefl', 'discussion')
const issue = examples('gre', 'issue')

it.each([email, discussion, issue])(
  'uses a public annotated practice response for $type and distinguishes other prompts',
  (q) => {
    expect(q.protected).toBeFalsy()
    expect(q.quality?.neighbor).toBeFalsy()
    expect(q.quality?.reserved).toBeFalsy()
    const review = evaluateWriting(q, '')!
    expect(review.samePrompt).toBe(true)
    expect(review.model.paragraphs.length).toBeGreaterThan(1)
    expect(review.model.paragraphs.every((p) => p.text && p.note)).toBe(true)
    expect(evaluateWriting({ ...q, stem: 'A different task' }, '')!.samePrompt).toBe(false)
    const sample = review.model.paragraphs.map((p) => p.text).join('\n\n')
    const sampleReview = evaluateWriting(q, sample)!
    expect(sampleReview.measurements.words).toBeGreaterThan(q === issue ? 300 : q === discussion ? 100 : 60)
    expect(sampleReview.edits).toEqual([])
    expect(new Set(sampleReview.actions).size).toBe(3)
  },
)

it('anchors courtesy suggestions to a real command and leaves polite requests alone', () => {
  const response = 'Dear Archivist,\n\nSend me a copy. It don’t open.\n\nRegards,\nAli'
  const review = evaluateWriting(email, response)!
  expect(review.measurements.paragraphs).toBe(3)
  expect(review.edits.map((e) => e.alternative)).toEqual(['Could you please send me a copy?', 'It does not'])
  for (const finding of [...review.strengths, ...review.edits]) expect(response).toContain(finding.excerpt)
  expect(evaluateWriting(email, 'Could you send me a copy?')!.edits).toEqual([])
  expect(evaluateWriting(issue, response)!.edits.map((e) => e.criterion)).toEqual(['Agreement'])
})

it('keeps evidence, rule-based advice and manual judgment distinct', () => {
  const response = 'I agree with Lee because the the costs should of been lower!!'
  const review = evaluateWriting(discussion, response)!
  expect(review.measurements).toEqual({ words: 12, sentences: 1, paragraphs: 1 })
  expect(review.strengths.map((s) => s.criterion)).toContain('Engagement')
  expect(review.edits.map((e) => e.alternative)).toEqual(['should have been', 'the', '.'])
  expect(review.limits).toContain('manual rubric')
  expect(review).not.toHaveProperty('score')
  expect(review.actions).toHaveLength(3)
})

it('withholds findings on blank drafts and skips other interactions', () => {
  const blank = evaluateWriting(issue, ' \n ')!
  expect(blank.measurements).toEqual({ words: 0, sentences: 0, paragraphs: 0 })
  expect([...blank.strengths, ...blank.concerns, ...blank.edits]).toEqual([])
  expect(blank.actions).toHaveLength(3)
  expect(evaluateWriting({ ...issue, type: 'repeat' }, '')).toBeUndefined()
  const long = evaluateWriting(issue, 'Sample '.repeat(100))!
  expect(long.strengths).toEqual([])
  expect(long.concerns[0].criterion).toBe('Clarity')
})
