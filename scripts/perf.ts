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
