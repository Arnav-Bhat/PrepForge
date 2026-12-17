import { allOptions, day, spec, strict, type Card, type Q, type Result, type Run } from '../domain'
function rational(raw: string) {
  const x = raw.trim()
  if (x.length > 70 || !/^[-+]?(?:\d+\/\d+|\d+(?:\.\d*)?|\.\d+)$/.test(x)) return
  const [a, b] = x.split('/')
  const p = BigInt(a.replace('.', '')),
    d = b ? BigInt(b) : 10n ** BigInt(a.split('.')[1]?.length ?? 0)
  if (d) return [p, d]
}
export function numeric(x: string, y: string) {
  const a = rational(x),
    b = rational(y)
  return !!a && !!b && a[0] * b[1] === b[0] * a[1]
}
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i])
export const hasAnswer = (v: string[] = []) => v.some((x) => x?.trim() && x !== '/')
export function responseState(q: Q, v: string[] = []) {
  if (!hasAnswer(v)) return 'Unanswered'
  const i = q.interaction
  const partial =
    i.kind === 'words' || i.kind === 'blanks'
      ? q.answer.some(
          (expected, j) => !v[j]?.trim() || (i.kind === 'words' && v[j].trim().length !== expected.length),
        )
      : i.kind === 'tokens'
        ? v.length < i.tokens.length
        : i.kind === 'fraction'
          ? v[0].split('/').filter(Boolean).length !== 2
          : q.type === 'equivalence' && v.length !== 2
  return partial ? 'Partial' : 'Answered'
}
const graders: Record<Q['interaction']['kind'], (q: Q, v: string[]) => number> = {
  single: (q, v) => +same(q.answer, v),
  sentence: (q, v) => +same(q.answer, v),
  qc: (q, v) => +same(q.answer, v),
  multi: (q, v) => +same([...q.answer].sort(), [...v].sort()),
  blanks: (q, v) => +same(q.answer, v),
  tokens: (q, v) => +(q.interaction.kind === 'tokens' && q.interaction.orders.some((o) => same(o, v))),
  words: (q, v) => q.answer.filter((x, i) => v[i]?.trim().toLowerCase() === x.toLowerCase()).length,
  numeric: (q, v) => +numeric(v[0] || '', q.answer[0]),
  fraction: (q, v) => +numeric(v[0] || '', q.answer[0]),
  record: () => 0,
  essay: () => 0,
}
export function grade(q: Q, v: string[] = []) {
  return {
    points: graders[q.interaction.kind](q, v),
    total: ['essay', 'record'].includes(q.interaction.kind) ? 0 : q.slots,
  }
}
export function transcript(reference: string, spoken: string) {
  const tokenize = (x: string) =>
    x
      .toLowerCase()
      .replace(/[’‘]/g, "'")
      .match(/[\p{L}\d]+(?:'[\p{L}\d]+)*/gu)
      ?.slice(0, 300) ?? []
  const a = tokenize(reference),
    b = tokenize(spoken)
  if (!b.length || !a.length) return
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => i + j),
  )
  a.forEach((x, i) =>
    b.forEach(
      (y, j) => (d[i + 1][j + 1] = Math.min(d[i][j] + Number(x !== y), 1 + d[i + 1][j], 1 + d[i][j + 1])),
    ),
  )
  let i = a.length,
    j = b.length
  const edits: { from?: number; to?: number }[] = []
  while (i || j) {
    if (i && j && a[i - 1] === b[j - 1]) {
      i--
      j--
    } else if (i && j && d[i][j] === 1 + d[i - 1][j - 1]) edits.push({ from: --i, to: --j })
    else if (j && d[i][j] === 1 + d[i][j - 1]) edits.push({ to: --j })
    else edits.push({ from: --i })
  }
  // Pair displaced occurrences once. Keep word edit distance independent of the grouping of feedback.
  edits.reverse()
  const changes: string[] = []
  const moves: string[] = []
  for (const e of edits) {
    const from = e.from
    if (from === undefined) continue
    const match = edits.find((x) => x.to !== undefined && x.to !== from && b[x.to] === a[from])
    if (match?.to === undefined) continue
    moves.push(a[from] + ' (' + (from + 1) + ' → ' + (match.to + 1) + ')')
    delete e.from
    delete match.to
  }
  if (moves.length) changes.push('Sequence error · expected → spoken position · ' + moves.join(', '))
  for (const { from, to } of edits) {
    if (from !== undefined && to !== undefined) changes.push('Substitution ' + a[from] + ' → ' + b[to])
    else if (from !== undefined) changes.push('Omission ' + a[from])
    else if (to !== undefined) changes.push('Insertion ' + b[to])
  }
  return {
    accuracy: Math.max(0, Math.round(100 * (1 - d[a.length][b.length] / a.length))),
    changes,
  }
}
export function diagnose(
  q: Q,
  v: string[],
  seconds: number,
  history: Result[],
  previous: string[][],
  timeout = false,
  assisted = false,
) {
  const { points, total } = grade(q, v),
    correct = points === total
  const wrong = allOptions(q).filter((o) => v.includes(o.id) && !q.answer.includes(o.id))
  const last = history
    .filter((a) => a.q.skill === q.skill && a.total && !a.assisted && hasAnswer(a.value))
    .slice(-5)
  const factors: string[] = []
  if (seconds < q.target * 0.35) factors.push('rushed')
  if (seconds > q.target * 2) factors.push('time_sink')
  if (!correct && previous.some((p) => grade(q, p).points === total)) factors.push('second_guessing')
  if (!correct && last.length === 5 && last.filter((a) => a.points === a.total).length < 3)
    factors.push('concept_gap')
  const cause = !total
    ? 'unassessed'
    : !hasAnswer(v)
      ? timeout
        ? 'timed_out'
        : 'omitted'
      : correct
        ? seconds > q.target
          ? 'inefficient'
          : assisted
            ? 'assisted'
            : 'independent'
        : wrong[0]?.trap ||
          factors[0] ||
          ({ tokens: 'word_order', words: 'spelling_error' } as Record<string, string>)[q.interaction.kind] ||
          'misread'
  const evidence = [
    Math.round(seconds) + 's spent against ' + q.target + 's target',
    ...wrong.map((o) => 'Selected “' + o.text + '” • ' + o.why),
  ]
  if (!correct)
    q.answer.forEach((x, i) => {
      if (q.interaction.kind === 'words' || q.interaction.kind === 'blanks') {
        if (x !== v[i])
          evidence.push('Blank ' + (i + 1) + ' needs ' + (allOptions(q).find((o) => o.id === x)?.text ?? x))
      } else if (q.interaction.kind === 'multi' && !v.includes(x))
        evidence.push('Missed ' + allOptions(q).find((o) => o.id === x)?.text)
    })
  return {
    cause,
    factors: correct ? factors.filter((x) => x === 'time_sink') : factors.filter((x) => x !== cause),
    evidence,
    why: wrong.map((o) => o.tempting).join(' '),
    follow: [] as string[],
    confidence: wrong.length ? 'Selected option' : 'Inferred from response',
  }
}
export function schedule(
  id: string,
  kind: Card['kind'],
  ref: string,
  old?: Card,
  score = 0,
  dimension = 'recall',
  today = day(),
): Card {
  const prev = old?.level || 0,
    level =
      score === 0 ? 0 : score === 1 ? Math.min(prev, 1) : old?.last === today ? prev : Math.min(4, prev + 1)
  return {
    id,
    kind,
    ref,
    list: old?.list,
    tier: old?.tier,
    log: [
      ...(old?.log ?? []).filter((event) => event.day !== today || event.dimension !== dimension),
      { day: today, dimension, score },
    ],
    first: old?.first ?? today,
    last: today,
    count: (old?.count ?? 0) + 1,
    lapses: (old?.lapses ?? 0) + Number(!score),
    level,
    dimensions: {
      ...old?.dimensions,
      [dimension]: score < 2 ? 0 : (old?.dimensions[dimension] || 0) + Number(old?.last !== today),
    },
    due: day([1, 1, 3, 7, 21][level], new Date(today + 'T12:00:00')),
  }
}
export function route(exam: Run['exam'], ratio: number) {
  const { greThresholds: g, toeflThreshold: t } = spec.estimates
  return exam === 'GRE'
    ? ratio < g[0]
      ? 'lower'
      : ratio < g[1]
        ? 'standard'
        : 'upper'
    : ratio < t
      ? 'lower'
      : 'upper'
}
export function remaining(r: Run, now: number) {
  return r.deadline ? Math.max(0, r.deadline - Math.max(r.updated, r.paused || now)) : Infinity
}
export function canBack(r: Run) {
  return !strict(r) || spec.modules[r.block].back
}
export { drills as followUps } from './coaching'
