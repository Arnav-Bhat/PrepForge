import { expect, it } from 'vitest'
import { toefl, toeflFrame } from '../scripts/toefl'
import { grade } from '../src/engine/grading'
import { violations, semanticFlags } from '../src/engine/audit'
import { inventory } from '../scripts/inventory'

const bank = toefl()
const index = new Map(bank.map((q) => [q.id, q]))

it('preserves TOEFL IDs, testlets, lesson references and budgets', () => {
  const contract: [string, string, number, number, number?, number?][] = [
    ['academic', 'academic', 60, 5, 75, 30],
    ['talk', 'talk', 120, 4],
    ['words', 'word_formation', 50, 1, 75, 30],
    ['daily', 'daily', 40, 5, 300, 20],
    ['announcement', 'announcement', 75, 2, 300, 45],
    ['conversation', 'conversation', 125, 2, 300, 75],
    ['response', 'intention', 480, 1],
    ['build', 'sentence_order', 1000, 1],
    ['repeat', 'retention', 500, 1],
    ['email', 'register', 150, 1],
    ['discussion', 'discussion', 150, 1],
    ['interview', 'interview', 50, 4],
  ]
  const lessons = new Set(contract.map((row) => row[1]))
  expect(bank).toHaveLength(4430)
  expect(index.size).toBe(4430)
  const errors: string[] = []
  for (const [prefix, skill, first, width, offset = 0, last = 0] of contract) {
    for (let i = 0; i < first + last; i++) {
      const name = prefix + (i < first ? i : i - first + offset)
      for (let j = 0; j < width; j++) {
        const id = width > 1 ? name + '-' + j : name
        const q = index.get(id)
        if (
          !q ||
          q.exam !== 'TOEFL' ||
          q.version !== '3.0.0' ||
          q.skill !== skill ||
          q.lesson !== skill ||
          q.group !== (width > 1 ? name : undefined) ||
          !toeflFrame(q) ||
          toeflFrame(q).includes('undefined')
        )
          errors.push(id)
        else errors.push(...violations(q, lessons).map((issue) => id + ' ' + issue))
      }
    }
  }
  expect(errors).toEqual([])
})

it('quotes actual passage or audio evidence for every selected answer and its distractors', () => {
  const errors: string[] = []
  for (const q of bank) {
    const interaction = q.interaction
    if (interaction.kind !== 'single') continue
    const source = q.passage ?? q.audio?.turns.join(' ')
    const cue = q.explanation.match(/^“([^”]+)”/)?.[1]
    const key = interaction.options.find((o) => o.id === q.answer[0])
    if (
      !cue ||
      !source?.includes(cue) ||
      !key ||
      !q.explanation.endsWith(key.text) ||
      interaction.options.some((o) => !o.why.includes(cue)) ||
      new Set(interaction.options.map((o) => o.why)).size !== 4
    )
      errors.push(q.id)
  }
  expect(errors).toEqual([])
})

it('restores all ten completions to the exact paragraph and gives partial credit', () => {
  for (const q of bank) {
    if (q.interaction.kind !== 'words') continue
    let n = 0
    const paragraph = q.stem.replaceAll('___', () => q.answer[n++])
    expect(paragraph, q.id).toBe(q.explanation.split(' Restore in order')[0])
    expect(n).toBe(10)
    expect(grade(q, q.answer.slice(0, 9))).toEqual({ points: 9, total: 10 })
  }
})

it('explains and accepts each full permutation, including alternative orders', () => {
  let alternatives = 0
  for (const q of bank) {
    const i = q.interaction
    if (i.kind !== 'tokens') continue
    const words = new Map(i.tokens.map((t) => [t.id, t.text]))
    alternatives += i.orders.length - 1
    expect(new Set(i.orders.map((order) => order.join())).size).toBe(i.orders.length)
    for (const order of i.orders) {
      const sentence = order.map((id) => words.get(id)).join(' ') + i.end
      expect(q.explanation, q.id).toContain(sentence)
      expect(q.stem).toContain('Begin with “' + words.get(order[0]) + '”')
      expect(grade(q, order).points).toBe(1)
    }
    expect(
      grade(
        q,
        i.tokens.map((t) => t.id),
      ).points,
    ).toBe(0)
  }
  expect(alternatives).toBeGreaterThanOrEqual(150)
  expect(grade(index.get('build600')!, ['t0', 't1', 't3', 't2']).points).toBe(1)
  expect(grade(index.get('build250')!, ['t0', 't1', 't3', 't2', 't4', 't5']).points).toBe(0)
})

it('checks normalized duplicates and repeated scripts, including productive tasks', () => {
  const { counts, metrics } = inventory(bank)
  expect(counts).toMatchObject({
    slots: 5150,
    passages: 150,
    scripts: 1620,
    writingPrompts: 300,
    speakingPrompts: 700,
  })
  expect(
    metrics.filter((m) => ['prompt', 'normalized', 'reordered', 'near stimulus'].includes(m.kind)),
  ).toEqual([])
  expect(bank.filter((q) => semanticFlags(q).includes('Length cue')).map((q) => q.id)).toEqual([])
})
