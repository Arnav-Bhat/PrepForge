import { it, expect } from 'vitest'
import { families, generate, verifyQuant } from '../src/engine/quant'
import { numeric, grade } from '../src/engine/grading'
it('checks 300 seeds per procedure independently', () => {
  for (const family of families)
    for (let i = 1; i <= 300; i++) {
      const q = generate(i, family, (i % 3) + 1)
      expect(verifyQuant(q), family + i).toBe(true)
      expect(grade(q, q.answer).points).toBe(1)
    }
})
it('grades exact rationals', () => {
  expect(numeric(' -00.50 ', '-1/2')).toBe(true)
  for (const x of ['0/0', '1+1', '2.000000000000001', 'Infinity']) expect(numeric(x, '2')).toBe(false)
})
