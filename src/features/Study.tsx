import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { type Plan, type Profile, type Result, day, label, unique } from '../domain'
import { hasAnswer } from '../engine/grading'
import { Recovery } from './Recovery'
import { adaptivePlan } from '../engine/recovery'
import { scoreHistory } from '../engine/scores'
import { ScoreProgress } from './ScoreProgress'
import { useRuns, useProfile, useHistory, useStart, useBank, useCards, ui, library } from '../store'
import {
  available,
  studyMinutes,
  daily,
  plan,
  summary,
  weakest,
  firsts,
  estimate,
  patterns,
} from '../engine/study'
import { Head, Empty, Pick, pct } from '../ui'
import { DailyBlocks } from './DailyBlocks'
import { Weekly } from './Weekly'
import Mistakes from './Notebook'
import { Notes } from './Review'
function moveTask(p: Profile, t: Plan, tasks: Plan[]) {
  const today = day()
  const free = Array.from({ length: 35 }, (_, i) =>
    day(i + (t.date < today ? 0 : 1), new Date((t.date < today ? today : t.date) + 'T12:00:00')),
  ).find((date) => available(p, t.exam, date) && !tasks.some((y) => y.date === date))
  if (free)
    void db.tasks.put({ ...t, date: free }).then(() => ui.getState().alert('Rescheduled for ' + free + '.'))
  else ui.getState().alert('No free day in the next five weeks before your exam.')
}
function Daily() {
  const [search] = useSearchParams(),
    p = useProfile(),
    a = useHistory(),
    cards = useCards(),
    bank = library((s) => s.bank),
    start = useStart()
  const limit = Math.min(300, Math.floor(p.max))
  const selected = search.get('exam')
  const plannedDate = search.get('date') || ''
  const [requested, set] = useState(String(Number(search.get('minutes')) || studyMinutes(p))),
    [exam, choose] = useState<string>(
      selected === 'GRE' || selected === 'TOEFL' || selected === 'Mixed' ? selected : p.exam,
    ),
    [date, when] = useState(
      /^\d{4}-\d{2}-\d{2}$/.test(plannedDate) ? plannedDate : day(search.has('tomorrow') ? 1 : 0),
    )
  const time = Math.min(limit, Math.max(0, Math.floor(Number(requested))))
  const attempts = useRuns(),
    focus = exam === 'GRE' || exam === 'TOEFL' ? exam : p.exam
  const strategy = adaptivePlan(focus, a, scoreHistory(focus, attempts, a), p)
  const d = daily(time, exam, bank, a, cards, date, p, strategy)
  const title = 'Daily study · ' + date + ' · ' + exam
  const snapshot = useLiveQuery(
    async () => ({
      title,
      runs: await db.runs
        .orderBy('updated')
        .reverse()
        .filter(
          (r) =>
            r.mode === 'daily' &&
            (r.title === title || (r.title === 'Daily study · ' + date && r.exam === exam)),
        )
        .toArray(),
    }),
    [title],
  )
  const runs = snapshot?.title === title ? snapshot.runs : undefined
  const active = runs?.find((r) => r.state === 'paused' || r.state === 'active')
  const finished = runs?.find((r) => r.state === 'completed')
  const block = active ?? finished
  const answered = block?.ids.filter((id) => hasAnswer(block.answers[id])).length ?? 0
  const stored = useLiveQuery(() => db.tasks.toArray(), [], [])
  const tasks = plan(p, a, stored, day(), cards)
  const task = tasks.find((t) => t.date === date && t.exam === exam)
  const viewed = useLiveQuery(() => db.notes.get('day:' + date + ':' + exam), [date, exam])
  const reviewed = cards.filter(
    (c) => c.kind === 'word' && (c.last === date || c.log?.some((x) => x.day === date)),
  ).length
  return (
    <>
      <Head title="Daily study" sub="Review what’s due, learn a concept and practise with fresh material." />
      <div className="panel stack">
        <div className="row">
          {[15, 30, 60, 90, 120].map((x) => (
            <button
              key={x}
              disabled={x > limit}
              aria-pressed={x === time}
              className={x === time ? 'selected' : ''}
              onClick={() => set(String(x))}
            >
              {x} min
            </button>
          ))}
        </div>
        <div className="grid3">
          <label>
            Minutes (up to {limit})
            <input
              type="number"
              min={1}
              max={limit}
              value={requested}
              onChange={(e) => set(e.target.value)}
              onBlur={() => set(String(Math.max(1, time)))}
            />
          </label>
          <Pick name="Focus" value={exam} options={['GRE', 'TOEFL', 'Mixed']} set={choose} />
          <label>
            Study day
            <input type="date" value={date} onChange={(e) => when(e.target.value || day())} />
          </label>
        </div>
        <p>
          Planned {Math.ceil(d.used)} / {time} min · {date}
        </p>
        <ol className="agenda">
          <li>Recall · {d.wordMinutes} min of vocabulary</li>
          <li>
            Learn · {d.lessonMinutes} min {d.lesson && ' · ' + label(d.lesson)}
          </li>
          <li>
            Practise · {Math.ceil(d.seconds / 60)} min including audio · {d.items.length} screens ·{' '}
            {d.items.reduce((n, q) => n + q.slots, 0)} response slots
          </li>
        </ol>
        {!active && d.items.length > 0 && (
          <button
            className="primary"
            disabled={!runs}
            onClick={() => start(d.items, 'daily', title, d.seconds)}
          >
            Start practice block
          </button>
        )}
        <div className="well stack">
          <h3>
            {task?.done ? 'Day completed' : 'Progress'} · {exam}
          </h3>
          <p>
            {reviewed} words reviewed across exams ·{' '}
            {viewed?.text ? 'Viewed ' + label(viewed.text) : 'No lesson marked'}
          </p>
          {block && (
            <>
              <progress aria-label="Daily practice answers" value={answered} max={block.ids.length} />
              <Link to={(active ? '/exam/' : '/results/') + block.id}>
                {active ? 'Resume practice' : 'Review submitted block'} · {answered} of {block.ids.length}{' '}
                answered
              </Link>
            </>
          )}
          <div className="row">
            {runs && task && !task.skip && !active && (
              <>
                {date <= day() && (
                  <button
                    aria-pressed={task.done}
                    onClick={() => db.tasks.put({ ...task, done: !task.done })}
                  >
                    {task.done ? 'Reopen day' : 'Mark day complete'}
                  </button>
                )}
                {!task.done && (
                  <button onClick={() => moveTask(p, task, tasks)}>Reschedule to next free day</button>
                )}
              </>
            )}
            <Link to="/planner">View planner</Link>
          </div>
        </div>
        {date !== day() && (
          <small>Preview for {date}. Practice completed now counts toward today’s history.</small>
        )}
        {!active && <Recovery plan={strategy} bank={bank} rows={a} runs={attempts} minutes={time} />}
        {d.wordMinutes > 0 && (
          <Link to="/vocabulary">
            Vocabulary retrieval · {d.words.length} due · {d.wordMinutes} min
          </Link>
        )}
        {d.lesson && (
          <Link to={'/learn/' + d.lesson}>
            Learn {label(d.lesson)} · {d.lessonMinutes} min
          </Link>
        )}
        {d.lesson && <Link to={'/tutor/' + d.lesson}>Get guided help</Link>}
        {date === day() && (
          <DailyBlocks
            key={date + exam + time}
            focus={exam}
            due={d.words}
            all={cards}
            lesson={library.getState().lessons.find((l) => l.id === d.lesson)}
            minutes={d.wordMinutes}
            date={date}
          />
        )}
        {!active && (
          <>
            <h3>
              {finished ? 'Additional' : 'Focused'} practice · {d.items.length} screens ·{' '}
              {Math.ceil(d.seconds / 60)} min
            </h3>
            {d.items.length > 0 && (
              <small>
                Plan for about {Math.round(d.seconds / d.items.length)} seconds per screen, including any
                audio.
              </small>
            )}
            {!d.items.length && <p>Nothing fits this budget. Increase the duration or change focus.</p>}
            <details>
              <summary>Topics and groups · {new Set(d.items.map((q) => q.group || q.id)).size} sets</summary>
              <p>{unique(d.items.map((q) => label(q.skill))).join(' · ')}</p>
              <small>
                Passages stay together. One screen can include multiple answers. Review after submission is
                untimed.
              </small>
            </details>
          </>
        )}
      </div>
    </>
  )
}
function Planner() {
  const runs = useRuns(),
    p = useProfile(),
    a = useHistory(),
    cards = useCards(),
    stored = useLiveQuery(() => db.tasks.toArray(), [], []),
    today = day(),
    tasks = plan(p, a, stored, today, cards)
  const strategies = [
    p.exam,
    ...(p.mixed ? [p.exam === 'GRE' ? ('TOEFL' as const) : ('GRE' as const)] : []),
  ].map((exam) => adaptivePlan(exam, a, scoreHistory(exam, runs, a), p))
  return (
    <>
      <Head title="Study planner" sub="Rolling four-week plan · Adjust availability in Settings.">
        <Link to="/settings">Edit availability</Link>
      </Head>
      {strategies
        .filter((s) => s.skill || s.plateau)
        .map((s) => (
          <section className="panel row spread" key={s.exam}>
            <b>
              {s.exam} · {s.pace} · {label(s.skill || s.plateau || '')}
            </b>
            <Link to={'/daily?exam=' + s.exam}>
              {s.pending
                ? 'Independent reassessment · ' + (s.due || 'today')
                : 'Review the method and start recovery'}
            </Link>
          </section>
        ))}
      <Weekly rows={a.filter((x) => p.mixed || x.q.exam === p.exam)} tasks={tasks} />
      <div className="panel stack">
        <button
          onClick={() =>
            db.transaction('rw', db.tasks, async () => {
              const current = await db.tasks.toArray()
              const next = plan(p, a, current, today, cards)
              const keep = new Set(next.map((t) => t.id))
              await db.tasks.bulkDelete(current.filter((t) => !keep.has(t.id)).map((t) => t.id))
              await db.tasks.bulkPut(next)
              ui.getState().alert('Plan saved. Completed tasks and past dates are preserved.')
            })
          }
        >
          Save / regenerate plan
        </button>
        {!tasks.length && (
          <Empty>No available days before your exam. Check the date and rest days in Settings.</Empty>
        )}
        {tasks.map((t) => (
          <div className="row spread line" key={t.id}>
            <div>
              <small>
                {t.date} · {t.exam} · {t.minutes} min
              </small>
              <Link to={'/daily?minutes=' + t.minutes + '&exam=' + t.exam + '&date=' + t.date}>
                {t.title}
              </Link>
              {t.date < today && !t.done && !t.skip && <small>Missed</small>}
            </div>
            <div className="row">
              <button onClick={() => db.tasks.put({ ...t, done: !t.done, skip: false })}>
                {t.done ? '✓ Completed' : 'Mark done'}
              </button>
              {!t.done && (
                <button onClick={() => db.tasks.put({ ...t, skip: !t.skip, done: false })}>
                  {t.skip ? 'Skipped' : 'Skip'}
                </button>
              )}
              {!t.done && !t.skip && <button onClick={() => moveTask(p, t, tasks)}>Next free day</button>}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
export function Scores({ rows }: { rows: Result[] }) {
  const profile = useProfile(),
    exam = rows[0]?.q.exam || profile.exam
  return (
    <section className="panel stack">
      <h2>PrepForge estimate · {exam}</h2>
      <p>Observed practice accuracy and approximate range</p>
      {(exam === 'GRE'
        ? ['Quant', 'Verbal', 'Writing']
        : ['Reading', 'Listening', 'Writing', 'Speaking']
      ).map((section) => {
        const v = estimate(rows, exam, section)
        if (!v) return null
        return (
          <div key={section} className="row spread">
            <b>{section}</b>
            <span>
              {!v
                ? 'Insufficient evidence'
                : v.self
                  ? 'Self-rating ' + v.value
                  : v.value + '% · ' + v.low + '–' + v.high + '% · ' + v.n + ' observations'}
            </span>
          </div>
        )
      })}
      <small>
        At least eight unaided first responses, one per stimulus. Ranges use Wilson’s formula. Reused
        templates and adaptive selection limit interpretation. No ETS score conversion. Open responses require
        self-review.
      </small>
    </section>
  )
}
import { Evidence } from './Knowledge'
function Analytics() {
  const runs = useRuns(),
    all = useHistory(),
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
      <ScoreProgress exam={p.exam} runs={runs} history={all} />
      <section className="panel stack">
        <h2>Where to focus</h2>
        {weakest(a)
          .slice(0, 3)
          .map((x) => (
            <Link key={x.skill} to={'/tutor/' + a.find((y) => y.q.skill === x.skill)!.q.lesson}>
              {label(x.skill)} · {x.points}/{x.total} points · Try a diagnostic
            </Link>
          ))}
        {!weakest(a).length && (
          <Link to="/sectional">Complete a timed section to find skills to work on.</Link>
        )}
        <p>
          {a.filter((x) => x.total && !hasAnswer(x.value)).length} omitted objective screens ·{' '}
          {a.filter((x) => x.assisted).length} assisted screens ·{' '}
          {runs.filter((x) => x.exam === p.exam && x.state === 'failure').length} interrupted sessions across
          all dates
        </p>
      </section>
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
      {s.n >= 8 && <Scores rows={a} />}
      <Evidence rows={a} />
      {!a.length ? (
        <Empty>Finish a set to see your accuracy and timing breakdown.</Empty>
      ) : (
        <details className="panel scroll">
          <summary>Detailed response breakdown</summary>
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
                    <td>{t.n ? Math.round(t.avg) + 's / ' + Math.round(t.median) + 's' : '—'}</td>
                    <td>{t.n ? pct(t.pace, 1) : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </details>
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
      <details className="panel">
        <summary>Learning signals</summary>
        <p>
          {first.length} independent first attempts · {unique(first.map((x) => x.q.skill)).length} skills ·{' '}
          {bank.filter((x) => x.exam === p.exam && !seen.has(x.id)).length} fresh in this view
        </p>
        <p>
          {pct(a.filter((x) => !hasAnswer(x.value)).length, a.length)} omitted ·{' '}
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
      </details>
    </>
  )
}
function Collection() {
  const [query, find] = useState(''),
    [scope, filter] = useState(''),
    lessons = library((s) => s.lessons)
  const notes = useLiveQuery(
      () => db.notes.filter((x) => !x.id.startsWith('view:') && !x.id.startsWith('day:')).toArray(),
      [],
      [],
    ),
    bank = useBank(),
    start = useStart()
  return (
    <>
      <Head title="Saved library" sub="Bookmarked lessons, questions and personal notes." />
      <div className="row">
        <input
          type="search"
          aria-label="Search saved items"
          placeholder="Find a topic or note"
          value={query}
          onChange={(e) => find(e.target.value)}
        />
        <Pick name="Exam" any="All exams" options={['GRE', 'TOEFL']} value={scope} set={filter} />
      </div>
      {!notes.length && (
        <Empty to="/learn" action="Browse the playbook">
          Open a lesson or a reviewed answer. Use its bookmark or add a note to return here.
        </Empty>
      )}
      {notes.map((n) => {
        const q = bank.find((x) => x.id === n.id),
          l = lessons.find((x) => x.id === n.id)
        if (!q && !l) return null
        if (scope && scope !== (q || l)?.exam) return null
        if (![q?.stem, l?.title, n.text, q?.topic].join(' ').toLowerCase().includes(query.toLowerCase()))
          return null
        return (
          <div key={n.id} className="panel stack">
            <small>
              {(q || l)?.exam} · {(q || l)?.section}
            </small>
            {q ? (
              <button onClick={() => start([q])}>{q.stem}</button>
            ) : (
              <Link to={'/learn/' + n.id}>{l?.title}</Link>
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
