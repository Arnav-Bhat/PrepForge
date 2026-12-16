import fs from 'node:fs'
import { inventory } from './inventory'
import { type Q } from '../src/domain'
const bank: Q[] = ['quant', 'gre', 'toefl'].flatMap((name) =>
  JSON.parse(fs.readFileSync('public/bank/' + name + '.json', 'utf8')),
)
if (bank.length !== 14030 || bank.some((q) => q.version !== '2.0.0'))
  throw Error('Use only on the V2 checkpoint assets')
const { counts, positions, metrics } = inventory(bank)
fs.writeFileSync('docs/V2-inventory.json', JSON.stringify({ counts, metrics, positions }, null, 2))
console.log(counts, metrics)
