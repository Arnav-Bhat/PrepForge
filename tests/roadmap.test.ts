import { expect, it } from 'vitest'
import fs from 'node:fs'
import { defaults, Task, type Q, type Result } from '../src/domain'
import { schedule } from '../src/engine/grading'
import { daily, plan } from '../src/engine/study'
import { eligible, ordinary } from '../src/engine/skills'

const today = '2026-12-17'
const bank = ['quant', 'gre', 'toefl'].flatMap((file): Q[] =>
  JSON.parse(fs.readFileSync('public/bank/' + file + '.json', 'utf8')),
)
const sample = (skill: string) =>
  bank.find((q) => q.skill === skill && !q.group && eligible(q) && ordinary(q))!
const due = (q: Q, date: string) => ({ ...schedule('mistake:' + q.id, 'mistake', 'ref'), due: date })

it('respects custom time, alternates across rest days and stops before each exam', () => {
  const p = {
    ...defaults,
    rest: [5],
    mixed: true,
    intensity: 1.5,
    minutes: 17,
    max: 15,
    dates: { GRE: '2026-12-20', TOEFL: '2026-12-22' },
  }
  const rows = plan(p, [], [], today)
  expect(rows.map((t) => [t.date, t.exam])).toEqual([
    [today, 'GRE'],
    ['2026-12-19', 'TOEFL'],
    ['2026-12-20', 'TOEFL'],
    ['2026-12-21', 'TOEFL'],
  ])
  for (const row of rows) {
    expect(Task.parse(row).minutes).toBe(15)
    expect(row.link).toBe('/daily?minutes=15')
  }
})
it('keeps completed, missed and skipped history while refreshing future budgets and dates', () => {
  const old = plan(defaults, [], [], '2026-12-16')
  old[1].done = true
  old[2].skip = true
  old[3].date = '2026-12-22'
  const rows = plan(
    { ...defaults, intensity: 0.5, minutes: 30, dates: { GRE: '2026-12-23' } },
    [],
    old,
    today,
  )
  expect(rows.slice(0, 3)).toEqual(old.slice(0, 3))
  expect(rows.slice(3).every((t) => t.minutes === 15 && t.date < '2026-12-23')).toBe(true)
  expect(rows.find((t) => t.id === old[3].id)?.date).toBe('2026-12-22')
  expect(new Set(rows.map((t) => t.date)).size).toBe(rows.length)
})
it('orders overdue reviews, reserves audio time, and includes only complete eligible testlets', () => {
  const later = sample('linear'),
    first = sample('percentages')
  const cards = [due(later, today), due(first, '2026-10-01')]
  for (const time of [15, 30, 60, 90, 120, 37]) {
    const d = daily(time, 'Mixed', bank, [], cards, today)
    expect(d.items[0]).toBe(first)
    expect(d.used).toBeLessThanOrEqual(time)
    expect(d.items.every((q) => ordinary(q) && eligible(q))).toBe(true)
    const clips = new Map(d.items.filter((q) => q.audio).map((q) => [q.audio!.id, q.audio!.seconds]))
    expect(d.seconds).toBeGreaterThanOrEqual(
      d.items.reduce((n, q) => n + q.target, 0) + [...clips.values()].reduce((n, s) => n + s, 0),
    )
    for (const group of new Set(d.items.flatMap((q) => (q.group ? [q.group] : []))))
      expect(d.items.filter((q) => q.group === group)).toEqual(bank.filter((q) => q.group === group))
  }
})
it('includes feasible language work and does not split a group on hold', () => {
  const d = daily(90, 'TOEFL', bank, [], [], today)
  expect(d.items.some((q) => q.interaction.kind === 'essay')).toBe(true)
  expect(d.items.some((q) => q.interaction.kind === 'record')).toBe(true)
  const talk = bank.find((q) => q.type === 'talk' && eligible(q) && ordinary(q))!
  const group = bank.filter((q) => q.group === talk.group)
  expect(daily(15, 'TOEFL', group, [], [], today).items).toEqual(group)
  expect(
    daily(15, 'TOEFL', [{ ...group[0], protected: 'mock' }, ...group.slice(1)], [], [], today).items,
  ).toEqual([])
})
it('fits the oldest vocabulary into a quick review without displacing due practice', () => {
  const item = sample('linear')
  const pending = ['2026-12-18', today, '2026-11-11'].map((date, i) => ({
    ...schedule('word:' + i, 'word', String(i)),
    due: date,
  }))
  const d = daily(15, 'GRE', [item], [], [...pending, due(item, today)], today, { ...defaults, quota: 0 })
  expect(d.items).toEqual([item])
  expect(d.words).toEqual([pending[2], pending[1]])
  expect(d.wordMinutes).toBe(1)
  expect(d.used).toBeLessThanOrEqual(15)
})
it('uses weak prerequisites and section goals without projecting exam scores', () => {
  const q = sample('percentages')
  const rows = [
    {
      q,
      first: true,
      assisted: false,
      total: 1,
      points: 0,
      certainty: 3,
      seconds: q.target * 2,
      at: Date.parse(today),
    } as Result,
  ]
  const d = daily(15, 'GRE', bank, rows, [], today)
  expect(d.lesson).toBe('ratio')
  expect(d.items[0].skill).toBe('ratio')
  const p = { ...defaults, targets: { GRE: 'Verbal 165' } }
  expect(daily(15, 'GRE', bank, [], [], today, p).items[0].section).toBe('Verbal')
})
