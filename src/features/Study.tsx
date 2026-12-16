import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { type Result, day, label, spec, unique } from '../domain'
import { useProfile, useHistory, useStart, useBank, useCards, save, library } from '../store'
import { daily, plan, summary, weakest, firsts, estimate, patterns, roundBand } from '../engine/study'
import { Head, Empty, Pick, pct } from '../ui'
import { DailyBlocks } from './DailyBlocks'
import { Weekly } from './Weekly'
import { Notes } from './Review'
function Daily() {
  const [search] = useSearchParams(),
    p = useProfile(),
    a = useHistory(),
    cards = useCards(),
    bank = useBank(),
    start = useStart()
  const [time, set] = useState(
      Math.min(240, Math.max(5, Number(search.get('minutes')) || Math.min(p.minutes, p.max))),
    ),
    [exam, choose] = useState<string>(p.exam),
    [offset, when] = useState(search.has('tomorrow') ? 1 : 0)
  const d = daily(time, exam, bank, a, cards, day(offset))
  return (
    <>
      <Head title="Daily study" sub="Review what’s due, learn a concept and practise with fresh material." />
      <div className="panel stack">
        <div className="row">
          {[30, 60, 90, 120].map((x) => (
            <button key={x} className={x === time ? 'selected' : ''} onClick={() => set(x)}>
              {x} min
            </button>
          ))}
        </div>
        <div className="grid3">
          <label>
            Minutes
            <input
              type="number"
              value={time}
              onChange={(e) => set(Math.min(240, Math.max(1, +e.target.value)))}
            />
          </label>
          <Pick name="Focus" value={exam} options={['GRE', 'TOEFL', 'Mixed']} set={choose} />
          <Pick
            name="Study day"
            value={offset ? 'Tomorrow' : 'Today'}
            set={(x) => when(Number(x === 'Tomorrow'))}
            options={['Today', 'Tomorrow']}
          />
        </div>
        <progress max={time} value={d.used} />
        <p>
          Planned {Math.ceil(d.used)} / {time} min · {day(offset)}
        </p>
        <Link to="/vocabulary">
          1 · Vocabulary retrieval · {d.words.length} due · {d.wordMinutes} min
        </Link>
        {d.lesson && (
          <Link to={'/learn/' + d.lesson}>
            2 · Learn {label(d.lesson)} · {d.lessonMinutes} min
          </Link>
        )}
        <DailyBlocks
          due={d.words}
          all={cards}
          lesson={library.getState().lessons.find((l) => l.id === d.lesson)}
          minutes={d.wordMinutes}
          date={day(offset)}
        />
        <h3>
          3 · Focused practice · {d.items.length} screens · {Math.ceil(d.seconds / 60)} min
        </h3>
        <p>{unique(d.items.map((q) => label(q.skill))).join(' · ')}</p>
        {d.items.length ? (
          <button
            className="primary"
            onClick={() => start(d.items, 'daily', 'Daily study · ' + day(offset), d.seconds)}
          >
            Start practice block
          </button>
        ) : (
          <p>Choose a longer duration for a practice block.</p>
        )}
      </div>
    </>
  )
}
function Planner() {
  const p = useProfile(),
    a = useHistory(),
    stored = useLiveQuery(() => db.tasks.toArray(), [], []),
    tasks = plan(p, a, stored)
  return (
    <>
      <Head title="Study planner" sub="Rolling four-week plan · Adjust availability in Settings.">
        <Link to="/settings">Edit availability</Link>
      </Head>
      <Weekly rows={a.filter((x) => x.q.exam === p.exam)} />
      <div className="panel stack">
        <button
          onClick={() =>
            db.transaction('rw', db.tasks, async () => {
              await db.tasks.clear()
              await db.tasks.bulkPut(tasks)
            })
          }
        >
          Save / regenerate plan
        </button>
        {tasks.map((t) => (
          <div className="row spread line" key={t.id}>
            <div>
              <small>
                {t.date} · {t.exam} · {t.minutes} min
              </small>
              <Link to={t.link} onClick={() => save({ ...p, exam: t.exam })}>
                {t.title}
              </Link>
            </div>
            <div className="row">
              <button onClick={() => db.tasks.put({ ...t, done: !t.done, skip: false })}>
                {t.done ? '✓ Completed' : 'Mark done'}
              </button>
              <button onClick={() => db.tasks.put({ ...t, skip: !t.skip, done: false })}>
                {t.skip ? 'Skipped' : 'Skip'}
              </button>
              <button
                onClick={() => {
                  const free = Array.from({ length: 35 }, (_, i) =>
                    day(i + 1, new Date(t.date + 'T12:00:00')),
                  ).find(
                    (date) =>
                      !p.rest.includes(new Date(date + 'T12:00:00').getDay()) &&
                      !tasks.some((y) => y.date === date),
                  )
                  if (free) void db.tasks.put({ ...t, date: free })
                }}
              >
                Next free day
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
export function Scores({ rows }: { rows: Result[] }) {
  const p = useProfile(),
    gre = p.exam === 'GRE',
    sections = gre ? ['Quant', 'Verbal', 'Writing'] : ['Reading', 'Listening', 'Writing', 'Speaking'],
    values = sections.map((s) => estimate(rows, p.exam, s))
  const total = roundBand(values.flatMap((v) => (v ? [v.value] : []))),
    idx = total ? total * 2 - 2 : 0
  return (
    <section className="panel stack">
      <h2>PrepForge estimate · {p.exam}</h2>
      {sections.map((x, i) => {
        const v = values[i]
        return (
          <div key={x} className="row spread">
            <b>{x}</b>
            <p>
              {v
                ? (v.self ? 'Self-rating ' + v.value : v.low + '–' + v.high) + ' · ' + v.n + ' observations'
                : 'Insufficient evidence'}
            </p>
          </div>
        )
      })}
      <b>
        {gre && values[0] && values[1]
          ? 'Combined ' + (values[0].low + values[1].low) + '–' + (values[0].high + values[1].high)
          : total
            ? 'Overall ' +
              total +
              ' · ' +
              spec.cefr[idx] +
              ' · legacy ' +
              spec.legacy[idx] +
              '–' +
              ((spec.legacy[idx + 1] ?? 121) - 1)
            : 'Combined estimate incomplete'}
      </b>
      <small>
        Exploratory ranges narrow with independent first attempts. Eight objective observations per section
        are required. Personal ratings are subjective. No official calibration.
      </small>
    </section>
  )
}
function Analytics() {
  const all = useHistory(),
    p = useProfile(),
    [range, set] = useState('All time'),
    [section, filter] = useState(''),
    [group, choose] = useState('skill'),
    bank = useBank(),
    cards = useCards()
  const a = all.filter(
      (x) =>
        x.q.exam === p.exam &&
        (range === 'All time' || day(0, new Date(x.at)) >= day(1 - parseInt(range))) &&
        (!section || x.q.section === section),
    ),
    s = summary(a),
    first = firsts(a),
    seen = new Set(a.map((x) => x.q.id))
  const [pace, rate] = useState(20)
  const groups = Object.groupBy(a, (x) =>
    group === 'day'
      ? day(0, new Date(x.at))
      : group === 'help'
        ? x.assisted
          ? 'Assisted'
          : 'Independent'
        : group === 'exposure'
          ? x.first
            ? 'First'
            : 'Repeat'
          : group === 'diagnosis'
            ? x.diagnosis.cause
            : String(x.q[group as keyof typeof x.q]),
  )
  return (
    <>
      <Head
        title="Analytics"
        sub={a.length + ' attempts · ' + s.n + ' objective · ' + pct(s.points, s.total) + ' accuracy'}
      />
      <div className="grid3">
        <Pick name="Period" value={range} options={['All time', '7 days', '30 days', '90 days']} set={set} />
        <Pick
          name="Section"
          options={unique(bank.filter((x) => x.exam === p.exam).map((x) => x.section))}
          value={section}
          set={filter}
          any="All sections"
        />
        <Pick
          name="Group by"
          options={[
            'skill',
            'day',
            'section',
            'type',
            'topic',
            'difficulty',
            'help',
            'exposure',
            'diagnosis',
          ]}
          set={choose}
          value={group}
        />
      </div>
      <Scores rows={a} />
      {!a.length ? (
        <Empty>Finish a set to see your accuracy and timing breakdown.</Empty>
      ) : (
        <div className="panel scroll">
          <table>
            <thead>
              <tr>
                <th>{label(group)}</th>
                <th>Sample</th>
                <th>Accuracy</th>
                <th>Avg / median</th>
                <th>Time vs target</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(groups).map(([key, rows]) => {
                const t = summary(rows!)
                return (
                  <tr key={key}>
                    <td>{label(key)}</td>
                    <td>{t.n}</td>
                    <td>{pct(t.points, t.total)}</td>
                    <td>
                      {Math.round(t.avg)}s / {Math.round(t.median)}s
                    </td>
                    <td>{pct(t.pace, 1)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <details className="panel">
        <summary>Capacity by skill and topic</summary>
        <label>
          Daily screens
          <input
            type="number"
            min={1}
            max={100}
            value={pace}
            onChange={(e) => rate(Math.max(1, +e.target.value))}
          />
        </label>
        <table>
          <thead>
            <tr>
              <th>Skill</th>
              <th>Fresh</th>
              <th>Previously attempted</th>
              <th>Days left at this pace</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(
              Object.groupBy(
                bank.filter((q) => q.exam === p.exam && (!section || q.section === section)),
                (q) => q.skill,
              ),
            ).map(([skill, list]) => {
              const fresh = list!.filter((q) => !seen.has(q.id)).length
              return (
                <tr key={skill}>
                  <td>{label(skill)}</td>
                  <td>{fresh}</td>
                  <td>{list!.length - fresh}</td>
                  <td>{fresh ? Math.ceil(fresh / pace) : 'Repeats only'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </details>
      <section className="panel stack">
        <h2>Learning signals</h2>
        <p>
          {first.length} independent first attempts · {unique(first.map((x) => x.q.skill)).length} skills ·{' '}
          {bank.filter((x) => x.exam === p.exam && !seen.has(x.id)).length} fresh in this view
        </p>
        <p>
          {pct(a.filter((x) => !x.value.length).length, a.length)} omitted ·{' '}
          {a.reduce((t, x) => t + x.changed, 0)} net points from answer changes ·{' '}
          {Math.round(a.reduce((t, x) => t + x.seconds, 0) / 60)} minutes
        </p>
        <p>
          {cards.filter((c) => c.level >= 4).length} mastered reviews ·{' '}
          {cards.filter((c) => c.lapses > 1).length} recurring errors
        </p>
        {weakest(a)
          .slice(0, 3)
          .map((x) => (
            <Link key={x.skill} to={'/learn/' + a.find((y) => y.q.skill === x.skill)!.q.lesson}>
              Review {label(x.skill)} · {x.points}/{x.total}
            </Link>
          ))}
        {patterns(a).map((x) => (
          <p key={x.skill + x.trap}>
            {x.skill} · {label(x.trap)} in {x.count} of {x.errors} errors across {x.total} attempts
          </p>
        ))}
      </section>
    </>
  )
}
function Mistakes() {
  const cards = useCards().filter((c) => c.kind === 'mistake'),
    a = useHistory(),
    start = useStart(),
    [status, set] = useState('All'),
    [skill, choose] = useState(''),
    [error, filter] = useState('')
  const rows = cards.flatMap((c) => {
    const r = a.find((x) => x.id === c.ref)
    return r ? [{ c, r }] : []
  })
  const list = rows.filter(
    ({ c, r }) =>
      (!skill || r.q.skill === skill) &&
      (!error || r.diagnosis.cause === error) &&
      (status === 'All' ||
        (status === 'Due'
          ? c.due <= day()
          : status === 'Overdue'
            ? c.due < day()
            : status === 'Repeated'
              ? c.lapses > 1
              : status === 'New'
                ? c.count === 1
                : c.level === 4)),
  )
  return (
    <>
      <Head title="Mistake notebook" sub="Review intervals of 1, 3, 7 and 21 days">
        <button disabled={!list.length} onClick={() => start(list.map((x) => x.r.q))}>
          Retry selection
        </button>
      </Head>
      <div className="grid3">
        <Pick
          name="Status"
          value={status}
          set={set}
          options={['All', 'Due', 'Overdue', 'New', 'Repeated', 'Resolved']}
        />
        <Pick
          name="Skill"
          value={skill}
          set={choose}
          any="All"
          options={unique(rows.map((x) => x.r.q.skill))}
        />
        <Pick
          name="Cause"
          value={error}
          set={filter}
          any="All"
          options={unique(rows.map((x) => x.r.diagnosis.cause))}
        />
      </div>
      {!list.length && <Empty>No matching mistakes.</Empty>}
      {list.map(({ c, r }) => (
        <div key={c.id} className="panel stack">
          <small>
            {r.q.skill} · {label(r.diagnosis.cause)} · {c.lapses} mistakes · Due {c.due}
          </small>
          <h3>{r.q.stem}</h3>
          <div className="row">
            <button onClick={() => start([r.q])}>Retry</button>
            <Link to={'/results/' + r.session}>View analysis</Link>
          </div>
          <Notes id={r.q.id} />
        </div>
      ))}
    </>
  )
}
function Collection() {
  const notes = useLiveQuery(
      () => db.notes.filter((x) => !x.id.startsWith('view:') && !x.id.startsWith('day:')).toArray(),
      [],
      [],
    ),
    bank = library((s) => s.bank),
    start = useStart()
  return (
    <>
      <Head title="Saved library" />
      {!notes.length && <Empty>Bookmark a lesson or question to save it here.</Empty>}
      {notes.map((n) => {
        const q = bank.find((x) => x.id === n.id)
        return (
          <div key={n.id} className="panel stack">
            {q ? (
              <button onClick={() => start([q])}>{q.stem}</button>
            ) : (
              <Link to={'/learn/' + n.id}>{label(n.id)}</Link>
            )}
            <Notes id={n.id} />
          </div>
        )
      })}
    </>
  )
}
export default function Study() {
  const path = useLocation().pathname
  return path === '/planner' ? (
    <Planner />
  ) : path === '/analytics' ? (
    <Analytics />
  ) : path === '/mistakes' ? (
    <Mistakes />
  ) : path === '/library' ? (
    <Collection />
  ) : (
    <Daily />
  )
}
