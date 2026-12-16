import { it, expect } from 'vitest'
import { spec, Settings, defaults } from '../src/domain'
it('validates module budgets and settings', () => {
  expect(Settings.parse(defaults)).toEqual(defaults)
  for (const e of ['GRE', 'TOEFL'] as const) {
    const blocks = spec.order[e].map((k) => spec.modules[k])
    expect(blocks.reduce((a, b) => a + b.seconds, 0)).toBe((e === 'GRE' ? 118 : 86) * 60)
    expect(blocks.reduce((a, b) => a + b.slots, 0)).toBe(e === 'GRE' ? 55 : 120)
  }
})
