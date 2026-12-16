import fs from 'node:fs'
import { Question, Lesson, allOptions, spec, unique, type Q } from '../src/domain'
import { grade } from '../src/engine/grading'
import { generate, verifyQuant } from '../src/engine/quant'
const dir = process.env.PREPFORGE_STAGE === 'yes' ? '.cache/staging/' : 'public/bank/',
  read = (k: string) => JSON.parse(fs.readFileSync(dir + k + '.json', 'utf8'))
const bank: Q[] = read('manifest').files.flatMap(read)
const lessons = Lesson.array().parse(read('lessons')),
  ids = new Set(lessons.map((l) => l.id))
const errors: string[] = [],
  warnings: string[] = [],
  seen = new Set<string>(),
  prompts = new Map<string, string>(),
  finger = new Set<string>(),
  groups = new Set<string>()
function check(value: unknown, text: string) {
  if (!value) errors.push(text)
}
for (const q of bank) {
  Question.parse(q)
  const i = q.interaction,
    options = allOptions(q)
  check(!seen.has(q.id) && !finger.has(q.fingerprint), q.id + ' duplicate fingerprint')
  seen.add(q.id)
  finger.add(q.fingerprint)
  if (q.group) groups.add(q.group)
  const canonical = [
    q.type,
    q.passage,
    q.audio?.turns,
    q.data?.values,
    q.stem,
    i.kind === 'tokens' ? q.explanation : '',
  ]
    .join(' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
  if (prompts.has(canonical)) errors.push(q.id + ' duplicate of ' + prompts.get(canonical))
  prompts.set(canonical, q.id)
  check(
    ids.has(q.lesson) && spec.order[q.exam].some((k) => spec.modules[k].types.includes(q.type)),
    q.id + ' missing lesson or invalid type',
  )
  check(!/\bTODO\b|fixme|placeholder|coming soon/i.test(q.explanation + ' ' + q.stem), q.id + ' draft')
  check(q.hints.length >= 3 && q.fast.length > 4, q.id + ' missing instruction')
  check(unique(options.map((x) => x.id)).length === options.length, q.id + ' repeated option ID')
  for (const group of i.kind === 'blanks' ? i.groups : [options])
    check(
      unique(group.map((x) => x.text.trim().toLowerCase())).length === group.length,
      q.id + ' repeated option',
    )
  if (options.length)
    check(
      q.answer.every((key) => options.some((o) => o.id === key)) &&
        options.every((o) => o.why.length >= 12 && o.tempting.length >= 12),
      q.id + ' option key/rationale',
    )
  if (i.kind === 'blanks')
    check(
      i.groups.length === q.answer.length &&
        i.groups.every(
          (g, j) => g.length === (i.groups.length === 1 ? 5 : 3) && g.some((x) => x.id === q.answer[j]),
        ),
      q.id + ' invalid blank',
    )
  if (q.type === 'equivalence') check(options.length === 6 && unique(q.answer).length === 2, q.id + ' pair')
  if (i.kind === 'words')
    check(
      q.slots === 10 &&
        q.answer.length === 10 &&
        q.stem.split('___').length === 11 &&
        q.answer.every((x, j) => q.explanation.includes(i.prefixes[j] + x)),
      q.id + ' completion evidence',
    )
  if (i.kind === 'tokens') {
    const set = i.tokens
      .map((t) => t.id)
      .sort()
      .join()
    check(
      i.orders.some((o) => o.join() === q.answer.join()) &&
        i.orders.every(
          (order) =>
            [...order].sort().join() === set &&
            q.explanation.includes(
              order.map((id) => i.tokens.find((t) => t.id === id)!.text).join(' ') + i.end,
            ),
        ),
      q.id + ' token constraints',
    )
  }
  if (q.section === 'Quant')
    check(
      verifyQuant(q) && q.fingerprint === generate(q.seed!, q.skill, q.difficulty).fingerprint,
      q.id + ' math',
    )
  if (['Listening', 'Speaking'].includes(q.section))
    check(q.audio?.turns.length && q.audio.seconds > 0, q.id + ' missing audio')
  if (q.type === 'comprehension' || q.type === 'academic' || q.type === 'daily')
    check(q.passage && q.group, q.id + ' missing text')
  const g = grade(q, q.answer)
  check(g.total ? q.answer.length && g.total === g.points : q.rubric && q.model, q.id + ' key or rubric')
}
const dictionary = JSON.parse(fs.readFileSync('public/dictionary/manifest.json', 'utf8'))
const forms = read('forms') as { id: string; exam: string; protected: boolean; overlap: number }[]
const quotas: [string, number, number, number][] = []
const measure = (name: string, types: string[], floor: number, target: number) =>
  quotas.push([
    name,
    bank.filter((q) => types.includes(q.type)).reduce((s, q) => s + q.slots, 0),
    floor,
    target,
  ])
measure('GRE Quant', ['single', 'numeric', 'fraction', 'data', 'multiple', 'comparison'], 5000, 5000)
measure('GRE Verbal', ['equivalence', 'completion', 'comprehension'], 600, 2500)
measure('GRE Issue', ['issue'], 50, 100)
measure('TOEFL Reading', ['words', 'daily', 'academic'], 500, 1000)
measure('TOEFL Listening', ['response', 'talk', 'conversation', 'announcement'], 500, 1000)
measure('Build a Sentence', ['build_sentence'], 1000, 1000)
measure('Repeat', ['repeat'], 500, 500)
measure('Email', ['email'], 100, 150)
measure('Discussion', ['discussion'], 100, 150)
measure('Interview', ['interview'], 100, 200)
quotas.push(
  ['Curriculum', dictionary.curriculum, 5000, 10000],
  ['GRE priority', dictionary.gre, 3000, 5000],
  ['TOEFL priority', dictionary.toefl, 2000, 3000],
  ['Reference entries', dictionary.entries, dictionary.entries, 150000],
)
for (const e of ['GRE', 'TOEFL'])
  quotas.push(
    [e + ' forms', forms.filter((f) => f.exam === e).length, 20, 20],
    [
      e + ' protected',
      forms.filter((f) => f.exam === e && f.protected).length,
      e === 'GRE' ? 2 : 1,
      e === 'GRE' ? 2 : 1,
    ],
  )
for (const [name, n, floor, target] of quotas) {
  check(n >= floor, name + ' below numerical floor')
  if (n < target) warnings.push(name + ' target gap ' + (target - n))
}
const count = (k: keyof Q) =>
  Object.entries(Object.groupBy(bank, (q) => String(q[k])))
    .map(([v, a]) => v + ' ' + a!.length)
    .join(' · ')
const coverage = [
  '# Measured inventory',
  'Counts represent materialized records after structural validation. Semantic diversity and benchmark suitability remain separate review gates.',
  '| Category | Actual | Floor | Target | Numerical gap |',
  '|---|---:|---:|---:|---:|',
  ...quotas.map(([name, n, f, t]) => '| ' + [name, n, f, t, Math.max(0, t - n)].join(' | ') + ' |'),
  '',
  'Reading and Listening stretch goals are 1,500 each. The distinct passage, reasoning and prompt counts below describe the component types used. The reference target is approximate and the floor uses all imported entries. The priority overlap is ' +
    dictionary.overlap +
    '.',
  '',
  '| Task | Screens | Slots | Objective points | Testlets | Reserved screens |',
  '|---|---:|---:|---:|---:|---:|',
  ...Object.entries(Object.groupBy(bank, (q) => q.type)).map(([t, qs]) => {
    const a = qs!
    return (
      '| ' +
      [
        t,
        a.length,
        a.reduce((s, q) => s + q.slots, 0),
        a.reduce((s, q) => s + grade(q).total, 0),
        unique(a.flatMap((q) => (q.group ? [q.group] : []))).length,
        a.filter((q) => q.protected).length,
      ].join(' | ') +
      ' |'
    )
  }),
  '',
  '## Editorial limits',
  'The counts above are distinct outputs, not independently authored concepts. No human review or calibrated difficulty is claimed. A large fraction of semantic outputs reuse discourse frames. They must not be interpreted as independent evidence of exam readiness. See the audit for source diversity.',
]
fs.writeFileSync('CONTENT_COVERAGE.md', coverage.join('\n'))
warnings.push(
  'Human semantic review outstanding. Repeated structures across generated contexts and recurring distractor patterns.',
  'Review estimated instructional difficulty and TOEFL timing approximations before release.',
)
const report = [
  '# Content validation',
  '',
  errors.length + ' structural errors. ' + warnings.length + ' warnings.',
  ...errors,
  ...warnings,
  '',
  bank.length + ' screens · ' + groups.size + ' grouped testlets · ' + lessons.length + ' lessons',
  'Legacy generator parameter • ' + count('difficulty'),
  'Legacy source flags • ' + count('status'),
  'Topics • ' + count('topic'),
  '',
  '[Coverage](CONTENT_COVERAGE.md)',
  '',
  ...['GRE', 'TOEFL'].map(
    (e) =>
      e +
      ' overlap with earlier manifests in generation order, across all branches • ' +
      forms
        .filter((f) => f.exam === e)
        .map((f) => f.overlap)
        .join(', '),
  ),
]
fs.writeFileSync('CONTENT_REPORT.md', report.join('\n\n'))
console.log(report.slice(0, 10))
if (errors.length) process.exitCode = 1
