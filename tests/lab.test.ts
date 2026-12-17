import { test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { workshop } from '../src/engine/lab'
import { Question, type Q } from '../src/domain'
import { protectedIndex } from '../src/engine/exposure'
import { evaluateWriting } from '../src/engine/writing'
import { grade } from '../src/engine/grading'
import { grammarLessons, grammarPractice } from '../src/engine/grammar'
test('the lab supplement is original practice-only material with no reserved matches', () => {
  const bank: Q[] = JSON.parse(readFileSync('public/bank/toefl.json', 'utf8'))
  const reserved = protectedIndex(bank)
  const all = [...workshop, ...grammarLessons.flatMap(grammarPractice)]
  const ids = new Set(bank.map((q) => q.id))
  for (const item of all) {
    const q = Question.parse(item)
    expect(ids.has(q.id)).toBe(false)
    ids.add(q.id)
    expect(reserved(q)).toBeFalsy()
    expect(q.status).toBe('skill')
    if (q.type === 'email') {
      expect(grade(q, [q.model!]).total).toBe(0)
      expect(evaluateWriting(q, q.model!)?.actions).toHaveLength(3)
    }
  }
})
