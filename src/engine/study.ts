import {
  day,
  shuffle,
  spec,
  unique,
  type Profile,
  type Result,
  type Q,
  type Plan,
  type Card,
  type Exam,
} from '../domain'
import { ordinary, eligible } from './skills'
export const firsts = (a: Result[]) => a.filter((x) => x.total && x.first && !x.assisted)
export function summary(rows: Result[]) {
  const a = rows.filter((x) => x.total > 0),
    seconds = a.map((x) => x.seconds).sort((a, b) => a - b)
  return {
    n: a.length,
    total: a.reduce((s, x) => s + x.total, 0),
    points: a.reduce((s, x) => s + x.points, 0),
    median: seconds.length
      ? (seconds[Math.floor((a.length - 1) / 2)] + seconds[Math.floor(a.length / 2)]) / 2
      : 0,
    avg: seconds.length ? seconds.reduce((s, t) => s + t, 0) / seconds.length : 0,
    pace: a.length ? a.reduce((s, x) => s + x.seconds / x.q.target, 0) / a.length : 1,
  }
}
export function weakest(a: Result[]) {
  return Object.entries(Object.groupBy(firsts(a), (x) => x.q.skill))
    .map(([skill, items]) => ({ skill, ...summary(items!) }))
    .filter((x) => x.n >= 3)
    .sort((x, y) => x.points / x.total - y.points / y.total || y.pace - x.pace)
}
export function stage(p: Profile, a: Result[], exam: Exam, date: string) {
  const personal = firsts(a.filter((x) => x.q.exam === exam)),
    s = summary(personal),
    days = (Date.parse(p.dates[exam]) - Date.parse(date)) / 86400000
  return days <= 14 || (s.n > 150 && s.points / s.total > 0.8 && s.pace <= 1)
    ? 'Exam readiness'
    : days <= 45 || s.n > 75
      ? 'Timed practice'
      : s.n > 15
        ? 'Skill building'
        : 'Foundations'
}
export function plan(p: Profile, a: Result[], old: Plan[], today = day()) {
  const out = old.filter((x) => x.date < today || x.done || x.skip || x.id.slice(0, 10) !== x.date)
  for (let i = 0; i < 28; i++) {
    const date = day(i, new Date(today + 'T12:00:00')),
      d = new Date(date + 'T12:00:00').getDay()
    if (p.rest.includes(d) || out.some((x) => x.date === date || x.id.startsWith(date))) continue
    const exam = p.mixed && i % 2 ? (p.exam === 'GRE' ? 'TOEFL' : 'GRE') : p.exam,
      phase = stage(p, a, exam, date),
      weak = weakest(a.filter((x) => x.q.exam === exam))[0],
      minutes = Math.floor(Math.min(p.minutes, p.max) * p.intensity),
      quiz = d === 6 || (phase === 'Exam readiness' && d === 3)
    out.push({
      id: date + '-' + exam,
      date,
      exam,
      title: phase + ' · ' + (quiz ? 'Timed quiz' : weak?.skill || 'Balanced study'),
      minutes,
      link: quiz ? '/quiz' : '/daily?minutes=' + minutes,
      skip: false,
      done: false,
      ids: [],
    })
  }
  return out.sort((x, y) => x.date.localeCompare(y.date))
}
export function daily(
  minutes: number,
  focus: string,
  bank: Q[],
  history: Result[],
  cards: Card[],
  date = day(),
) {
  const a = history.filter((x) => focus === 'Mixed' || x.q.exam === focus),
    weak = weakest(a)[0],
    seen = new Set(history.map((x) => x.q.id)),
    due = cards.filter((c) => c.due <= date)
  const wordMinutes = Math.min(Math.floor(minutes / 3), Math.ceil(minutes * 0.16)),
    words = due.filter((c) => c.kind === 'word').slice(0, wordMinutes * 2)
  const dueIds = new Set(due.map((c) => c.id)),
    pace = Math.min(1.6, Math.max(1, summary(firsts(a).slice(-20)).pace))
  const pool = bank.filter(
    (q) =>
      ordinary(q) &&
      eligible(q) &&
      (focus === 'Mixed' || q.exam === focus) &&
      !q.audio &&
      q.interaction.kind !== 'essay',
  )
  const level = !weak || weak.points / weak.total < 0.6 ? 1 : weak.pace < 1 && weak.n >= 5 ? 3 : 2
  const score = (q: Q) =>
    dueIds.has('mistake:' + q.id)
      ? -100
      : seen.has(q.id)
        ? 10
        : (q.skill === weak?.skill ? -3 : 0) + Math.abs(level - q.difficulty)
  const groups = shuffle(
    Object.values(Object.groupBy(pool, (q) => q.group || q.id)).map((g) => g!),
    Number(date.replaceAll('-', '')) + minutes,
  ).sort((a, b) => Math.min(...a.map(score)) - Math.min(...b.map(score)))
  const selected: Q[] = [],
    lessonMinutes = Math.min(8, Math.floor(minutes * 0.2))
  let budget = (minutes - wordMinutes - lessonMinutes) * 60
  for (const g of groups) {
    const cost = Math.ceil(g.reduce((s, q) => s + q.target, 0) * pace)
    if (cost > budget || (selected.length > 2 && selected.slice(-2).every((x) => x.skill === g[0].skill)))
      continue
    budget -= cost
    selected.push(...g)
    if (budget < 30) break
  }
  return {
    items: selected,
    lesson: selected[0]?.lesson,
    words,
    wordMinutes,
    lessonMinutes,
    used: minutes - budget / 60,
    seconds: (minutes - lessonMinutes - wordMinutes) * 60 - budget,
  }
}
export function estimate(a: Result[], exam: Exam, section: string) {
  const rows = a.filter((x) => x.q.exam === exam && x.q.section === section),
    s = spec.estimates
  const open = rows.filter((x) => !x.total && x.self !== undefined),
    objective = firsts(rows),
    gre = exam === 'GRE',
    n = objective.length
  if (section === 'Speaking' || section === 'Writing') {
    const needed = gre ? 1 : section === 'Writing' ? 2 : 11
    if (
      open.length < needed ||
      rows.some((x) => !x.total && x.self === undefined) ||
      (!gre && section === 'Writing' && n < 10)
    )
      return
    const value = Math.round((2 * open.reduce((t, x) => t + x.self!, 0)) / open.length) / 2
    return { n: open.length, value, low: value, high: value, self: true }
  }
  if (n < s.minimum) return
  // One independent binary observation per stimulus group. A multi-blank screen must be wholly correct.
  const used = new Set<string>()
  const items = objective.filter((x) => {
    const key = x.q.group || x.q.fingerprint
    if (used.has(key)) return false
    used.add(key)
    return true
  })
  const m = items.length
  if (m < s.minimum) return
  const p = items.filter((a) => a.points === a.total).length / m,
    z = 1.96,
    den = 1 + (z * z) / m
  const center = (p + (z * z) / (2 * m)) / den
  const half = (z * Math.sqrt((p * (1 - p)) / m + (z * z) / (4 * m * m))) / den
  return {
    n: m,
    value: Math.round(p * 100),
    low: Math.max(0, Math.floor(100 * (center - half))),
    high: Math.min(100, Math.ceil(100 * (center + half))),
    self: false,
  }
}
export const roundBand = (values: number[]) =>
  values.length === 4 ? Math.round(values.reduce((a, b) => a + b, 0) / 2) / 2 : undefined
export function patterns(a: Result[]) {
  return unique(a.map((x) => x.q.skill)).flatMap((skill) => {
    const rows = a.filter((x) => x.q.skill === skill && x.total),
      wrong = rows.filter((x) => x.points < x.total)
    return Object.entries(Object.groupBy(wrong, (x) => x.diagnosis.cause))
      .filter(([, items]) => items!.length >= 3)
      .map(([trap, items]) => ({
        skill,
        trap,
        count: items!.length,
        errors: wrong.length,
        total: rows.length,
      }))
  })
}
