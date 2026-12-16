import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../db'
import { display, label, type Q, type Result } from '../domain'
import { useBank, useStart, useRuns } from '../store'
import { diagnose, grade, transcript } from '../engine/grading'
import { Empty, Head, pct } from '../ui'
import { Lookup } from './Lookup'
import { AIReview } from './AI'
import { Recording } from './Media'
import { Scores } from './Study'
import { DataView } from './Inputs'
export function Notes({ id }: { id: string }) {
  const note = useLiveQuery(() => db.notes.get(id), [id])
  return (
    <div className="row">
      <button onClick={() => db.notes.put({ id, text: note?.text || '', saved: !note?.saved })}>
        {note?.saved ? 'Remove bookmark' : 'Bookmark'}
      </button>
      <input
        aria-label="Personal note"
        placeholder="Add a personal note"
        defaultValue={note?.text}
        key={String(!!note)}
        onBlur={(e) => db.notes.put({ id, text: e.target.value, saved: !!note?.saved })}
      />
    </div>
  )
}
export function Feedback({ q, v, result }: { q: Q; v: string[]; result?: Result }) {
  const { points, total } = grade(q, v),
    d = result?.diagnosis ?? diagnose(q, v, q.target, [], [])
  const start = useStart(),
    bank = useBank(),
    follow = bank.filter((x) => d.follow.includes(x.id))
  return (
    <div className="stack feedback">
      <h3 className={total ? (points === total ? 'good' : 'bad') : ''}>
        {total ? (points === total ? 'Correct' : 'Needs review') : 'Self-assessment'}{' '}
        {total ? points + ' / ' + total : ''}
      </h3>
      {q.audio && <p>Transcript · {q.audio.turns.join(' ')}</p>}
      {q.interaction.kind !== 'record' && (
        <div className="prose">
          <b>Your answer</b> · {display(q, v)}
        </div>
      )}
      {total > 0 && (
        <>
          <div>
            <b>Correct answer</b> · {display(q, q.answer)}
          </div>
          {result && (
            <div className="well">
              <b>Likely cause · {label(d.cause)}</b>
              <p>{d.evidence.join(' ')}</p>
              {d.factors.map((x) => (
                <span className="badge" key={x}>
                  {label(x)}
                </span>
              ))}
            </div>
          )}
          {d.why && <p>Why it was tempting · {d.why}</p>}
        </>
      )}
      <div>
        <b>Method</b>
        <p>{q.explanation}</p>
      </div>
      <div>
        <b>Fast method</b>
        <p>{q.fast}</p>
      </div>
      {q.rubric && (
        <div className="well stack">
          <h3>Self-review</h3>
          {q.rubric.map((x) => (
            <label key={x} className="row">
              <input type="checkbox" />
              {x}
            </label>
          ))}
          <p>Model / response plan · {q.model}</p>
          {result && <Assessment result={result} />}
        </div>
      )}
      <div className="row">
        <Link to={'/learn/' + q.lesson}>Related lesson · {label(q.skill)}</Link>
        {follow.length > 0 && (
          <>
            <button onClick={() => start(follow)}>Practise {follow.length} follow-up drills</button>
            {follow.some((x) => x.skill !== q.skill) && (
              <small>Includes closely related topics because this skill has limited matches.</small>
            )}
          </>
        )}
      </div>
      {result && (
        <>
          <Notes id={q.id} />
          <Lookup />
          <AIReview a={result} />
        </>
      )}
    </div>
  )
}
function Assessment({ result: a }: { result: Result }) {
  const [text, set] = useState(a.transcript || ''),
    gre = a.q.exam === 'GRE',
    comp = a.q.type === 'repeat' ? transcript(a.q.audio!.turns.join(' '), text) : undefined
  return (
    <>
      {a.q.interaction.kind === 'record' && (
        <>
          {a.value[0] && <Recording id={a.value[0]} />}
          <label>
            Manual transcript
            <textarea
              value={text}
              onChange={(e) => set(e.target.value)}
              onBlur={() => db.attempts.update(a.id, { transcript: text })}
            />
          </label>
          {a.q.type === 'repeat' && (
            <p>
              {comp
                ? comp.accuracy + '% word accuracy · ' + comp.changes.join(' · ')
                : 'Repeat accuracy unassessed'}
            </p>
          )}
        </>
      )}
      <label>
        Self-rating
        <select
          value={a.self ?? ''}
          onChange={(e) =>
            db.attempts.update(a.id, { self: e.target.value === '' ? undefined : Number(e.target.value) })
          }
        >
          <option value="">Unassessed</option>
          {Array.from({ length: gre ? 13 : 11 }, (_, i) => i / 2 + (gre ? 0 : 1)).map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <small>
        Use the upper range for a fully developed, clear response and the middle range for partial
        development. Your rating is a personal reflection.
      </small>
    </>
  )
}
export function History() {
  const runs = useRuns()
  return (
    <>
      <Head title="Review history" />
      <section className="panel stack">
        {runs.length ? (
          runs.map((r) => (
            <Link
              className="row spread line"
              key={r.id}
              to={(r.state === 'completed' ? '/results/' : '/exam/') + r.id}
            >
              {r.title} · {label(r.state)}
              <small>{new Date(r.updated).toLocaleString()}</small>
            </Link>
          ))
        ) : (
          <Empty>Your submitted sessions will appear here.</Empty>
        )}
      </section>
    </>
  )
}
export default function Results() {
  const { sessionId = '' } = useParams(),
    r = useLiveQuery(() => db.runs.get(sessionId), [sessionId]),
    a = useLiveQuery(
      () =>
        db.attempts
          .where('session')
          .equals(sessionId)
          .toArray()
          .then((rows) =>
            rows.sort(
              (x, y) =>
                (r?.pool.findIndex((q) => q.id === x.q.id) ?? 0) -
                (r?.pool.findIndex((q) => q.id === y.q.id) ?? 0),
            ),
          ),
      [sessionId, r?.id],
      [],
    ),
    start = useStart()
  const [pos, set] = useState(0),
    x = a[pos],
    available = useBank(),
    byId = new Map(available.map((q) => [q.id, q]))
  if (!r || r.state !== 'completed' || !x)
    return (
      <Empty to="/review" action="View sessions">
        Complete a session to unlock its report.
      </Empty>
    )
  const total = a.reduce((t, y) => t + y.total, 0),
    points = a.reduce((t, y) => t + y.points, 0),
    wrong = a.filter((y) => y.points < y.total && byId.get(y.q.id)?.version === y.q.version)
  return (
    <>
      <Head
        title={r.title + ' results'}
        sub={
          total
            ? points + ' of ' + total + ' objective points · ' + pct(points, total) + ' accuracy'
            : 'Open responses require assessment'
        }
      >
        {wrong.length > 0 && (
          <button className="primary" onClick={() => start(wrong.map((y) => y.q))}>
            Retry incorrect ({wrong.length})
          </button>
        )}
      </Head>
      {r.mode === 'mock' && <Scores rows={a} />}
      {r.mode === 'daily' && (
        <div className="panel stack">
          <h2>Daily recap</h2>
          <p>
            {a.filter((y) => y.first && y.total && y.points === y.total && !y.assisted).length} independent
            first successes · {wrong.length} scheduled for review
          </p>
          <Link to="/daily?tomorrow=1">Prepare tomorrow’s session</Link>
        </div>
      )}
      <div className="panel stack">
        <div className="row">
          {Object.entries(r.route).map(([k, v]) => (
            <span key={k} className="badge">
              {k} · {v} route
            </span>
          ))}
        </div>
        <div className="row">
          {a.map((y, i) => (
            <button
              key={y.id}
              className={
                (pos === i ? 'selected ' : '') + (y.total ? (y.points === y.total ? 'good' : 'bad') : '')
              }
              onClick={() => set(i)}
            >
              {i + 1} {y.total ? (y.points === y.total ? '✓' : '×') : '○'}
            </button>
          ))}
        </div>
        <small>
          {x.q.exam} / {x.q.section} · {label(x.q.skill)} · {x.assisted ? 'Assisted' : 'Independent'} ·{' '}
          {Math.round(x.seconds)}s / {x.q.target}s
        </small>
        <p className="prose">{x.q.passage}</p>
        <DataView q={x.q} />
        <h2>{x.q.stem}</h2>
        <Feedback key={x.id} result={x} q={x.q} v={x.value} />
      </div>
    </>
  )
}
