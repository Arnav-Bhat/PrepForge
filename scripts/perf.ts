import fs from 'node:fs'
import { generate, verifyQuant, families } from '../src/engine/quant'
import { assemble, validateForm } from '../src/engine/forms'
import { daily } from '../src/engine/study'
import { type Q } from '../src/domain'
const tic = performance.now(),
  bank: Q[] = ['quant', 'gre', 'toefl'].flatMap((f) =>
    JSON.parse(fs.readFileSync('public/bank/' + f + '.json', 'utf8')),
  )
const read = performance.now()
for (let i = 0; i < 1000; i++) {
  const q = generate(i + 44, families[i % families.length], 2)
  if (!verifyQuant(q)) throw Error('Generation verification failed')
}
const generated = performance.now()
for (let i = 0; i < 10; i++) daily(60, 'Mixed', bank, [], [])
const selected = performance.now()
for (let i = 0; i < 10; i++)
  for (const exam of ['GRE', 'TOEFL'] as const) {
    const f = assemble(exam, bank, 2026 + i)
    validateForm(f, bank)
  }
const end = performance.now()
console.log({
  screens: bank.length,
  bankReadNodeMs: read - tic,
  generateAndCheck1000Ms: generated - read,
  dailyPlanMeanMs: (selected - generated) / 10,
  assembleAndValidateMeanMs: (end - selected) / 20,
})

import { mastery } from '../src/engine/mastery'
import { violations } from '../src/engine/audit'
import { grade } from '../src/engine/grading'
import { type Result } from '../src/domain'
const start = performance.now()
let checked = 0
for (const family of families)
  for (let seed = 1; seed <= 300; seed++)
    for (const level of [1, 2, 3]) {
      const q = generate(seed, family, level)
      if (!verifyQuant(q) || grade(q, q.answer).points !== 1) throw Error('Verification failed ' + q.id)
      checked++
    }
const audited = performance.now()
const ids = new Set(bank.map((q) => q.lesson))
const errors = bank.filter((q) => violations(q, ids).length)
if (errors.length) throw Error(errors[0].id)
const checkedAt = performance.now()
const history = Array.from({ length: 50000 }, (_, i) => {
  const q = bank[i % bank.length]
  return {
    q,
    first: i < bank.length,
    seconds: q.target,
    at: Date.now() - (50000 - i) * 60000,
    ...grade(q, i % 3 ? q.answer : []),
    assisted: false,
  } as Result
})
const ready = performance.now()
const levels = mastery(history)
const finish = performance.now()
daily(60, 'Mixed', bank, history, [])
console.log({
  checked,
  quantSweepMs: audited - start,
  contractAuditMs: checkedAt - audited,
  skills: levels.size,
  mastery50kMs: finish - ready,
  plan50kMs: performance.now() - finish,
  nodeRSSMiB: Math.round(process.memoryUsage().rss / 1048576),
})
