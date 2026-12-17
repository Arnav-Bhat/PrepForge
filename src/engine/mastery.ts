import { type Result, type Card, day } from '../domain'
import { familyOf, levelOf, clusterOf } from './skills'

export function mastery(history: Result[], cards: Card[] = [], today = day()) {
  const due = new Set(cards.filter((c) => c.kind === 'mistake' && c.due <= today).map((c) => c.id))
  const groups = Object.groupBy(history, (x) => x.q.skill)
  return new Map(
    Object.entries(groups).map(([skill, group]) => {
      const all = group!.slice().sort((a, b) => a.at - b.at)
      const seen = new Set<string>(),
        frames = new Map<string, number>(),
        days = new Set<string>()
      let n = 0,
        success = 0,
        wins = 0,
        load = 0,
        delay = 0,
        coached = 0,
        guessed = 0,
        slow = 0,
        wrongConfident = 0,
        last = 0
      let overdue = false
      for (const x of all) {
        const q = x.q
        if (!x.total) continue
        const date = day(0, new Date(x.at))
        const age = Math.max(0, (Date.parse(today) - Date.parse(date)) / 86400000)
        overdue ||= due.has('mistake:' + q.id)
        const novel =
          x.first && !seen.has(q.id) && !seen.has(q.fingerprint) && (!q.group || !seen.has(q.group))
        seen.add(q.id)
        seen.add(q.fingerprint)
        if (q.group) seen.add(q.group)
        const helped = x.hintLevel || Number(x.assisted)
        const credit = x.points / x.total
        const clean = novel && !helped && x.certainty !== 1
        const frame = familyOf(q) + '/' + clusterOf(q)
        const repeats = frames.get(frame) ?? 0
        if (novel) frames.set(frame, repeats + 1)
        if (helped) coached++
        if (x.certainty === 1) guessed++
        if (x.certainty === 3 && credit < 1) wrongConfident++
        if (x.seconds > q.target) slow++
        if (!novel || helped === 5) continue
        const delayed = !!last && x.at - last >= 2 * 86400000
        if (clean) {
          days.add(date)
          n++
          success += credit
          if (delayed && credit === 1) delay++
        }
        last = x.at
        const weight =
          2 ** (-age / 42) *
          Math.max(0.15, 1 / Math.sqrt(1 + repeats)) *
          (delayed ? 1.4 : 1) *
          (x.coaching?.kind === 'remediation' ? 0.75 : 1)
        const help = [1, 0.72, 0.58, 0.42, 0.24][Math.min(4, helped)]
        const confidence = [0.92, 0.25, 0.8, 1][x.certainty || 0]
        const merit = credit * confidence * help * (x.seconds > 1.4 * q.target ? 0.86 : 1)
        const difficulty = (levelOf(q) - 3) * 0.06
        wins += weight * merit * (1 + difficulty)
        load +=
          weight *
          (merit * (1 + difficulty) + (1 - merit) * (1 - difficulty) * (x.certainty === 3 ? 1.22 : 1))
      }
      const index = (1 + wins) / (2 + load)
      const enough = n >= 5 && days.size >= 2 && load >= 3
      const state = overdue
        ? 'Revision due'
        : !all.length
          ? 'Unattempted'
          : enough && frames.size >= 3 && delay >= 2 && index >= 0.79 && n >= 10
            ? 'Strong'
            : enough && index >= 0.67 && delay >= 1
              ? 'Proficient'
              : n >= 3 && index >= 0.5
                ? 'Developing'
                : 'Learning'
      return [
        skill,
        {
          state,
          index,
          n,
          success,
          delay,
          enough,
          frames: frames.size,
          coached,
          guessed,
          slow,
          wrongConfident,
          overdue,
          open: all.every((x) => !x.total),
        },
      ] as const
    }),
  )
}

export function checkGraph(keys: string[], edges: Record<string, string[]>, links: Record<string, string[]>) {
  const allowed = new Set(keys),
    seen = new Set<string>(),
    path = new Set<string>()
  for (const [k, values] of [...Object.entries(edges), ...Object.entries(links)])
    for (const id of [k, ...values]) if (!allowed.has(id)) throw Error('Unknown topic ' + id)
  function visit(k: string) {
    if (path.has(k)) throw Error('Prerequisite cycle at ' + k)
    if (seen.has(k)) return
    path.add(k)
    for (const next of edges[k] || []) visit(next)
    path.delete(k)
    seen.add(k)
  }
  keys.forEach(visit)
}
