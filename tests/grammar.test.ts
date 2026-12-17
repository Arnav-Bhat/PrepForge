import { expect, it } from 'vitest'
import { display, Question } from '../src/domain'
import { violations } from '../src/engine/audit'
import { grammarLessons, grammarPractice, grammarTopic, orderFeedback } from '../src/engine/grammar'
import { grade } from '../src/engine/grading'
import { eligible, ordinary } from '../src/engine/skills'
import { hints } from '../src/engine/hints'

it('gives every lesson a contrast, an explanation and two original skill-only tasks', () => {
  expect(grammarLessons.map((l) => l.topic)).toEqual([
    'Sentence order',
    'Embedded questions',
    'Tense',
    'Agreement',
    'Articles',
    'Prepositions',
    'Relative clauses',
    'Conditionals',
    'Modifiers',
    'Conjunctions',
    'Academic sentence structure',
    'Commonly confused words',
  ])
  const all = grammarLessons.flatMap((lesson) => {
    expect(lesson.repair).not.toBe(lesson.error)
    const set = grammarPractice(lesson)
    expect(set).toHaveLength(2)
    for (const q of set) {
      expect(Question.safeParse(q).success).toBe(true)
      expect(violations(q, new Set(['sentence_order']))).toEqual([])
      expect(eligible(q)).toBe(false)
      expect(ordinary(q)).toBe(true)
      expect(grammarTopic(q)).toEqual(lesson)
      expect(q.explanation).toContain(lesson.rule)
      expect(hints(q)[4]).toBe(q.explanation)
    }
    return set
  })
  expect(new Set(all.map((q) => q.id)).size).toBe(24)
  expect(new Set(all.map((q) => q.fingerprint)).size).toBe(24)
})

it('accepts every explained permutation and rejects shuffled, missing, duplicate or foreign chunks', () => {
  let alternatives = 0
  for (const q of grammarLessons.flatMap((l) => grammarPractice(l))) {
    const task = q.interaction
    if (task.kind !== 'tokens') throw Error('Missing sentence tokens')
    const ids = task.tokens.map((t) => t.id)
    expect(new Set(task.orders.map((o) => o.join())).size).toBe(task.orders.length)
    for (const order of task.orders) {
      expect(q.stem).toContain('Begin with “' + display(q, [order[0]]) + '”')
      expect(q.explanation).toContain(display(q, order) + task.end)
      expect(grade(q, order)).toEqual({ points: 1, total: 1 })
      expect(orderFeedback(q, order)).toBeUndefined()
    }
    alternatives += task.orders.length - 1
    for (const order of [ids, q.answer.slice(1), [...q.answer, q.answer[0]], ['foreign']]) {
      expect(grade(q, order).points).toBe(0)
      expect(orderFeedback(q, order)).toBeTruthy()
    }
  }
  expect(alternatives).toBeGreaterThanOrEqual(6)
})

it('recognizes existing sentence patterns and checks all valid prefixes before offering a repair', () => {
  const q = grammarLessons
    .flatMap((l) => grammarPractice(l))
    .find((q) => q.interaction.kind === 'tokens' && q.interaction.orders.length > 1)!
  if (q.interaction.kind !== 'tokens') throw Error('Missing alternative')
  const second = q.interaction.orders[1]
  expect(orderFeedback(q, second.slice(0, -1))).toContain('finish')
  expect(orderFeedback(q, [second[1], second[0]])).toContain(display(q, [second[0]]))
  const existing = { ...q, topic: 'Build sentence', quality: undefined }
  for (const [fast, topic] of [
    ['Use statement order in an embedded why clause.', 'Embedded questions'],
    ['The relative clause follows its antecedent and plural students takes were.', 'Relative clauses'],
    ['Start with the condition and use will in the result.', 'Conditionals'],
    ['A past perfect passive uses had been and a participle.', 'Tense'],
    ['Place the modal before the subject.', 'Sentence order'],
  ])
    expect(grammarTopic({ ...existing, fast }).topic).toBe(topic)
})
