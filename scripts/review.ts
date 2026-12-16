import fs from 'node:fs'
import { z } from 'zod'
import { provider, type Service } from '../src/providers/ai'
import { Question, type Q, allOptions, unique } from '../src/domain'
import { verifyQuant } from '../src/engine/quant'
import { grade } from '../src/engine/grading'
const args = process.argv.slice(2),
  arg = (k: string) => (args.includes('--' + k) ? args[args.indexOf('--' + k) + 1] : '')
const root = 'content/review/'
fs.mkdirSync(root, { recursive: true })
const service = z.enum(['OpenAI', 'Anthropic', 'Disabled']).parse(arg('provider') || 'Disabled') as Service
const reader = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'))
const known: Q[] = ['quant', 'gre', 'toefl'].flatMap((k) => reader('public/bank/' + k + '.json'))
const model = process.env.PREPFORGE_MODEL || ''
const file = arg('file'),
  approve = arg('approve') === 'yes' && !!arg('reason')?.trim()
let candidates: Q[] = []
if (file) candidates = Question.array().parse(reader(file))
else {
  const exam = arg('exam').toUpperCase(),
    section = arg('section'),
    type = arg('type'),
    topic = arg('topic'),
    n = Number(arg('n') || 1)
  const example = known.find(
    (q) =>
      q.exam === exam &&
      q.section.toLowerCase() === section &&
      q.type === type &&
      [q.skill, q.topic].includes(topic),
  )
  if (!example || !Number.isInteger(n) || n > 10 || n < 1)
    throw Error('Supply supported exam, section, type, topic and batch of 1–10.')
  const llm = provider(
    service,
    model,
    process.env[service === 'OpenAI' ? 'OPENAI_API_KEY' : 'ANTHROPIC_API_KEY'] || '',
  )
  candidates = (
    await llm.generateQuestions(JSON.stringify({ exam, section, type, topic, n, lesson: example.lesson }))
  ).questions
  if (
    candidates.some(
      (q) =>
        q.exam !== exam ||
        q.type !== type ||
        q.section.toLowerCase() !== section ||
        q.skill !== example.skill,
    )
  )
    throw Error('Candidate outside requested scope.')
}
const words = (q: Q) => new Set((q.stem + ' ' + (q.passage ?? '')).toLowerCase().match(/[a-z0-9]+/g) ?? [])
const accepted: Q[] = [],
  rejected: { id: string; reason: string }[] = []
for (const q of candidates) {
  const options = allOptions(q),
    tokens = words(q)
  const reason = known.concat(accepted).some((x) => {
    if (x.id === q.id || x.fingerprint === q.fingerprint) return true
    if (x.type !== q.type) return false
    const b = words(x)
    return (
      [...tokens].filter((k) => b.has(k)).length /
        Math.max(1, tokens.size + b.size - [...tokens].filter((k) => b.has(k)).length) >
      0.85
    )
  })
    ? 'near-duplicate'
    : !known.some((x) => x.lesson === q.lesson && x.type === q.type)
      ? 'lesson mismatch'
      : options.length &&
          (unique(options.map((o) => o.text)).length !== options.length ||
            !q.answer.every((k) => options.some((o) => o.id === k)))
        ? 'invalid options'
        : grade(q, q.answer).points !== grade(q).total
          ? 'key mismatch'
          : q.section === 'Quant' && !verifyQuant(q)
            ? 'math invariant'
            : ''
  if (reason) rejected.push({ id: q.id, reason })
  else accepted.push({ ...q, status: 'skill', protected: undefined, quality: undefined })
}
const name = root + Date.now(),
  status = approve && file ? 'locally accepted for skill practice' : 'pending review'
fs.writeFileSync(name + '.json', JSON.stringify(accepted))
fs.writeFileSync(
  name + '.report.json',
  JSON.stringify({ status, reason: arg('reason'), accepted: accepted.map((q) => q.id), rejected }),
)
if (approve && file && accepted.length)
  fs.writeFileSync(
    name + '.pack.json',
    JSON.stringify({
      id: name.slice(root.length),
      version: '1.0.0',
      license: 'Local personal review',
      questions: accepted,
    }),
  )
console.log({ name, status, accepted: accepted.length, rejected: rejected.length })
