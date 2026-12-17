import 'fake-indexeddb/auto'
import { test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { type Result, type Q, type Guide, day } from '../src/domain'
import { requires, related, ordinary } from '../src/engine/skills'
import { mastery, checkGraph } from '../src/engine/mastery'
import { create, update } from '../src/engine/session'
import { db } from '../src/db'
import { backup, restore } from '../src/backup'
const lessons: Guide[] = JSON.parse(readFileSync('public/bank/lessons.json', 'utf8'))
const q: Q = JSON.parse(readFileSync('public/bank/quant.json', 'utf8')).find(
  (q: Q) => ordinary(q) && !q.quality?.demonstration,
)
test('all references resolve and only prerequisite edges must be acyclic', () => {
  checkGraph(
    lessons.map((l) => l.id),
    requires,
    related,
  )
  expect(() => checkGraph(['a'], { a: ['a'] }, {})).toThrow(/cycle/)
  expect(() => checkGraph(['a'], {}, { a: ['b'] })).toThrow(/Unknown/)
})
test('certainty and assistance change learning evidence, never grading or strict rules', async () => {
  await db.delete()
  await db.open()
  for (const certainty of ['1', '2', '3']) {
    const run = create([q], 'practice', 'Test')
    await db.runs.add(run)
    await update(run.id, 0, 'answer', q.answer)
    await update(run.id, 1, 'certainty', [certainty])
    await update(run.id, 2, 'check')
    await expect(update(run.id, 3, 'certainty', ['3'])).rejects.toThrow()
    await update(run.id, 3, 'submit')
  }
  const data = await backup()
  await db.attempts.clear()
  await restore(data, true)
  const rows = await db.attempts.orderBy('at').toArray()
  expect(rows.map((x) => x.certainty)).toEqual([1, 2, 3])
  expect(rows.every((x) => x.points === x.total && x.total > 0)).toBe(true)
  expect(rows[0].diagnosis.factors).toContain('low_confidence')
  const strict = create([q], 'section', 'Timed')
  await db.runs.add(strict)
  for (const action of ['certainty', 'hint'] as const)
    await expect(update(strict.id, 0, action, ['3'])).rejects.toThrow()
  const dataset: Result[] = Array.from({ length: 16 }, (_, i) => ({
    ...rows[0],
    certainty: 3,
    seconds: q.target,
    at: Date.now() - (15 - i) * 3 * 86400000,
    q: { ...q, id: 'q' + i, fingerprint: 'hash' + i, quality: { ...q.quality!, cluster: 'context' + i } },
  }))
  const evaluate = (list: Result[]) => mastery(list).get(q.skill)!
  const strong = evaluate(dataset)
  expect(strong.state).toBe('Strong')
  for (const patch of [{ certainty: 1 as const }, { hintLevel: 4 }, { hintLevel: 5 }, { first: false }]) {
    const result = evaluate(dataset.map((x) => ({ ...x, ...patch })))
    expect(result.index).toBeLessThan(strong.index)
    expect(result.enough).toBe(false)
  }
  expect(evaluate(dataset.map((x) => ({ ...x, at: Date.now() }))).enough).toBe(false)
  expect(evaluate(dataset.map((x) => ({ ...x, q }))).n).toBe(1)
  expect(evaluate(dataset.map((x) => ({ ...x, q: { ...x.q, quality: q.quality } }))).state).not.toBe('Strong')
  expect(mastery(dataset, [], day(365)).get(q.skill)!.enough).toBe(false)
  const start = performance.now()
  expect(evaluate(Array.from({ length: 50000 }, (_, i) => dataset[i % 16])).n).toBe(16)
  console.log('Mastery, 50k rows, ms', Math.round(performance.now() - start))
})
