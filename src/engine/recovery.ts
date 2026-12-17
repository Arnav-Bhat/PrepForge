import { day, type Exam, type Profile, type Q, type Run, type Result } from '../domain'
import { eligible, ordinary, requires, levelOf } from './skills'
import { intervention } from './coaching'
import { progression, mainMeasure, sections, type Sitting } from './scores'
import { hasAnswer } from './grading'

export const mixes = {
  Recovery: [10, 30, 35, 20, 5],
  Normal: [5, 15, 40, 30, 10],
  Advanced: [0, 5, 25, 45, 25],
}
export type Pace = keyof typeof mixes
// Weighted fair selection. Preserve existing rank within each level and whole testlets.
export function balanced<T extends { items: Q[] }>(
  pool: T[],
  weights: number[],
  accept: (g: T) => boolean,
  initial: Q[] = [],
) {
  if (
    weights.length !== 5 ||
    weights.some((n) => !Number.isFinite(n) || n < 0) ||
    weights.reduce((a, b) => a + b, 0) !== 100
  )
    throw Error('Expected five percentages totaling 100.')
  const bins = weights.map(() => [] as T[]),
    counts = weights.map(() => 0)
  for (const g of pool) bins[levelOf(g.items[0]) - 1].push(g)
  for (const bin of bins) bin.reverse()
  let used = 0
  function count(q: Q) {
    counts[levelOf(q) - 1]++
    used++
  }
  initial.forEach(count)
  while (true) {
    let choice = -1,
      best = -Infinity
    for (let i = 0; i < 5; i++) {
      const need = (weights[i] * (used + 1)) / 100 - counts[i]
      if (bins[i].length && need > best) {
        choice = i
        best = need
      }
    }
    if (choice < 0) break
    const group = bins[choice].pop()!
    if (accept(group)) group.items.forEach(count)
  }
}

const valid = (x: Result) =>
  x.first &&
  !x.assisted &&
  !x.hintLevel &&
  x.total > 0 &&
  x.coaching?.kind !== 'remediation' &&
  x.coaching?.kind !== 'guided'
export function adaptivePlan(exam: Exam, history: Result[], sittings: Sitting[], profile: Profile) {
  const rows = history.filter((x) => x.q.exam === exam).sort((a, b) => a.at - b.at)
  const clean = rows.filter(valid),
    recent = clean.slice(-60)
  const series = [mainMeasure(exam), ...sections(exam)].map((k) => ({
    name: k,
    trend: progression(sittings, k),
  }))
  const flat = series.find((x) => x.trend?.plateau)
  const latest = rows.findLast((x) => x.coaching?.recovery)
  const lastCycle = latest && rows.filter((a) => a.session === latest.session)
  const pending = latest?.coaching?.kind === 'remediation'
  const passed =
    !!lastCycle &&
    !pending &&
    lastCycle.every((x) => valid(x) && x.certainty !== 1 && hasAnswer(x.value)) &&
    lastCycle.reduce((s, x) => s + x.points, 0) >= 0.8 * lastCycle.reduce((s, x) => s + x.total, 0)
  const after = passed ? latest!.at : 0
  const plateau = flat && flat.trend!.latest.at > after ? flat.name : undefined
  const attempts = recent.filter((x) => x.at > after)
  const weak = Object.values(Object.groupBy(attempts, (x) => x.q.skill))
    .flatMap((group) => {
      const batch = group!.slice(-10),
        errors = batch.filter((x) => x.points < x.total)
      const plateauSkill = plateau && (plateau === mainMeasure(exam) || batch[0].q.section === plateau)
      if (
        !errors.length ||
        (!plateauSkill &&
          (new Set(errors.map((x) => x.session)).size < 2 ||
            errors.length < 3 ||
            errors.length / batch.length < 0.35))
      )
        return []
      const reasons = Object.entries(
        Object.groupBy(errors, (x) => x.diagnosis.correction || x.diagnosis.cause),
      ).sort(([, a], [, b]) => b!.length - a!.length)
      return [
        {
          sample: errors.at(-1)!,
          cause: reasons[0][0],
          count: reasons[0][1]!.length,
          priority: errors.length / batch.length + errors.length / 10 + Number(!!plateauSkill),
        },
      ]
    })
    .sort((a, b) => b.priority - a.priority)[0]
  const cycle = latest && !passed ? latest.coaching!.skill : undefined
  const skill = cycle || weak?.sample.q.skill
  const sample = cycle
    ? (rows.findLast((x) => x.q.skill === cycle && x.total > x.points) ?? latest)
    : weak?.sample
  const reason = cycle ? sample?.diagnosis.correction || sample?.diagnosis.cause : weak?.cause
  const hard = recent.filter((x) => levelOf(x.q) >= 4)
  const advanced =
    recent.length >= 20 &&
    hard.length >= 5 &&
    new Set(recent.map((x) => x.session)).size >= 3 &&
    recent.filter((x) => x.points === x.total && x.seconds <= 1.2 * x.q.target).length >=
      recent.length * 0.8 &&
    hard.filter((x) => x.points === x.total).length >= hard.length * 0.75
  const pace: Pace = skill || plateau ? 'Recovery' : advanced ? 'Advanced' : 'Normal'
  let due: string | undefined
  if (pending) {
    for (let i = 2; i <= 9; i++) {
      const date = day(i, new Date(latest.at))
      if (
        !profile.rest.includes(new Date(date + 'T12:00:00').getDay()) &&
        (!profile.dates[exam] || date < profile.dates[exam])
      ) {
        due = date
        break
      }
    }
  }
  return {
    exam,
    skill,
    pace,
    pending,
    due,
    passed,
    plateau,
    reason,
    count: !cycle ? weak?.count : undefined,
    lesson: sample?.q.lesson,
    tip: sample && reason ? intervention(reason, sample.q) : undefined,
  }
}
export type Adaptive = ReturnType<typeof adaptivePlan>
export function recoverySet(plan: Adaptive, bank: Q[], rows: Result[], runs: Run[]) {
  const { skill, pending, exam } = plan
  if (!skill) return []
  const used = new Set<string>()
  function remember(q: Q) {
    used.add(q.id)
    used.add(q.fingerprint)
    if (q.group) used.add(q.group)
    if (q.passage) used.add(q.passage)
    if (q.audio) used.add(q.audio.turns.join(' '))
  }
  for (const a of rows) remember(a.q)
  for (const r of runs) {
    const seen = new Set(r.events.filter((e) => e.kind === 'presented').map((e) => e.q))
    for (const q of r.pool) if (seen.has(q.id) || r.state === 'paused' || r.state === 'active') remember(q)
  }
  const section = rows.findLast((a) => a.q.exam === exam && a.q.skill === skill)?.q.section
  const groups = Object.values(
    Object.groupBy(
      bank.filter((q) => q.exam === exam && q.section === section),
      (q) => q.group || q.id,
    ),
  )
    .flatMap((group) => {
      const items = group!
      if (
        items.some(
          (q) =>
            !ordinary(q) ||
            !eligible(q) ||
            q.quality?.demonstration ||
            ['essay', 'record'].includes(q.interaction.kind) ||
            used.has(q.id) ||
            used.has(q.fingerprint) ||
            used.has(q.group || '') ||
            used.has(q.passage || '') ||
            used.has(q.audio?.turns.join(' ') || ''),
        )
      )
        return []
      if (!items.some((q) => q.skill === skill || (!pending && requires[skill]?.includes(q.skill)))) return []
      const own = items.find((q) => q.skill === skill)
      if (pending && !own) return []
      return [{ items, priority: own ? 0 : 1 }]
    })
    .sort((a, b) => a.priority - b.priority)
  const maxLevel = Math.max(
    0,
    ...groups.flatMap((g) => g.items.filter((q) => q.skill === skill).map(levelOf)),
  )
  const selected: Q[] = []
  const limit = pending ? 3 : 9
  balanced(groups, pending ? [0, 0, 40, 40, 20] : mixes.Recovery, (g) => {
    if (
      (pending && !g.items.some((q) => q.skill === skill && levelOf(q) >= Math.min(3, maxLevel))) ||
      selected.length >= limit ||
      g.items.some((q) => used.has(q.passage || '') || used.has(q.audio?.turns.join(' ') || ''))
    )
      return false
    selected.push(...g.items)
    g.items.forEach(remember)
    return true
  })
  return selected.some((q) => q.skill === skill) && (!pending || selected.length >= 2) ? selected : []
}
