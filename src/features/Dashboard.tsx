import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Layers,
  Timer,
  Target,
  Clock3,
  Check,
  ChartNoAxesCombined,
  NotebookPen,
  CalendarDays,
} from 'lucide-react'
import { useState } from 'react'
import { day, label, unique } from '../domain'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { useBank, useHistory, useProfile, useCards, useRuns, save } from '../store'
import { weakest, studyMinutes } from '../engine/study'
import { ScoreProgress } from './ScoreProgress'

import { pct } from '../ui'
export default function Dashboard() {
  const p = useProfile(),
    runs = useRuns(),
    active = runs.find((r) => r.state === 'active' || r.state === 'paused'),
    history = useHistory(),
    a = history.filter((x) => x.q.exam === p.exam),
    cards = useCards(),
    bank = useBank().filter((q) => q.exam === p.exam)
  const [minutes, set] = useState(studyMinutes(p) || Math.min(30, p.max)),
    today = day(),
    week = Array.from({ length: 7 }, (_, i) => {
      const offset = i - ((new Date().getDay() + 6) % 7)
      return {
        day: day(offset),
        m: Math.round(
          a.filter((x) => day(0, new Date(x.at)) === day(offset)).reduce((t, x) => t + x.seconds, 0) / 60,
        ),
      }
    })
  const spent = week.find((x) => x.day === today)!.m,
    due = cards.filter((c) => c.due <= today && c.level < 4),
    mistakes = due.filter((c) => c.kind === 'mistake').length,
    seen = new Set(a.map((x) => x.q.id)),
    date = p.dates[p.exam],
    other = p.exam === 'GRE' ? 'TOEFL' : 'GRE',
    days = Math.ceil((Date.parse(date) - Date.parse(today)) / 86400000),
    remainingQuota = Math.max(
      0,
      p.quota - cards.filter((c) => c.kind === 'word' && c.first === today && c.count).length,
    )
  const done = useLiveQuery(
    () => db.tasks.filter((t) => t.date === today && t.exam === p.exam && t.done).first(),
    [today, p.exam],
  )
  const first = !a.length && !active && !done
  const metrics = [
    ['Questions attempted', a.length.toLocaleString(), Target],
    [
      'Accuracy',
      pct(
        a.reduce((n, x) => n + x.points, 0),
        a.reduce((n, x) => n + x.total, 0),
      ),
      ChartNoAxesCombined,
    ],
    [
      'Avg. answer time',
      a.length ? Math.round(a.reduce((n, x) => n + x.seconds, 0) / a.length) + 's' : '—',
      Timer,
    ],
    ['Reviews due', due.length, NotebookPen],
  ] as const
  const weak = weakest(a)[0]
  const greeting =
    new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'
  return (
    <>
      <div className="row spread intro">
        <div>
          <h1>
            Good {greeting}
            {p.name ? ', ' + p.name : ''}
          </h1>
          <p>
            {date
              ? p.exam +
                ' · ' +
                date +
                ' · ' +
                (days < 0
                  ? 'Exam date passed'
                  : days === 0
                    ? 'Exam today'
                    : days === 1
                      ? 'Tomorrow'
                      : days + ' days left')
              : 'Your ' + p.exam + ' study plan for today.'}
            {p.dates[other] && ' · ' + other + ' ' + p.dates[other]}
          </p>
        </div>
        <Link className="button" to="/settings">
          <CalendarDays />
          {date ? 'Edit goals' : 'Set exam date'}
        </Link>
      </div>
      <section className="hero">
        <div className="row eyebrow">
          <span className="dot" /> DAILY STUDY
        </div>
        <h2>
          {active
            ? 'Pick up where you left off'
            : done
              ? 'Today’s plan is complete'
              : 'Ready for today’s session?'}
        </h2>
        <p>
          {active
            ? active.title + ' · Question ' + (active.pos + 1) + ' of ' + active.ids.length
            : done
              ? 'Review your work or plan the next study day.'
              : 'Choose how much time you have to study.'}
        </p>
        {!active && !done && (
          <div className="row times">
            {unique([30, 60, 90, 120, studyMinutes(p) || Math.min(30, p.max)])
              .filter((t) => t <= p.max)
              .sort((a, b) => a - b)
              .map((t) => (
                <button key={t} aria-pressed={minutes === t} onClick={() => set(t)}>
                  {minutes === t && <Check />}
                  {t} min
                </button>
              ))}
          </div>
        )}
        <Link
          className="primary button"
          to={active ? '/exam/' + active.id : done ? '/planner' : '/daily?minutes=' + minutes}
        >
          {active ? 'Continue session' : done ? 'Plan next session' : 'Start daily study'} <ArrowRight />
        </Link>
      </section>
      <div className="metrics">
        {metrics.map(([name, value, Icon], i) => (
          <Link key={name} to={i === 3 ? '/mistakes' : '/analytics'}>
            <span className={'tile c' + i}>
              <Icon />
            </span>
            <div>
              <small>{name}</small>
              <strong>{value}</strong>
            </div>
          </Link>
        ))}
      </div>
      <div className="dashgrid">
        <section className="panel">
          <div className="row spread">
            <h2>Today’s plan</h2>
            <Link to="/planner">
              View planner <ArrowUpRight />
            </Link>
          </div>
          {(
            [
              [
                'Vocabulary review',
                due.length - mistakes + ' due · up to ' + remainingQuota + ' new words',
                'vocabulary',
                Layers,
              ],
              [
                'Learn a concept',
                weak ? label(weak.skill) : 'Browse lessons and worked examples',
                'learn',
                BookOpen,
              ],
              [
                'Targeted practice',
                bank.filter((q) => !seen.has(q.id)).length.toLocaleString() + ' fresh items available',
                'practice',
                Target,
              ],
              ['Revisit mistakes', mistakes + ' due for revision', 'mistakes', NotebookPen],
            ] as const
          ).map(([name, hint, path, Icon], i) => (
            <Link
              key={path}
              className="task"
              to={
                path === 'learn' && weak
                  ? '/learn/' + a.find((x) => x.q.skill === weak.skill)!.q.lesson
                  : '/' + path
              }
            >
              <span className={'tile c' + [1, 0, 2, 3][i]}>
                <Icon />
              </span>
              <div>
                <strong>{name}</strong>
                <p>{hint}</p>
              </div>
              <ArrowRight />
            </Link>
          ))}
        </section>
        <section className="panel stack">
          <div className="row spread">
            <h2>Study activity</h2>
            <Clock3 />
          </div>
          <p>This week · {week.reduce((t, x) => t + x.m, 0)} min</p>
          <div
            className="bars"
            role="img"
            aria-label={week.map((x) => x.day + ' · ' + x.m + ' min').join(', ')}
          >
            {week.map(({ m, day: d }, i) => (
              <div
                key={d}
                aria-label={d + ' ' + m + ' minutes'}
                title={d + ' · ' + m + ' min'}
                className={d === today ? 'today' : ''}
              >
                <div>
                  <span style={{ height: Math.min(100, (100 * m) / p.minutes) + '%' }} />
                </div>
                {'MTWTFSS'[i]}
              </div>
            ))}
          </div>
          <div className="row spread line">
            <b>Daily goal</b>
            <p>
              {spent} / {p.minutes} min
            </p>
          </div>
          <progress aria-label="Daily answer time" value={spent} max={p.minutes} />
          <Link to="/analytics">
            View analytics <ArrowRight />
          </Link>
        </section>
      </div>
      {weak && (
        <section className="panel row spread">
          <h3>Recommended review · {label(weak.skill)}</h3>
          <Link to={'/learn/' + a.find((x) => x.q.skill === weak.skill)!.q.lesson}>
            {weak.points}/{weak.total} independent points · Review lesson
          </Link>
        </section>
      )}
      {first && (
        <section className="panel row spread">
          <div>
            <h3>Find your {p.exam} starting point</h3>
            <p>No attempts yet. Take a timed section to see what to practise first.</p>
          </div>
          <Link to="/sectional">
            Baseline test <ArrowRight />
          </Link>
        </section>
      )}
      {!runs.some((r) => r.exam === p.exam && r.form && r.state === 'completed') && (
        <section className="panel row spread">
          <div>
            <h2>Your {p.exam} baseline</h2>
            <p>Use a timed section for a first reading. Complete one fresh mock for a combined estimate.</p>
          </div>
          <Link className="button" to="/sectional">
            Choose a section
          </Link>
        </section>
      )}
      {runs.some((r) => r.exam === p.exam && r.form && r.state === 'completed') && (
        <ScoreProgress exam={p.exam} runs={runs} history={history} />
      )}
      {!p.ready && (
        <div className="panel row spread">
          <div>
            <h3>Make PrepForge yours</h3>
            <p>Choose your goals, availability and confidence by section.</p>
          </div>
          <div className="row">
            <button onClick={() => save({ ...p, ready: true })}>Skip</button>
            <Link to="/settings">Set up profile</Link>
          </div>
        </div>
      )}
    </>
  )
}
