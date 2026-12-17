import { z } from 'zod'
import cfg from './config/exam_specs.json'
import traps from './config/taxonomy.json'
const s = z.string(),
  n = z.number(),
  strings = s.array(),
  id = s.min(1),
  exam = z.enum(['GRE', 'TOEFL']),
  dict = <T extends z.ZodType>(t: T) => z.record(s, t)
const moduleSchema = z.object({
  section: id,
  slots: n.positive(),
  seconds: n.positive(),
  back: z.boolean(),
  calculator: z.boolean(),
  types: strings,
  replays: n.nonnegative(),
})
export const spec = { ...cfg, modules: dict(moduleSchema).parse(cfg.modules) }
for (const order of Object.values(cfg.order)) for (const key of order) moduleSchema.parse(spec.modules[key])
export type Exam = z.infer<typeof exam>
export const Option = z.object({ id, text: id, trap: z.enum(traps), why: id, tempting: id })
export type Opt = z.infer<typeof Option>
const interaction = z.discriminatedUnion('kind', [
  z.object({ kind: z.enum(['single', 'multi', 'sentence', 'qc']), options: Option.array().min(2) }),
  z.object({ kind: z.literal('blanks'), groups: Option.array().array().min(1) }),
  z.object({ kind: z.literal('words'), prefixes: strings.length(10) }),
  z.object({ kind: z.enum(['numeric', 'fraction', 'essay', 'record']) }),
  z.object({
    kind: z.literal('tokens'),
    tokens: z.array(z.object({ id, text: id })),
    orders: strings.array().min(1),
    end: id,
  }),
])
export const AudioClip = z.object({ id, turns: strings, rate: n, seconds: n, voices: strings })
const level = n.int().min(1).max(5)
export const Quality = z
  .object({
    subtopic: id,
    secondary: strings,
    prerequisites: strings,
    family: id,
    template: id,
    cluster: id,
    author: level.optional(),
    level,
    evidence: strings,
    steps: n.int().positive(),
    complexity: id,
    validation: strings,
    flags: strings,
    eligible: z.boolean(),
    reserved: z.boolean().optional(),
    neighbor: s.optional(),
    demonstration: z.boolean().optional(),
    state: z.enum([
      'draft',
      'structurally validated',
      'automatically checked',
      'editorially reviewed',
      'empirically calibrated',
      'quarantined',
      'retired',
    ]),
    reviewEvidence: s.optional(),
    calibrationStudy: s.optional(),
    license: id,
    generator: id,
    alternative: s.optional(),
    misconception: s.optional(),
    strategy: s.optional(),
  })
  .refine((x) => x.state !== 'editorially reviewed' || !!x.reviewEvidence?.trim())
  .refine((x) => x.state !== 'empirically calibrated' || !!x.calibrationStudy?.trim())
export const Decision = z.object({
  id,
  qid: id,
  version: id,
  at: n,
  reviewer: s.trim().min(1).max(80).optional(),
  action: z.enum(['hold', 'clear', 'flag', 'reviewed']),
  reason: s.trim().min(4).max(2000),
})
export const Question = z.object({
  id,
  version: id,
  exam,
  section: id,
  type: id,
  difficulty: n.int().min(1).max(3),
  b: n.min(-3).max(3),
  topic: id,
  skill: id,
  stem: id,
  interaction,
  answer: strings,
  slots: n.positive(),
  explanation: id,
  fast: id,
  hints: strings,
  target: n.positive(),
  lesson: id,
  group: s.optional(),
  passage: s.optional(),
  audio: AudioClip.optional(),
  data: z.object({ kind: s, values: n.array() }).optional(),
  seed: n.optional(),
  params: n.array().optional(),
  fingerprint: id,
  source: id,
  status: z.enum(['authored', 'machine', 'approved', 'skill']),
  rubric: strings.optional(),
  model: s.optional(),
  protected: s.optional(),
  quality: Quality.optional(),
})
export type Q = z.infer<typeof Question>
export const Lesson = z.object({
  id,
  exam,
  section: id,
  title: id,
  concept: id,
  method: id,
  pitfall: id,
  prerequisite: s,
  exampleIds: strings.optional(),
  examples: strings,
  duration: n,
})
export type Guide = z.infer<typeof Lesson>
export const TestForm = z.object({
  id,
  exam,
  seed: n,
  protected: z.boolean(),
  blocks: dict(dict(strings)),
  overlap: n,
})
export type Form = z.infer<typeof TestForm>
export const Benchmark = z
  .object({
    id,
    exam,
    date: s.regex(/^\d{4}-\d{2}-\d{2}$/),
    measure: z.enum(['Quant', 'Verbal', 'Writing', 'Overall', 'Listening', 'Reading', 'Speaking']),
    score: n,
  })
  .refine((x) =>
    x.exam === 'GRE'
      ? x.measure === 'Writing'
        ? x.score >= 0 && x.score <= 6 && Number.isInteger(x.score * 2)
        : ['Quant', 'Verbal'].includes(x.measure) &&
          Number.isInteger(x.score) &&
          x.score >= 130 &&
          x.score <= 170
      : !['Verbal', 'Quant'].includes(x.measure) &&
        x.score >= 1 &&
        x.score <= 6 &&
        Number.isInteger(x.score * 2),
  )
export const Settings = z.object({
  id,
  name: s,
  exam,
  theme: z.enum(['light', 'dark']),
  minutes: n.positive(),
  max: n.positive(),
  dates: dict(s),
  targets: dict(s),
  confidence: dict(s),
  benchmarks: Benchmark.array().optional(),
  rest: n.array(),
  quota: n,
  ready: z.boolean(),
  mixed: z.boolean(),
  intensity: n,
})
export type Profile = z.infer<typeof Settings>
export const defaults: Profile = {
  id: 'me',
  name: '',
  exam: 'GRE',
  theme: 'light',
  minutes: 60,
  max: 120,
  dates: {},
  targets: {},
  confidence: {},
  rest: [0],
  quota: 10,
  ready: false,
  mixed: false,
  intensity: 1,
}
export const Event = z.object({ at: n, kind: id, q: id, value: strings.optional() })
const certainty = z.union([z.literal(1), z.literal(2), z.literal(3)])
const coaching = z.object({
  recovery: z.boolean().optional(),
  kind: z.enum(['diagnostic', 'guided', 'independent', 'checkpoint', 'revision', 'remediation']),
  skill: id,
  origin: s.optional(),
})
export const Session = z.object({
  id,
  exam,
  title: id,
  mode: z.enum(['practice', 'quiz', 'section', 'mock', 'daily']),
  state: z.enum(['instructions', 'active', 'paused', 'completed', 'abandoned', 'failure']),
  started: n,
  updated: n,
  revision: n,
  block: s,
  order: strings,
  form: TestForm.optional(),
  pool: Question.array(),
  ids: strings,
  pos: n,
  seconds: n,
  deadline: n,
  paused: n,
  pauseTotal: n,
  entered: n,
  time: dict(n),
  answers: dict(strings),
  flags: strings,
  hints: dict(n),
  coaching: coaching.optional(),
  certainty: dict(certainty).optional(),
  events: Event.array(),
  audio: dict(s),
  audioEnd: n,
  notes: dict(s),
  completed: strings,
  route: dict(s),
  checked: strings,
  hidden: z.boolean(),
})
export type Run = z.infer<typeof Session>
export const Diagnosis = z.object({
  cause: id,
  factors: strings,
  evidence: strings,
  why: s,
  follow: strings,
  confidence: s,
  alternatives: strings.optional(),
  intervention: s.optional(),
  skills: strings.optional(),
  correction: s.optional(),
})
export const Attempt = z.object({
  id,
  session: id,
  at: n,
  q: Question,
  value: strings,
  points: n,
  total: n,
  seconds: n,
  assisted: z.boolean(),
  hintLevel: n.optional(),
  coaching: coaching.optional(),
  certainty: certainty.optional(),
  first: z.boolean(),
  diagnosis: Diagnosis,
  flag: z.boolean(),
  changed: n,
  self: n.optional(),
  checkedCriteria: strings.optional(),
  transcript: s.optional(),
  timeout: z.boolean(),
})
export type Result = z.infer<typeof Attempt>
export const SRS = z.object({
  id,
  kind: z.enum(['word', 'mistake']),
  due: id,
  level: n,
  count: n,
  lapses: n,
  last: s,
  first: s,
  ref: s,
  dimensions: dict(n),
  list: s.optional(),
  tier: n.optional(),
  log: z.array(z.object({ day: s, dimension: id, score: n.min(0).max(3) })).optional(),
})
export type Card = z.infer<typeof SRS>
export const Task = z.object({
  id,
  date: id,
  exam,
  title: id,
  minutes: n,
  done: z.boolean(),
  skip: z.boolean(),
  link: z.string().regex(/^\/(daily|quiz|mocks|sectional)(\?minutes=\d+)?$/),
  ids: strings,
})
export type Plan = z.infer<typeof Task>
export const Note = z.object({ id, text: s, saved: z.boolean() })
const packRelease = z.strictObject({
  id: id.max(160),
  version: id.max(80),
  license: s.trim().min(1).max(4000),
  manifest: z
    .strictObject({
      format: z.literal(1),
      compatibility: id.max(80),
      provenance: s.trim().min(1).max(4000),
      questionIds: id.array().min(1).max(10000),
    })
    .optional(),
  questions: Question.array().min(1).max(10000),
})
export const ContentPack = packRelease.extend({ previous: packRelease.optional() })
export const Sense = z.object({
  synset: s.optional(),
  id,
  definition: id,
  examples: strings,
  synonyms: strings,
  antonyms: strings,
  broader: strings,
  narrower: strings,
})
export const Entry = z.object({
  id,
  lemma: id,
  key: id,
  pos: id,
  senses: Sense.array().min(1),
  tier: n,
  gre: z.boolean(),
  toefl: z.boolean(),
  rank: n,
})
export type Word = z.infer<typeof Entry>
export const uid = () => crypto.randomUUID()
export function shuffle<T>(values: T[], seed: number) {
  const a = [...values]
  for (let i = a.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const j = Math.floor((seed / 4294967296) * (i + 1))
    ;[a[j], a[i]] = [a[i], a[j]]
  }
  return a
}
export const unique = <T>(a: T[]) => [...new Set(a)]
export const label = (v: string) => v.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase())
export const strict = (r: Run) => r.mode === 'mock' || r.mode === 'section'
export const day = (offset = 0, from = new Date()) => {
  const d = new Date(from)
  d.setDate(d.getDate() + offset)
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export const current = (r: Run) => r.pool.find((q) => q.id === r.ids[r.pos])!
export const allOptions = (q: Q) =>
  'options' in q.interaction
    ? q.interaction.options
    : 'groups' in q.interaction
      ? q.interaction.groups.flat()
      : []
export const display = (q: Q, v: string[]) =>
  v
    .map(
      (x) =>
        allOptions(q).find((o) => o.id === x)?.text ??
        (q.interaction.kind === 'tokens' ? q.interaction.tokens.find((t) => t.id === x)?.text : x) ??
        x,
    )
    .join(q.interaction.kind === 'tokens' ? ' ' : ' · ') || 'No response'
