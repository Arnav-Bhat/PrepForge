import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { type Word, type Q } from '../src/domain'
import { additionalContexts, contextFor } from '../src/engine/contexts'
import { db } from '../src/db'
import { create, update } from '../src/engine/session'
import { workshop } from '../src/engine/lab'
import { protectedIndex } from '../src/engine/exposure'
test('each contextual completion uses the intended sense and avoids held stimuli', () => {
  const read = (s: string) => JSON.parse(readFileSync('public/' + s + '.json', 'utf8'))
  const pool: Word[] = read('dictionary/core')
  const bank: Q[] = ['quant', 'gre', 'toefl'].flatMap((n) => read('bank/' + n))
  const held = protectedIndex(bank)
  const existing: string[][] = read('bank/confusables')
  const matches = pool.map((w) => contextFor(w, 0, existing)).filter(Boolean)
  expect(matches).toHaveLength(existing.length + additionalContexts.length)
  for (const c of matches) {
    const [key, stem, x, y, reason] = c!
    expect(new Set([key, x, y]).size).toBe(3)
    expect(reason).toBeTruthy()
    expect(held({ ...workshop[0], stem, type: 'completion' })).toBeUndefined()
  }
  expect(pool.some((w) => contextFor(w, 1, existing))).toBe(false)
})
test('autosave keeps only the latest draft and a bounded event log', async () => {
  const q = workshop[0],
    r = create([q], 'practice', 'Email')
  await db.runs.add(r)
  for (let i = 0; i < 120; i++) await update(r.id, i, 'answer', ['word '.repeat(i + 1)])
  const saved = await db.runs.get(r.id)
  expect(saved!.answers[q.id][0]).toBe('word '.repeat(120))
  expect(saved!.events.length).toBeLessThan(4)
})
