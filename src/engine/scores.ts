import { day, spec, type Exam, type Profile, type Result, type Run } from '../domain'
import { levelOf, eligible } from './skills'
import { grade, hasAnswer } from './grading'
export const roundBand = (values: number[]) =>
  values.length === 4 ? Math.round(values.reduce((a, b) => a + b, 0) / 2) / 2 : undefined

export const sections = (exam: Exam) =>
  exam === 'GRE' ? ['Quant', 'Verbal', 'Writing'] : ['Reading', 'Listening', 'Writing', 'Speaking']
export const mainMeasure = (e: Exam) => (e === 'GRE' ? 'Combined' : 'Overall')
export function comparison(band: number) {
  const index = (band - 1) * 2
  if (!Number.isInteger(index) || index < 0 || index >= spec.legacy.length) return
  const low = spec.legacy[index],
    high = (spec.legacy[index + 1] ?? 121) - 1
  return { low, high, mid: (low + high) / 2 }
}
const half = (x: number) => Math.round(x * 2) / 2
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const limits = (exam: Exam, name: string) =>
  exam === 'TOEFL' ? [1, 6] : name === 'Writing' ? [0, 6] : name === 'Combined' ? [260, 340] : [130, 170]
export function targetFor(p: Profile, exam: Exam, name: string) {
  const text = p.targets[exam]?.trim().replace(/\+$/, '') || ''
  const value =
    name === mainMeasure(exam)
      ? Number(text)
      : Number(
          text.match(
            new RegExp(
              '(?:^|[ ,/])' +
                (exam === 'GRE' ? name[0] + '(?:' + name.slice(1) + ')?' : name) +
                '[ :]*(\\d+(?:\\.5)?)',
              'i',
            ),
          )?.[1],
        )
  const [min, max] = limits(exam, name)
  return value >= min && value <= max && Number.isInteger(value * (max === 6 ? 2 : 1)) ? value : undefined
}

export type Estimate = {
  value: number
  low: number
  high: number
  count: number
  slots: number
  self: boolean
  route: string
  detail: string
}
export type Sitting = {
  id: string
  at: number
  exam: Exam
  title: string
  scope: string
  scores: Record<string, Estimate>
  missing: Record<string, string>
}
const total = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
function combine(exam: Exam, items: Estimate[]): Estimate {
  const combineField = (key: 'value' | 'low' | 'high') =>
    exam === 'GRE' ? total(items.map((i) => i[key])) : roundBand(items.map((i) => i[key]))!
  return {
    value: combineField('value'),
    low: combineField('low'),
    high: combineField('high'),
    count: total(items.map((i) => i.count)),
    slots: total(items.map((i) => i.slots)),
    self: items.some((i) => i.self),
    route: '',
    detail:
      exam === 'GRE'
        ? 'Quant + Verbal in this mock. Writing is separate.'
        : 'Four section mean, rounded to the nearest half band.',
  }
}

// Only completed, timed forms contribute. Reconstruct the administered branch from the snapshot.
function scoreRun(run: Run, rows: Result[], exposed: Set<string>): Sitting {
  const { exam, form } = run,
    mock = run.mode === 'mock',
    gre = exam === 'GRE'
  const choice = Object.entries(form?.blocks[run.block] || {}).find(
    ([, ids]) => ids.join('|') === run.ids.join('|'),
  )?.[0]
  const scope = mock ? 'Full mock' : run.block + (choice && choice !== 'base' ? ' · ' + choice : '')
  const sitting: Sitting = {
    exam,
    id: run.id,
    at: run.updated,
    title: run.title,
    scope,
    scores: {},
    missing: {},
  }
  const { scores, missing } = sitting
  const byId = new Map(rows.map((a) => [a.q.id, a]))
  for (const name of sections(exam)) {
    const modules = spec.order[exam].filter(
      (b) => spec.modules[b].section === name && (mock || b === run.block),
    )
    if (!modules.length) continue
    const branch = mock ? run.route[name] || '' : choice === 'base' ? '' : choice || ''
    const clean: Result[] = []
    let slots = 0
    for (const b of modules) {
      const m = spec.modules[b],
        paths = form?.blocks[b]
      const ids = mock ? (paths?.base ?? paths?.[branch]) : run.ids
      if (
        !ids?.length ||
        !run.completed.includes(b) ||
        !paths ||
        (!mock && !Object.values(paths).some((list) => list.join('|') === ids.join('|'))) ||
        new Set(ids).size !== ids.length ||
        !run.events.some((e) => e.kind === 'presented' && ids.includes(e.q))
      ) {
        missing[name] = 'Incomplete timed module.'
        break
      }
      slots += m.slots
      const attempts = ids.map((id) => byId.get(id))
      if (
        attempts.some(
          (a) => !a || a.q.exam !== exam || a.q.section !== name || !m.types.includes(a.q.type),
        ) ||
        total(attempts.map((a) => a!.q.slots)) !== m.slots
      ) {
        missing[name] = 'Incomplete task coverage.'
        break
      }
      const fresh = (attempts as Result[]).filter((a) => {
        const graded = grade(a.q, a.value)
        return (
          a.first &&
          !a.assisted &&
          !a.hintLevel &&
          !a.coaching &&
          !exposed.has(a.q.id) &&
          !exposed.has(a.q.fingerprint) &&
          eligible(a.q) &&
          !run.hints[a.q.id] &&
          graded.total === a.total &&
          graded.points === a.points
        )
      })
      const available = total(fresh.map((a) => a.q.slots))
      const answered = total(
        fresh.map((a) =>
          a.q.type === 'words' ? a.value.filter((v) => v.trim()).length : hasAnswer(a.value) ? a.q.slots : 0,
        ),
      )
      if (available < m.slots * 0.8) {
        missing[name] = 'Too few unseen, unaided items. Choose a fresh form.'
        break
      }
      if (answered < available * 0.7) {
        missing[name] = 'Too few responses in ' + b + '.'
        break
      }
      clean.push(...fresh)
    }
    if (missing[name]) continue
    if (
      mock &&
      modules.flatMap((b) => spec.modules[b].types).some((t) => !clean.some((a) => a.q.type === t))
    ) {
      missing[name] = 'Too few independent task types.'
      continue
    }
    const open = clean.filter((a) => !a.total),
      objective = clean.filter((a) => a.total)
    if (!mock && (name === 'Speaking' || (name === 'Writing' && !gre))) {
      missing[name] = 'One task cannot represent this section. Complete a full mock.'
      continue
    }
    if (
      open.some(
        (a) =>
          !hasAnswer(a.value) ||
          a.self === undefined ||
          a.self < (gre ? 0 : 1) ||
          a.self > 6 ||
          !Number.isInteger(a.self * 2) ||
          !a.q.rubric?.length,
      ) ||
      (name === 'Speaking' && open.length !== 11) ||
      (name === 'Writing' && open.length !== (gre ? 1 : 2))
    ) {
      missing[name] = 'Review and rate every submitted response against its rubric.'
      continue
    }
    const units = total(objective.map((a) => a.total)),
      count = units + open.length
    const raw = units ? total(objective.map((a) => a.points)) / units : 0
    const level = units ? total(objective.map((a) => levelOf(a.q) * a.total)) / units : 3
    // Bounded adjustment vanishes at both endpoints. No credit for omissions or speed.
    const offset = 0.03 * (level - 3) + (branch === 'upper' ? 0.025 : branch === 'lower' ? -0.025 : 0)
    const adjusted = raw + 4 * raw * (1 - raw) * offset
    const [min, max] = limits(exam, name)
    let value = min + (max - min) * adjusted
    if (open.length) {
      const ratings = open.map((a) => a.self!)
      if (name === 'Speaking')
        value = mean(
          ['repeat', 'interview'].map((t) => mean(open.filter((a) => a.q.type === t).map((a) => a.self!))),
        )
      else value = gre ? ratings[0] : mean([value, ...ratings])
    }
    const round = max === 6 ? half : Math.round
    value = round(value)
    const groups = new Set(clean.map((a) => a.q.group || a.q.fingerprint)).size
    const step = gre && name !== 'Writing' ? 1 : 0.5
    const radius = open.length ? 1 : Math.ceil((max - min) / Math.sqrt(groups) / 2 / step) * step
    const detail = [
      units
        ? total(objective.map((a) => a.points)) +
          ' / ' +
          units +
          ' objective · mean difficulty ' +
          level.toFixed(2) +
          '/5'
        : '',
      open.length ? open.length + ' rubric self-ratings' : '',
      count < slots ? slots - count + ' excluded' : '',
    ]
      .filter(Boolean)
      .join(' · ')
    scores[name] = {
      value,
      low: Math.max(min, value - radius),
      high: Math.min(max, value + radius),
      count,
      slots,
      route: branch,
      self: !!open.length,
      detail,
    }
  }
  if (mock) {
    const required = gre ? ['Quant', 'Verbal'] : sections(exam),
      key = mainMeasure(exam)
    const absent = required.filter((k) => !scores[k])
    if (!absent.length)
      scores[key] = combine(
        exam,
        required.map((k) => scores[k]),
      )
    else missing[key] = 'Needs ' + absent.join(' and ') + ' from the same mock.'
  }
  return sitting
}

export function scoreHistory(exam: Exam, runs: Run[], rows: Result[]) {
  const attempts = Object.groupBy(
    rows.filter((a) => a.q.exam === exam),
    (a) => a.session,
  )
  const seen = new Set<string>(),
    forms = new Set<string>(),
    out: Sitting[] = []
  for (const r of runs
    .filter((r) => r.exam === exam)
    .sort((a, b) => a.started - b.started || a.updated - b.updated)) {
    const batch = attempts[r.id] || []
    if (r.form && r.state === 'completed' && !r.coaching && ['mock', 'section'].includes(r.mode)) {
      const sitting = scoreRun(r, batch, seen)
      if (forms.has(r.form.id)) {
        for (const k of Object.keys(sitting.scores)) sitting.missing[k] = 'Form retake excluded.'
        sitting.scores = {}
      }
      forms.add(r.form.id)
      out.push(sitting)
    }
    const presented = new Set(r.events.filter((e) => e.kind === 'presented').map((e) => e.q))
    for (const q of r.pool)
      if (presented.has(q.id)) {
        seen.add(q.id)
        seen.add(q.fingerprint)
      }
    for (const a of batch) {
      seen.add(a.q.id)
      seen.add(a.q.fingerprint)
    }
  }
  return out.sort((a, b) => a.at - b.at)
}

export function progression(history: Sitting[], name: string, scope = 'Full mock') {
  const points = history
    .filter((s) => s.scope === scope && s.scores[name])
    .map((s) => ({ ...s.scores[name], at: s.at, id: s.id }))
  if (!points.length) return
  const latest = points.at(-1)!,
    baseline = points[0].value,
    best = Math.max(...points.map((p) => p.value))
  const recent = points.slice(-3).map((p) => p.value)
  return {
    points,
    latest,
    baseline,
    best,
    change: latest.value - baseline,
    average: mean(recent),
    n: recent.length,
    plateau:
      recent.length === 3 &&
      Math.max(...recent) - Math.min(...recent) <= (latest.high > 6 ? 2 : 0) &&
      latest.value < (latest.high > 6 ? (name === 'Combined' ? 332 : 166) : 5.5),
  }
}

// Pair distinct sittings to nearby entered practice results for a personal comparison only.
export function personalGap(p: Profile, history: Sitting[], exam: Exam, name: string) {
  const points = progression(history, name)?.points.slice() || [],
    gaps: number[] = []
  for (const record of (p.benchmarks || [])
    .filter((b) => b.exam === exam && b.measure === name)
    .sort((a, b) => b.date.localeCompare(a.date))) {
    const distance = (at: number) => Math.abs(Date.parse(day(0, new Date(at))) - Date.parse(record.date))
    points.sort((a, b) => distance(a.at) - distance(b.at))
    if (points.length && distance(points[0].at) <= 7 * 86400000)
      gaps.push(record.score - points.shift()!.value)
    if (gaps.length === 3) break
  }
  return gaps.length ? { n: gaps.length, delta: mean(gaps) } : undefined
}
