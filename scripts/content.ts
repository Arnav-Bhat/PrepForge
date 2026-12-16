import { improveIssues } from './issues'
import { annotate } from './annotate'
import { gre, rows } from './semantic'
import { toefl } from './toefl'
import fs from 'node:fs'
import { families, generate, verifyQuant } from '../src/engine/quant'
import { Question, type Q, type Guide, label } from '../src/domain'
const args = process.argv.slice(2),
  arg = (key: string) => {
    const i = args.indexOf('--' + key)
    return i < 0 ? '' : args[i + 1]
  }
const sample = args.includes('--sample'),
  seed = Number(arg('seed') || 20261216)
const targeted = !!(
  arg('exam') ||
  arg('section') ||
  arg('type') ||
  arg('topic') ||
  arg('difficulty') ||
  arg('n')
)
const root = arg('output') || (sample ? 'content/review' : targeted ? 'content/generated' : 'public/bank')
fs.mkdirSync(root, { recursive: true })
fs.mkdirSync('.cache', { recursive: true })
const checkpointPath = '.cache/quant-checkpoint.json'
const write = (name: string, d: unknown) => fs.writeFileSync(root + '/' + name + '.json', JSON.stringify(d))
if (arg('exam') && !['gre', 'toefl'].includes(arg('exam').toLowerCase())) throw Error('Unknown exam')
if (!Number.isSafeInteger(seed) || seed < 0) throw Error('Use a nonnegative integer seed')
if (targeted && !sample && (arg('exam') === 'toefl' || (arg('section') && arg('section') !== 'quant'))) {
  const pool = arg('exam') === 'gre' ? gre() : toefl()
  const filtered = pool.filter(
    (q) =>
      (!arg('section') || q.section.toLowerCase() === arg('section')) &&
      (!arg('type') || q.type === arg('type')) &&
      (!arg('difficulty') || q.difficulty === Number(arg('difficulty'))) &&
      (!arg('topic') || q.skill === arg('topic')),
  )
  if (!filtered.length || filtered.length < Number(arg('n'))) throw Error('Insufficient matching material')
  const selected = filtered.slice(0, Number(arg('n') || filtered.length))
  write('selection', selected)
  console.log('Saved', selected.length, 'items', root)
  process.exit(0)
}
const quant: Q[] = [],
  seen = new Set<string>(),
  skills = arg('topic') ? [arg('topic')] : families
const standard = !targeted && !sample && seed === 20261216
const count = Number(arg('n') || (sample ? 20 : 7000 + (standard ? 48 * (families.length - 49) : 0)))
if (standard) {
  const previous: [string, number, number][] = JSON.parse(fs.readFileSync('content/quant-seeds.json', 'utf8'))
  function include(q: Q) {
    if (seen.has(q.fingerprint)) return false
    if (!verifyQuant(q)) throw Error('Check ' + q.id)
    seen.add(q.fingerprint)
    quant.push(Question.parse(q))
    return true
  }
  for (const [skill, s, d] of previous)
    if (!include(generate(s, skill, d))) throw Error('Merged V2 seed ' + skill + ' ' + s)
  for (const skill of families.slice(49)) {
    let left = 48
    for (let j = 0; left && j < 1200; j++) if (include(generate(seed + j, skill, 1 + (j % 3)))) left--
    if (left) throw Error('Insufficient distinct variants for ' + skill)
  }
}
if (!Number.isInteger(count) || count <= 0 || count > 50000) throw Error('Invalid batch size')
if (!standard && args.includes('--resume') && fs.existsSync(checkpointPath)) {
  const checkpoint = JSON.parse(fs.readFileSync(checkpointPath, 'utf8'))
  if (checkpoint.key !== JSON.stringify([seed, count, skills, arg('difficulty'), arg('type')]))
    throw Error('Checkpoint parameters do not match.')
  for (const item of Question.array().parse(checkpoint.questions)) {
    if (!verifyQuant(item)) throw Error('Checkpoint invalid')
    quant.push(item)
    seen.add(item.fingerprint)
  }
}
for (let i = 0; quant.length < count && i < count * 30; i++) {
  const skill = skills[i % skills.length],
    j = Math.floor(i / skills.length),
    level = Number(arg('difficulty') || [1, 2, 3, 2, 1, 3, 2, 1, 2, 3][j % 10])
  const q = generate(seed + j, skill, level)
  if (seen.has(q.fingerprint) || (arg('type') && arg('type') !== q.type)) continue
  if (!verifyQuant(q)) throw Error('Invalid ' + q.id)
  seen.add(q.fingerprint)
  quant.push(Question.parse(q))
  if (quant.length % 1000 === 0 && quant.length < count)
    fs.writeFileSync(
      checkpointPath,
      JSON.stringify({
        key: JSON.stringify([seed, count, skills, arg('difficulty'), arg('type')]),
        questions: quant,
      }),
    )
}
if (quant.length < count) throw Error('Distinct parameter pool exhausted at ' + quant.length)
const quantTeaching = Object.fromEntries(
  rows('quant-lessons').map(([key, explain, pitfall]) => [key, { explain, pitfall }]),
)
const lessons: Guide[] = skills
  .filter((skill) => quant.some((q) => q.skill === skill))
  .map((skill, i) => {
    const a = quant.filter((q) => q.skill === skill),
      q = a[0]
    return {
      id: skill,
      title: label(skill),
      exam: 'GRE',
      section: 'Quant',
      prerequisite:
        i && a.length && quant.find((x) => x.skill === skills[i - 1])?.topic === q.topic ? skills[i - 1] : '',
      concept: quantTeaching[skill].explain,
      method: q.fast,
      pitfall: quantTeaching[skill].pitfall,
      examples: a.slice(0, 2).map((x) =>
        [
          x.passage,
          x.data?.values.join(', '),
          x.stem,
          x.explanation,
          'options' in x.interaction
            ? x.interaction.options
                .filter((o) => x.answer.includes(o.id))
                .map((o) => o.text)
                .join(', ')
            : x.answer.join(),
        ]
          .filter(Boolean)
          .join(' '),
      ),
      duration: 6,
    }
  })
const files = ['quant'],
  counts: Record<string, number> = { quant: quant.length }
if (sample || targeted) write('quant', quant)
if (!sample && !targeted) {
  const other = [...gre(), ...toefl()]
  for (const [skill, title, concept, method, pitfall] of rows('guides')) {
    const qs = other.filter((q) => q.skill === skill),
      q = qs[0]
    lessons.push({
      id: skill,
      title,
      concept,
      method,
      pitfall,
      section: q.section,
      exam: q.exam,
      duration: 8,
      prerequisite: '',
      examples: qs
        .slice(0, 2)
        .map((x) =>
          [x.passage, x.audio?.turns.join(' '), x.stem, x.explanation, x.model].filter(Boolean).join(' '),
        ),
    })
  }
  improveIssues(other)
  annotate([...quant, ...other], lessons)
  write('quant', quant)
  for (const exam of ['gre', 'toefl']) {
    const qs = other.filter((q) => q.exam.toLowerCase() === exam)
    write(exam, qs)
    files.push(exam)
    counts[exam] = qs.length
  }
}
write('confusables', rows('confusables'))
write('strategy', rows('strategy'))
write('essays', rows('essays'))
write('lessons', lessons)
write('manifest', { version: '3.0.0', seed, files, counts })
console.log({ seed, variants: quant.length, families: skills.length })
