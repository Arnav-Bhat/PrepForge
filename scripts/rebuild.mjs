import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const stage = '.cache/staging/'
function run(name, ...args) {
  execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/' + name + '.ts', ...args], {
    stdio: 'inherit',
    env: { ...process.env, PREPFORGE_STAGE: 'yes' },
  })
}
run('content', '--output', stage)
run('forms')
run('validate')
run('diversity')
run('forms', '--validate')
for (const name of [
  'quant',
  'gre',
  'toefl',
  'confusables',
  'strategy',
  'essays',
  'lessons',
  'forms',
  'audit',
  'manifest',
]) {
  const file = name + '.json'
  fs.copyFileSync(stage + file, 'public/bank/' + file)
}
execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/samples.ts'], { stdio: 'inherit' })
console.log('Published validated bank to public/bank')
