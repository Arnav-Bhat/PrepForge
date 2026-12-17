import WritingFeedback from './WritingFeedback'
import { Revision } from './Lab'
import Grammar from './Grammar'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../db'
import { allOptions, display, label, type Q, type Result } from '../domain'
import { causes, help, intervention, drills, stepName } from '../engine/coaching'
import { requires } from '../engine/skills'
import { ScoreProgress } from './ScoreProgress'
import { useBank, useStart, useRuns, useHistory, warn } from '../store'
import { diagnose, grade, transcript } from '../engine/grading'
import { Empty, Head, pct } from '../ui'
import { Lookup } from './Lookup'
import { AIReview } from './AI'
import { Recording } from './Media'
import { Scores } from './Study'
import { DataView, Restored } from './Inputs'
export function Notes({ id }: { id: string }) {
  return <NoteEditor key={id} id={id} />
}
function NoteEditor({ id }: { id: string }) {
  const note = useLiveQuery(async () => (await db.notes.get(id)) ?? null, [id])
  if (note === undefined) return null
  const update = (text?: string) =>
    db
      .transaction('rw', db.notes, async () => {
        const previous = await db.notes.get(id)
        const saved = text === undefined ? !previous?.saved : !!previous?.saved
        const content = text ?? previous?.text ?? ''
        if (!saved && !content.trim()) await db.notes.delete(id)
        else await db.notes.put({ id, text: content, saved })
      })
      .catch(warn)
  return (
    <div className="row">
      <button onClick={() => update()}>{note?.saved ? 'Remove bookmark' : 'Bookmark'}</button>
      <input
        aria-label="Personal note"
        placeholder="Add a personal note"
        defaultValue={note?.text}
        onBlur={(e) => {
          if (e.target.value !== (note?.text ?? '')) void update(e.target.value)
        }}
      />
    </div>
  )
}
export function Feedback({ q, v, result }: { q: Q; v: string[]; result?: Result }) {
  const { points, total } = grade(q, v),
    d = result?.diagnosis ?? diagnose(q, v, q.target, [], [])
  const start = useStart(),
    bank = useBank(),
    follow = d.follow.flatMap((id) => bank.find((q) => q.id === id) || [])
  const card = useLiveQuery(() => db.cards.get('mistake:' + q.id), [q.id])
  const correction = result?.diagnosis.correction
  async function correct(value: string) {
    if (!result) return
    const seen = new Set((await db.attempts.orderBy('q.id').uniqueKeys()).map(String))
    await db.attempts.update(result.id, {
      diagnosis: {
        ...result.diagnosis,
        correction: value,
        intervention: intervention(value || d.cause, q),
        follow: drills(q, bank, seen, value),
      },
    })
  }
  return (
    <div className="stack feedback">
      <h3 className={total ? (points === total ? 'good' : 'bad') : ''}>
        {total ? (points === total ? 'Correct' : 'Needs review') : 'Self-assessment'}{' '}
        {total ? points + ' / ' + total : ''}
      </h3>
      {q.audio && <p>Transcript · {q.audio.turns.join(' ')}</p>}
      {q.type === 'words' && <Restored q={q} v={v} />}
      {q.type !== 'words' && q.interaction.kind !== 'record' && (
        <div className="prose">
          <b>Your answer</b> · {display(q, v)}
        </div>
      )}
      {total > 0 && (
        <>
          {q.type !== 'words' && (
            <div>
              <b>Correct answer</b> · {display(q, q.answer)}
            </div>
          )}
          {result && points < total && (
            <div className="well">
              <b>Likely cause · {label(correction || d.cause)}</b>
              <small> · A hypothesis from this response. Correct it below.</small>
              <p>{d.evidence.join(' ')}</p>
              <p>
                {help[result.hintLevel ?? (result.assisted ? 1 : 0)]} · {d.confidence}
              </p>
              {result.diagnosis.alternatives?.length ? (
                <small>Other possibilities · {result.diagnosis.alternatives.map(label).join(', ')}</small>
              ) : null}
              <p>
                <b>Next step</b> ·{' '}
                {q.type === 'words'
                  ? intervention(correction || d.cause, q)
                  : result.diagnosis.intervention || intervention(d.cause, q)}
              </p>
              <label>
                My assessment
                <select value={correction || ''} onChange={(e) => correct(e.target.value)}>
                  <option value="">Keep the suggested reason</option>
                  {Object.keys(causes).map((x) => (
                    <option value={x} key={x}>
                      {label(x)}
                    </option>
                  ))}
                </select>
              </label>
              {card && <p>Scheduled review · {card.due}</p>}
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
      {q.type !== 'words' && (
        <div>
          <b>Method</b>
          <p>{q.explanation}</p>
        </div>
      )}
      {q.fast !== q.explanation && (
        <div>
          <b>Fast method</b>
          <p>{q.fast}</p>
        </div>
      )}
      {total > 0 && (
        <details className="well">
          <summary>Reasoning and alternatives · {q.target} s</summary>
          {q.quality?.alternative && (
            <p>
              <strong>Another method</strong> · {q.quality.alternative}
            </p>
          )}
          <p>{q.quality?.misconception}</p>
          {allOptions(q).map((o) => (
            <p key={o.id}>
              <b>
                {v.includes(o.id) ? 'Your choice · ' : ''}
                {o.text}
              </b>{' '}
              · {q.answer.includes(o.id) ? 'Fits' : 'Rejected'} · {o.why}
            </p>
          ))}
          {q.interaction.kind === 'tokens' &&
            q.interaction.orders.map((ids, i) => <p key={i}>Accepted · {display(q, ids)}</p>)}
        </details>
      )}
      {result && q.interaction.kind === 'essay' && <WritingFeedback result={result} />}
      {result && q.interaction.kind === 'tokens' && points < total && (
        <Grammar key={q.id} question={q} value={v} />
      )}
      {q.rubric && (
        <div className="well stack">
          <h3>Self-review</h3>
          {q.rubric.map((x) => (
            <label key={x} className="row">
              <input
                type="checkbox"
                {...(result
                  ? {
                      defaultChecked: !!result.checkedCriteria?.includes(x),
                      onChange: () =>
                        db.transaction('rw', db.attempts, async () => {
                          const row = await db.attempts.get(result.id)
                          if (!row) return
                          const criteria = row.checkedCriteria || []
                          await db.attempts.update(row.id, {
                            checkedCriteria: criteria.includes(x)
                              ? criteria.filter((c) => c !== x)
                              : [...criteria, x],
                          })
                        }),
                    }
                  : {})}
              />
              {x}
            </label>
          ))}
          <p>Model / response plan · {q.model}</p>
          {result && <Assessment result={result} />}
        </div>
      )}
      <div className="row">
        <Link to={'/tutor/' + q.lesson}>Tutor guidance</Link>
        <Link to={'/learn/' + q.lesson}>Related lesson · {label(q.skill)}</Link>
        {follow.length > 0 && (
          <>
            <button
              onClick={() =>
                start(follow, 'practice', 'Recovery', 0, undefined, undefined, undefined, {
                  kind: 'remediation',
                  skill: q.skill,
                  origin: result?.id,
                })
              }
            >
              Practise {follow.length} follow-up drills
            </button>
            <ol>
              {follow.map((x, i) => (
                <li key={x.id}>{stepName(i, x)}</li>
              ))}
            </ol>
            {follow.some((x) => x.skill !== q.skill) && (
              <small>Includes closely related topics because this skill has limited matches.</small>
            )}
          </>
        )}
      </div>
      {result &&
      total > 0 &&
      follow.length < 3 &&
      (result.assisted || result.certainty === 1 || points < total || result.seconds > q.target) ? (
        <p>Fewer than three suitable drills are available. Revisit the lesson first.</p>
      ) : null}
      {result && (
        <>
          <Notes id={q.id} />
          <Lookup />
          {!total && <Revision result={result} />}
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
          <small>
            Transcript comparison measures word order and edits in your typed text. It cannot evaluate
            pronunciation or fluency. No automatic speech recognition is required.
          </small>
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
  const [scope, choose] = useState('All'),
    runs = useRuns().filter((r) => scope === 'All' || r.exam === scope),
    history = useHistory()
  return (
    <>
      <Head title="Review history" sub="Sessions for the current learner across both exams." />
      <div className="row">
        {['All', 'GRE', 'TOEFL'].map((k) => (
          <button className={k === scope ? 'selected' : ''} key={k} onClick={() => choose(k)}>
            {k}
          </button>
        ))}
      </div>
      <section className="panel stack">
        {runs.length ? (
          runs.map((r) => {
            const rows = history.filter((a) => a.session === r.id && a.total),
              total = rows.reduce((s, x) => s + x.total, 0)
            const name =
              r.exam + ' · ' + Array.from(new Set(r.pool.map((q) => q.section))).join(' / ') + ' · ' + r.title
            if (r.state === 'failure' || r.state === 'abandoned')
              return (
                <div className="line" key={r.id}>
                  {name} · {r.state === 'failure' ? 'Device interruption' : 'Ended early'} ·{' '}
                  {new Date(r.updated).toLocaleString()}
                </div>
              )
            return (
              <Link
                className="row spread line"
                key={r.id}
                to={(r.state === 'completed' ? '/results/' : '/exam/') + r.id}
              >
                {name} · {label(r.state)}{' '}
                {total && r.state === 'completed'
                  ? rows.reduce((s, x) => s + x.points, 0) + ' / ' + total + ' points'
                  : ''}
                <small>{new Date(r.updated).toLocaleString()}</small>
              </Link>
            )
          })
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
  const runs = useRuns(),
    history = useHistory()
  const [params] = useSearchParams()
  const [selected, set] = useState<number>(),
    [missed, filter] = useState(false)
  const pos =
      selected ??
      Math.max(
        0,
        a.findIndex((x) => x.q.id === params.get('item')),
      ),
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
      <small>
        {r.exam} · {a.length} screens · {Math.round(a.reduce((n, y) => n + y.seconds, 0))} seconds ·{' '}
        {a.filter((y) => !y.value.some(Boolean)).length} omitted
      </small>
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
      {r.coaching && (
        <section className="panel stack">
          <h2>
            {label(r.coaching.kind)} · {label(r.coaching.skill)}
          </h2>
          {!total ? (
            <p>Review against the task rubric before progressing.</p>
          ) : wrong.length || a.some((y) => y.assisted || y.certainty === 1) ? (
            <>
              <p>Practise the prerequisite with a worked example before an independent retry.</p>
              <Link to={'/learn/' + (requires[r.coaching.skill]?.[0] || r.coaching.skill)}>
                Review worked example
              </Link>
            </>
          ) : (
            <p>Independent success on this set. Check retention after a delay.</p>
          )}
          <Link to={'/tutor/' + r.coaching.skill}>Continue with tutor</Link>
          <Link to="/mistakes">Review schedule</Link>
        </section>
      )}
      {(r.mode === 'mock' || r.mode === 'section') && (
        <ScoreProgress exam={r.exam} runs={runs} history={history} session={r.id} />
      )}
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
          {a.some((y) => y.points < y.total) && (
            <button
              aria-pressed={missed}
              onClick={() => {
                filter(!missed)
                if (!missed) set(a.findIndex((y) => y.points < y.total))
              }}
            >
              {missed ? 'Show all' : 'Review missed'}
            </button>
          )}
          {a.map((y, i) =>
            missed && y.points === y.total ? null : (
              <button
                aria-current={pos === i ? 'step' : undefined}
                title={
                  !y.total
                    ? 'Self-review'
                    : !y.value.some(Boolean)
                      ? 'Omitted'
                      : y.points === y.total
                        ? 'Correct'
                        : y.points
                          ? 'Partial credit'
                          : 'Incorrect'
                }
                key={y.id}
                className={
                  (pos === i ? 'selected ' : '') + (y.total ? (y.points === y.total ? 'good' : 'bad') : '')
                }
                onClick={() => set(i)}
              >
                {i + 1}{' '}
                {y.total
                  ? y.points === y.total
                    ? '✓'
                    : !y.value.some(Boolean)
                      ? '–'
                      : y.points
                        ? '◐'
                        : '×'
                  : '○'}
              </button>
            ),
          )}
        </div>
        <small>
          {x.q.exam} / {x.q.section} · {label(x.q.skill)} ·{' '}
          {x.assisted ? 'Assisted' : x.certainty === 1 ? 'Guessed' : x.first ? 'Independent' : 'Repeat'} ·{' '}
          {Math.round(x.seconds)}s / {x.q.target}s
        </small>
        <p className="prose">{x.q.passage}</p>
        <DataView q={x.q} />
        <h2>{x.q.type === 'words' ? 'Complete the Words' : x.q.stem}</h2>
        <Feedback key={x.id} result={x} q={x.q} v={x.value} />
      </div>
    </>
  )
}
