import fs from 'node:fs'
import { type Q, type Guide, allOptions, display, shuffle, unique } from '../src/domain'
import { ordinary, levelOf, eligible } from '../src/engine/skills'
import { violations } from '../src/engine/audit'
import { verifyMath } from '../src/engine/mathCheck'
import { grade } from '../src/engine/grading'
const get = (name: string) => JSON.parse(fs.readFileSync('public/bank/' + name + '.json', 'utf8'))
const bank: Q[] = get('manifest').files.flatMap(get),
  lessons: Guide[] = get('lessons')
const refs = new Set(lessons.map((l) => l.id))
const pool = shuffle(bank.filter(ordinary), 160126)
const selected = new Map<string, Q>()
function cover(group: Q[], count = 1) {
  const spread = new Set<string>()
  for (const q of group) {
    if (!count) break
    if (selected.has(q.id) || spread.has(q.group || q.id)) continue
    selected.set(q.id, q)
    count--
    spread.add(q.group || q.id)
  }
}
for (const skill of unique(pool.map((q) => q.skill))) cover(pool.filter((q) => q.skill === skill))
for (const level of [1, 2, 3, 4, 5]) cover(pool.filter((q) => q.section === 'Quant' && levelOf(q) === level),2)
for (const n of [1, 2, 3])
  cover(
    pool.filter((q) => q.type === 'completion' && q.answer.length === n),
    3,
  )
for (const type of unique(pool.filter((q) => q.section !== 'Quant').map((q) => q.type)))
  cover(
    pool.filter((q) => q.type === type),
    3,
  )
cover(
  pool.filter((q) => q.interaction.kind === 'tokens' && q.interaction.orders.length > 1),
  2,
)
const samples = [...selected.values()].map((q) => {
  const i = q.interaction
  const flags = violations(q, refs)
  if (q.section === 'Quant' && !verifyMath(q)) flags.push('Math key')
  const options = allOptions(q)
  const details = options.map((o) => ({
    choice: o.text,
    correct: q.answer.includes(o.id),
    rationale: o.why,
    temptation: o.tempting,
  }))
  const stimulus = q.passage || q.audio?.turns.join(' ') || q.stem
  const quote = q.explanation.match(/^“([^”]+)”/)
  if (
    quote &&
    ['daily', 'academic', 'talk', 'conversation', 'announcement', 'response'].includes(q.type) &&
    !stimulus.includes(quote[1])
  )
    flags.push('Evidence missing from stimulus')
  if (!ordinary(q) || flags.length) throw Error(q.id + ' ' + flags.join())
  return {
    id: q.id,
    version: q.version,
    type: q.type,
    level: levelOf(q),
    family: q.quality!.family,
    template: q.quality!.template,
    stimulus,
    question: q.stem,
    data: q.data?.values,
    choices: details,
    interaction: i.kind === 'tokens' || i.kind === 'words' ? i : i.kind,
    expected: grade(q).total ? display(q, q.answer) : q.model,
    explanation: q.explanation,
    method: q.fast,
    evidence: q.quality!.evidence,
    validation: q.quality!.validation,
    concerns: q.quality!.flags,
  }
})
fs.writeFileSync('docs/review-samples.json', JSON.stringify(samples, null, 2))
const table = (values: (string | number)[]) => '| ' + values.join(' | ') + ' |'
const lines = Object.entries(Object.groupBy(bank, (q) => [q.exam, q.section, q.topic].join(' / '))).map(
  ([k, items]) => {
    const a = items!
    return table([
      k,
      a.length,
      a.reduce((s, q) => s + q.slots, 0),
      a.filter(eligible).length,
      a.filter((q) => q.protected).length,
      a.filter((q) => selected.has(q.id)).length,
      [1, 2, 3, 4, 5].map((n) => a.filter((q) => levelOf(q) === n).length).join(' / '),
    ])
  },
)
const count = (key: (q: Q) => string) =>
  Object.entries(Object.groupBy(bank, key))
    .map(([k, v]) => k + ' ' + v!.length)
    .join(' · ')
const flags = Object.entries(
  Object.groupBy(
    bank.flatMap((q) => q.quality!.flags),
    (x) => x,
  ),
)
fs.writeFileSync(
  'EDUCATIONAL_QUALITY_REPORT.md',
  [
    '# Educational quality',
    '',
    'This run has ' +
      bank.length +
      ' screens, ' +
      bank.reduce((t, q) => t + q.slots, 0) +
      ' response opportunities and ' +
      bank.reduce((t, q) => t + grade(q).total, 0) +
      ' objective points. ' +
      bank.filter((q) => !grade(q).total).length +
      ' open tasks require review. ' +
      bank.filter(eligible).length +
      ' screens are mechanically eligible. Large arithmetic variants flagged for computational load remain skill practice. ' +
      bank.filter((q) => q.quality?.neighbor).length +
      ' are withheld for proximity. Protected forms are local practice benchmarks only.',
    '',
    'Validation evidence by screen · ' +
      count((q) => q.quality!.state) +
      '. No rejected record is admitted to the bank. The published run has zero critical rejections, quarantined, retired, independently reviewed or population-calibrated items. Local decisions live in the learner database and are excluded from these static counts.',
    '',
    table(['Exam / section / topic', 'Screens', 'Slots', 'Eligible', 'Reserved', 'Sampled', 'L1–5']),
    table(['---', '---:', '---:', '---:', '---:', '---:', '---']),
    ...lines,
    '',
    'See CONTENT_DIVERSITY_REPORT.md for task counts, generated variants, structural families, shared stimuli and option-position tests. Original text recombined by a compiler is counted as composed output. Exact independent authorship is unmeasured. Dictionary search and dynamically selected sense drills add zero screens to this inventory.',
    '',
    '## Review method',
    '',
    'The script shuffles the unprotected pool with seed 160126 and takes each skill, extra examples per Quant band, TC width and language task, plus alternate token orders. It checks ' +
      samples.length +
      ' samples for valid contracts, references, option keys and rationale, mathematical replay or applicable quoted TOEFL cues. See [structured sample pack](docs/review-samples.json). The sample is stratified for coverage, not prevalence. Automated checks cannot establish grammatical acceptability, semantic uniqueness, field difficulty or natural audio quality.',
    '',
    '## Review signals',
    '',
    ...flags.map(([f, a]) => '- ' + f + ' · ' + a!.length),
  ].join('\n'),
)
console.log(samples.length, 'review samples')
