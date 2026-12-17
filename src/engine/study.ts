import {
  day,
  defaults,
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
import { ordinary, eligible, requires } from './skills'
import { balanced, mixes, type Adaptive } from './recovery'
import { mastery } from './mastery'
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
function phaseFor(p: Profile, exam: Exam, date: string, s: ReturnType<typeof summary>) {
  const days = (Date.parse(p.dates[exam]) - Date.parse(date)) / 86400000
  return (days >= 0 && days <= 14) || (s.n > 150 && s.points / s.total > 0.8 && s.pace <= 1)
    ? 'Exam readiness'
    : (days >= 0 && days <= 45) || s.n > 75
      ? 'Timed practice'
      : s.n > 15
        ? 'Skill building'
        : 'Foundations'
}
export function stage(p: Profile, a: Result[], exam: Exam, date: string) {
  return phaseFor(p, exam, date, summary(firsts(a.filter((x) => x.q.exam === exam))))
}

export const studyMinutes = (p: Profile) =>
  Math.floor(Math.min(p.minutes, p.max) * Math.min(1, Math.max(0, p.intensity)))
export const available = (p: Profile, exam: Exam, date: string) =>
  (!p.dates[exam] || date < p.dates[exam]) && !p.rest.includes(new Date(date + 'T12:00:00').getDay())

function priorities(rows: Result[], cards: Card[], date: string) {
  const evidence = mastery(rows, cards, date)
  const candidates = Array.from(evidence)
    .filter(([, m]) => !m.open && (m.index < 0.6 || m.overdue || !m.n))
    .map(([skill, m]) => ({
      skill,
      need:
        1 -
        m.index +
        Number(m.overdue) +
        Math.min(0.3, 0.12 * m.wrongConfident + 0.06 * m.guessed + 0.05 * m.coached + 0.04 * m.slow),
    }))
    .sort((a, b) => b.need - a.need)
  const weak = candidates[0]?.skill
  const gap = weak && requires[weak]?.find((skill) => (evidence.get(skill)?.index ?? 0) < 0.6)
  return { weak, gap, evidence }
}
// Targets affect the practice mix only.
function goal(p: Profile, exam: Exam) {
  const target = p.targets[exam]?.trim() ?? ''
  const sections =
    exam === 'GRE' ? ['Quant', 'Verbal', 'Writing'] : ['Listening', 'Reading', 'Writing', 'Speaking']
  const preferred = sections.filter(
    (s) =>
      target.toLowerCase().includes(s.toLowerCase()) ||
      (exam === 'GRE' && s !== 'Writing' && new RegExp('\\b' + s[0] + '\\s*1[3-7]\\d', 'i').test(target)),
  )
  const score = Number(target.replace(/\+$/, ''))
  const stretch =
    exam === 'GRE'
      ? score >= 320 && score <= 340
      : (score >= 5 && score <= 6) || (score >= 95 && score <= 120)
  return { preferred, stretch }
}
export function plan(p: Profile, a: Result[], old: Plan[], today = day(), cards: Card[] = []) {
  const out = old.filter((x) => x.date < today || x.done || x.skip)
  const minutes = studyMinutes(p)
  const link = '/daily?minutes=' + minutes
  const exams: Exam[] = p.mixed ? [p.exam, p.exam === 'GRE' ? 'TOEFL' : 'GRE'] : [p.exam]
  const details = new Map(
    exams.map((exam) => {
      const rows = a.filter((x) => x.q.exam === exam)
      const { weak, gap } = priorities(rows, cards, today)
      return [exam, { weak, gap, stats: summary(firsts(rows)), ...goal(p, exam) }]
    }),
  )
  // Retain moved tasks without reviving the original date or exceeding a revised budget.
  for (const t of old) {
    if (t.date < today || t.done || t.skip || t.id.startsWith(t.date) || !minutes) continue
    if (available(p, t.exam, t.date) && !out.some((x) => x.date === t.date)) out.push({ ...t, minutes, link })
  }
  let turn = 0
  for (let i = 0; minutes > 0 && i < 28; i++) {
    const date = day(i, new Date(today + 'T12:00:00'))
    const existing = out.find((x) => x.date === date)
    if (existing) {
      if (!existing.skip) turn = exams.indexOf(existing.exam) + 1
      continue
    }
    if (out.some((x) => x.id.startsWith(date))) continue
    const exam = exams[turn % exams.length]
    const chosen = available(p, exam, date) ? exam : exams.find((e) => available(p, e, date))
    if (!chosen) continue
    const { stats, weak, gap, preferred, stretch } = details.get(chosen)!
    const phase = phaseFor(p, chosen, date, stats)
    const focus =
      gap || weak || preferred.join(' + ') || (stretch ? 'Challenge practice' : 'Balanced practice')
    const review = cards.some((c) => c.kind === 'word' && c.due <= date && (i === 0 || c.due === date))
    out.push({
      id: date + '-' + chosen,
      date,
      exam: chosen,
      minutes,
      link,
      title: phase + ' · ' + focus.replaceAll('_', ' ') + (review ? ' · Vocabulary due' : ''),
      skip: false,
      done: false,
      ids: [],
    })
    turn = exams.indexOf(chosen) + 1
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
  profile: Profile = defaults,
  adaptive?: Adaptive,
) {
  const matches = (e: Exam) => focus === 'Mixed' || e === focus
  const rows = history.filter((x) => matches(x.q.exam))
  const { weak, gap, evidence } = priorities(rows, cards, date)
  const seen = new Set(rows.map((x) => x.q.id))
  const due = cards.filter((c) => c.due <= date).sort((a, b) => a.due.localeCompare(b.due))
  const reviews = new Map(due.filter((c) => c.kind === 'mistake').map((c, i) => [c.id, i]))
  const pace = Math.min(1.6, Math.max(1, summary(firsts(rows).slice(-20)).pace))
  const goals = { GRE: goal(profile, 'GRE'), TOEFL: goal(profile, 'TOEFL') }
  function rank(q: Q) {
    const { preferred, stretch } = goals[q.exam]
    const index = evidence.get(q.skill)?.index
    const level = index && index >= 0.7 ? 3 : stretch || (index && index >= 0.5) ? 2 : 1
    return (
      (seen.has(q.id) ? 20 : 0) +
      Math.abs(level - q.difficulty) -
      (q.skill === adaptive?.skill ? 12 : q.skill === gap ? 10 : q.skill === weak ? 6 : 0) -
      (preferred.includes(q.section) ? 3 : 0) -
      (profile.confidence[q.section] === 'Low' ? 2 : 0)
    )
  }
  // Group before filtering so a held or reserved item cannot leave a partial passage.
  const pool = Object.values(
    Object.groupBy(
      bank.filter((q) => matches(q.exam)),
      (q) => q.group || q.id,
    ),
  ).flatMap((g) => (g?.every((q) => ordinary(q) && eligible(q)) ? [g] : []))
  const groups = shuffle(pool, Number(date.replaceAll('-', '')) + minutes)
    .map((items) => {
      const audio = new Map(items.flatMap((q) => (q.audio ? [[q.audio.id, q.audio.seconds] as const] : [])))
      const cost = Math.ceil(
        items.reduce((s, q) => s + q.target, 0) * pace + [...audio.values()].reduce((s, n) => s + n, 0),
      )
      const review = Math.min(...items.map((q) => reviews.get('mistake:' + q.id) ?? Infinity))
      return { items, cost, review, score: Math.min(...items.map(rank)) }
    })
    .sort((a, b) => a.review - b.review || a.score - b.score)
  const total = Math.max(0, Math.floor(minutes)) * 60
  const reserve = groups.find((g) => g.cost <= total)?.cost ?? 0
  const wordCards = due.filter((c) => c.kind === 'word')
  const quota = Math.max(
    0,
    profile.quota - cards.filter((c) => c.kind === 'word' && c.first === date && c.count).length,
  )
  const wordMinutes = Math.min(
    Math.floor((total - reserve) / 60),
    Math.ceil(minutes * 0.16),
    Math.ceil((wordCards.length + quota) / 2),
  )
  const words = wordCards.slice(0, wordMinutes * 2)
  const lessonMinutes = reserve
    ? Math.min(8, Math.floor(minutes * 0.2), Math.floor((total - reserve) / 60) - wordMinutes)
    : 0
  let budget = total - (wordMinutes + lessonMinutes) * 60
  const selected: Q[] = []
  const sections = new Set<string>()
  const category = (q: Q) => q.exam + (q.interaction.kind === 'essay' ? 'Essay' : q.section)
  const deferred: typeof groups = []
  const add = (group: (typeof groups)[number]) => {
    const q = group.items[0]
    if (group.cost > budget) return false
    selected.push(...group.items)
    sections.add(category(q))
    budget -= group.cost
    return true
  }
  // Do overdue work first, then sample each feasible section before repeating a skill.
  for (const group of groups) {
    const q = group.items[0]
    if (group.review < Infinity || !sections.has(category(q))) add(group)
    else deferred.push(group)
  }
  balanced(
    deferred,
    mixes[adaptive?.pace ?? 'Normal'],
    (group) => {
      const q = group.items[0]
      if (
        q.interaction.kind === 'essay' ||
        (selected.length >= 2 && selected.slice(-2).every((x) => x.skill === q.skill))
      )
        return false
      return add(group)
    },
    selected,
  )
  return {
    items: selected,
    lesson: lessonMinutes ? selected[0]?.lesson : undefined,
    words,
    wordMinutes,
    lessonMinutes,
    used: (total - budget) / 60,
    seconds: total - (lessonMinutes + wordMinutes) * 60 - budget,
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
export { roundBand } from './scores'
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
