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
import { day } from '../domain'
import { useBank, useHistory, useProfile, useCards, useRuns, save } from '../store'
import { weakest } from '../engine/study'
import { Scores } from './Study'
import { pct } from '../ui'
export default function Dashboard() {
  const p = useProfile(),
    runs = useRuns(),
    active = runs.find((r) => r.state === 'active' || r.state === 'paused'),
    a = useHistory().filter((x) => x.q.exam === p.exam),
    cards = useCards(),
    bank = useBank().filter((q) => q.exam === p.exam)
  const [minutes, set] = useState(p.minutes),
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
    date = p.dates[p.exam]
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
              ? Math.ceil((Date.parse(date) - Date.parse(today)) / 86400000) +
                ' days until your ' +
                p.exam +
                ' exam.'
              : 'Your ' + p.exam + ' study plan for today.'}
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
        <h2>{active ? 'Pick up where you left off' : 'Ready for today’s session?'}</h2>
        <p>
          {active
            ? active.title + ' · Question ' + (active.pos + 1) + ' of ' + active.ids.length
            : 'Choose how much time you have to study.'}
        </p>
        {!active && (
          <div className="row times">
            {[30, 60, 90, 120].map((t) => (
              <button key={t} aria-pressed={minutes === t} onClick={() => set(t)}>
                {minutes === t && <Check />}
                {t} min
              </button>
            ))}
          </div>
        )}
        <Link className="primary button" to={active ? '/exam/' + active.id : '/daily?minutes=' + minutes}>
          {active ? 'Continue session' : 'Start daily study'} <ArrowRight />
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
                due.length - mistakes + ' due · ' + p.quota + ' new words',
                'vocabulary',
                Layers,
              ],
              [
                'Learn a concept',
                p.exam === 'GRE' ? 'Quantitative reasoning' : 'Reading skills',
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
            <Link key={path} className="task" to={'/' + path}>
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
          <div className="bars">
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
          <progress value={spent} max={p.minutes} />
          <Link to="/analytics">
            View analytics <ArrowRight />
          </Link>
        </section>
      </div>
      {weak && (
        <section className="panel row spread">
          <h3>Recommended review · {weak.skill}</h3>
          <Link to={'/learn/' + weak.skill}>
            {weak.points}/{weak.total} independent points · Review lesson
          </Link>
        </section>
      )}
      {a.length > 0 && <Scores rows={a} />}
      {!p.ready && (
        <div className="panel row spread">
          <div>
            <h3>Make PrepForge yours</h3>
            <p>Choose your goals, availability and confidence by section.</p>
          </div>
          <div className="row">
            <button onClick={() => save({ ...p, ready: true })}>Skip</button>
            <Link to="/settings">Set up profile</Link>
            <Link to="/sectional">Baseline test</Link>
          </div>
        </div>
      )}
    </>
  )
}
