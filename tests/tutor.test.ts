import { test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { pathway, strategies } from '../src/engine/lessons'
import { hints } from '../src/engine/hints'
import { drills } from '../src/engine/coaching'
import { ordinary } from '../src/engine/skills'
import type { Guide, Q } from '../src/domain'
const read = (name: string) => JSON.parse(readFileSync('public/bank/' + name + '.json', 'utf8'))
const bank: Q[] = ['quant', 'gre', 'toefl'].flatMap(read)
const lessons: Guide[] = read('lessons')
test('lessons use available demonstrations and independent material', () => {
  for (const s of strategies) expect(lessons.some((l) => l.id === s.lesson && l.exam === s.exam)).toBeTruthy()
  for (const l of lessons) {
    const { pool, examples } = pathway(l, bank)
    expect(pool.length, l.id).toBeGreaterThan(0)
    expect(examples.length, l.id).toBeGreaterThan(0)
    expect(pool.every((x) => ordinary(x) && !x.quality?.demonstration)).toBeTruthy()
  }
})
test('five complete hints and recovery isolation across types', () => {
  const invalid = bank.filter((q) => {
    const h = hints(q)
    return h.length !== 5 || h.some((x) => !x.trim() || x.includes('undefined'))
  })
  expect(invalid.slice(0, 3).map((q) => q.id)).toEqual([])
  for (const q of new Map(bank.map((q) => [q.type, q])).values()) {
    const ids = drills(q, bank, new Set())
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) {
      const x = bank.find((y) => y.id === id)!
      expect(ordinary(x) && !x.quality?.demonstration && x.fingerprint !== q.fingerprint).toBeTruthy()
    }
  }
})
