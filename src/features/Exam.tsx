import { useEffect, useState, useRef } from 'react'
import { useParams, Link, Navigate } from 'react-router-dom'
import { Flag, Calculator as Calc, EyeOff, Eye, Pause } from 'lucide-react'
import { db } from '../db'
import { type Run, current, strict, label } from '../domain'
import { update, type Action } from '../engine/session'
import { remaining, canBack, hasAnswer, responseState } from '../engine/grading'
import { planning } from '../engine/lab'
import { hints } from '../engine/hints'
import { stepName } from '../engine/coaching'
import { library, warn } from '../store'
import { Lookup } from './Lookup'
import { Media } from './Media'
import { Feedback } from './Review'
import { Calculator, DataView, Inputs } from './Inputs'
import { Empty, format } from '../ui'
export default function Exam() {
  const { sessionId = '' } = useParams(),
    [r, set] = useState<Run>(),
    [now, clock] = useState(Date.now()),
    [grid, show] = useState(false),
    [calc, toggle] = useState(false),
    [missing, fail] = useState(false)
  const [busy, setBusy] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const review = useRef<HTMLButtonElement>(null)
  const calculator = useRef<HTMLButtonElement>(null)
  const keypad = useRef<HTMLDivElement>(null)
  const overview = useRef<HTMLDivElement>(null)
  const [fullscreen, expand] = useState(false)
  useEffect(() => {
    const changed = () => expand(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', changed)
    return () => {
      document.removeEventListener('fullscreenchange', changed)
      if (document.fullscreenElement === document.documentElement) void document.exitFullscreen().catch(warn)
    }
  }, [])
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [r?.state, r?.block, r?.pos])
  useEffect(() => {
    if (calc) keypad.current?.querySelector('input')?.focus()
  }, [calc])
  useEffect(() => {
    if (grid) overview.current?.querySelector('button')?.focus()
  }, [grid])
  const [draft, change] = useState<Record<string, string[]>>({})
  const revision = useRef(0),
    queue = useRef(Promise.resolve()),
    bank = library((s) => s.bank)
  useEffect(() => {
    db.runs
      .get(sessionId)
      .then((run) => {
        if (run) {
          revision.current = run.revision
          set(run)
        } else fail(true)
      })
      .catch(warn)
    const t = setInterval(() => clock(Date.now()), 500)
    return () => clearInterval(t)
  }, [sessionId])
  function act(action: Action, v: string[] = [], blob?: Blob) {
    const at = Date.now()
    const task = queue.current.then(async () => {
      const next = await update(sessionId, revision.current, action, v, bank, at, blob)
      revision.current = next.revision
      if (next.state !== 'active') {
        show(false)
        toggle(false)
      }
      set(next)
    })
    const media = ['audio', 'played', 'recording'].includes(action)
    queue.current = task.catch((e) => {
      if (!media) warn(e)
    })
    return media ? task : queue.current
  }
  const left = r ? remaining(r, now) : Infinity
  useEffect(() => {
    if (r?.state === 'active' && left === 0) void act('submit')
  }, [left, r?.state])
  if (!r) return missing ? <Empty>Session not found.</Empty> : <p>Restoring session…</p>
  if (r.state === 'completed') return <Navigate replace to={'/results/' + sessionId} />
  if (r.state === 'abandoned' || r.state === 'failure')
    return (
      <Empty to="/practice">
        Session stopped. A media interruption does not count as an academic error. Try untimed practice.
      </Empty>
    )
  const q = current(r)
  if (!q) return <Empty>Missing snapshot. Restore your backup from Settings.</Empty>
  const cues = strict(r) ? [] : hints(q)
  const id = q.id,
    v = draft[id] ?? r.answers[id] ?? [],
    exam = strict(r),
    back = canBack(r),
    tutor = ['daily', 'practice'].includes(r.mode),
    checked = r.checked.includes(id),
    count = r.ids.length,
    status = (x: string) =>
      responseState(
        r.pool.find((item) => item.id === x)!,
        draft[x] ?? r.answers[x],
      ),
    partial = r.ids.filter((x) => status(x) === 'Partial').length,
    unanswered = r.ids.filter((x) => status(x) === 'Unanswered').length
  const go = (p: number) => {
    if (p === r.pos) heading.current?.focus()
    show(false)
    toggle(false)
    void act('goto', [String(p)])
  }
  const mediaLocked = exam && q.audio && (r.audio[q.audio.id] !== 'done' || q.interaction.kind === 'record')
  const answer = (x: string[]) => {
    change((old) => ({ ...old, [id]: x }))
    void act('answer', x)
  }
  const abandon = (
    <button
      onClick={() => {
        if (confirm('End this session without scoring the current section?')) void act('abandon')
      }}
    >
      End session
    </button>
  )
  if (r.state !== 'active')
    return (
      <div className="exam">
        <section className="panel stack">
          <small>{r.title}</small>
          <h1 ref={heading} tabIndex={-1}>
            {r.state === 'paused' ? 'Paused' : r.block}
          </h1>
          {exam && (
            <p>
              Section {r.completed.length + 1} of {r.order.length} · {r.completed.length} locked
            </p>
          )}
          <p>
            {count} screens ·{' '}
            {r.state === 'paused' && r.deadline
              ? format(left / 1000) + ' remaining'
              : r.seconds
                ? format(r.seconds)
                : 'Untimed'}{' '}
            · {back ? 'Review allowed within this block' : 'Forward only. Audio plays once.'}
          </p>
          <p>Submitted sections lock permanently. Timed assessments continue in background tabs.</p>
          <div className="row">
            <button className="primary" onClick={() => act(r.state === 'paused' ? 'resume' : 'start')}>
              {r.state === 'paused' ? 'Resume' : 'Begin section'}
            </button>
            {abandon}
          </div>
        </section>
      </div>
    )
  return (
    <div className="exam stack">
      <header className="row spread">
        <div>
          <small>
            {exam
              ? 'Section ' + (r.completed.length + 1) + ' of ' + r.order.length
              : r.mode === 'quiz'
                ? 'Quiz'
                : 'Practice'}{' '}
            · {q.exam} · {q.section} · {responseState(q, v)}
          </small>
          <h2 ref={heading} tabIndex={-1}>
            {r.block} · {r.pos + 1} / {count}
          </h2>
        </div>
        <div className="row">
          {exam && document.fullscreenEnabled && (
            <button
              aria-pressed={fullscreen}
              onClick={() =>
                void (
                  fullscreen ? document.exitFullscreen() : document.documentElement.requestFullscreen()
                ).catch(warn)
              }
            >
              {fullscreen ? 'Exit full screen' : 'Full screen'}
            </button>
          )}
          {q.exam === 'GRE' && q.section === 'Quant' && (
            <button
              ref={calculator}
              aria-expanded={calc}
              onClick={() => {
                show(false)
                toggle(!calc)
              }}
            >
              <Calc /> Calculator
            </button>
          )}
          {!exam && !busy && (
            <button onClick={() => act('pause')}>
              <Pause /> Pause
            </button>
          )}
          {r.deadline > 0 && (
            <button
              aria-label={r.hidden ? 'Show timer' : 'Hide timer, ' + format(left / 1000) + ' remaining'}
              style={{ fontVariantNumeric: 'tabular-nums' }}
              onClick={() => act('hide')}
            >
              {r.hidden ? (
                <>
                  <Eye /> Show timer
                </>
              ) : (
                <>
                  <EyeOff /> Time left {format(left / 1000)}
                </>
              )}
            </button>
          )}
          {!exam && !busy && (
            <Link to="/dashboard" onClick={() => act('pause')}>
              Save & exit
            </Link>
          )}
          {!busy && abandon}
        </div>
      </header>
      <span className="sr-only" role="status">
        {!r.hidden && [300, 60, 10].includes(Math.ceil(left / 1000))
          ? Math.ceil(left / 1000) + ' seconds remaining'
          : ''}
      </span>
      <progress aria-label="Question progress" value={r.pos + 1} max={count} />
      {calc && q.exam === 'GRE' && q.section === 'Quant' && (
        <div
          ref={keypad}
          role="region"
          aria-label="Calculator"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              toggle(false)
              calculator.current?.focus()
            }
          }}
        >
          <Calculator
            transfer={!checked && q.interaction.kind === 'numeric' ? (x) => answer([x]) : undefined}
          />
        </div>
      )}
      {grid && back && !busy && (
        <div
          className="panel row"
          role="group"
          aria-label="Review answers"
          ref={overview}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              show(false)
              review.current?.focus()
            }
          }}
        >
          {r.ids.map((x, i) => (
            <button
              key={x}
              aria-current={i === r.pos ? 'step' : undefined}
              aria-label={
                'Question ' +
                (i + 1) +
                (', ' + status(x).toLowerCase()) +
                (r.flags.includes(x) ? ', marked' : '')
              }
              className={hasAnswer(r.answers[x]) ? 'selected' : ''}
              onClick={() => go(i)}
            >
              {i + 1}
              {r.flags.includes(x) ? ' ⚑' : ''}
              {status(x) === 'Answered' ? ' ✓' : status(x) === 'Partial' ? ' ◐' : ''}
            </button>
          ))}
        </div>
      )}
      <div className={q.passage ? 'split' : ''}>
        {q.passage && (
          <article aria-label="Reading passage" className="panel prose">
            {q.interaction.kind === 'sentence' &&
            q.interaction.options.every((o) => q.passage!.includes(o.text))
              ? q.interaction.options
                  .slice()
                  .sort((a, b) => q.passage!.indexOf(a.text) - q.passage!.indexOf(b.text))
                  .map((o) => (
                    <span key={o.id}>
                      <button
                        className="passageSentence"
                        aria-pressed={v[0] === o.id}
                        disabled={checked}
                        onClick={() => answer([o.id])}
                      >
                        {o.text}
                      </button>{' '}
                    </span>
                  ))
              : q.passage}
          </article>
        )}
        <section className="panel stack" key={q.id}>
          <small>
            {q.type === 'words' ? 'Complete the Words' : label(q.type)} · {exam ? q.section : label(q.skill)}
          </small>
          {!exam && r.coaching?.kind === 'remediation' && !r.coaching.recovery && (
            <p className="well">{stepName(r.pos, q)}</p>
          )}
          {q.audio && <Media onBusy={setBusy} run={r} act={act} now={now} />}
          {!mediaLocked && (
            <>
              <DataView q={q} />
              {q.type !== 'words' && <h2 className="prose">{q.stem}</h2>}
              {tutor && planning[q.type] && (
                <details className="well">
                  <summary>Plan your response</summary>
                  <ol>
                    {planning[q.type].map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ol>
                  <small>Use the scratchpad below to save your outline with this session.</small>
                </details>
              )}
              <Inputs
                q={q}
                v={v}
                locked={checked}
                exam={exam || (r.mode === 'quiz' && !!r.seconds)}
                set={answer}
              />
            </>
          )}
          {!exam && !checked && !(r.hints[id] >= 5) && !['record', 'essay'].includes(q.interaction.kind) && (
            <label className="confidence">
              Confidence (optional)
              <select value={r.certainty?.[id] ?? ''} onChange={(e) => act('certainty', [e.target.value])}>
                <option value="">Not recorded</option>
                <option value="1">Guessed</option>
                <option value="2">Somewhat confident</option>
                <option value="3">Confident</option>
              </select>
            </label>
          )}
          {tutor && !busy && !q.audio && (
            <Lookup
              onUse={() => {
                if (!checked) void act('lookup')
                void act('pause')
              }}
            />
          )}
          {tutor && !busy && !checked && q.interaction.kind !== 'record' && (
            <div className="row">
              <button onClick={() => act('hint')} disabled={r.hints[id] >= 5}>
                {r.hints[id] >= 5
                  ? 'Solution shown'
                  : r.hints[id] === 4
                    ? 'Reveal full solution'
                    : 'Show hint ' + ((r.hints[id] || 0) + 1)}
              </button>
              <button className="primary" onClick={() => act('check')} disabled={!hasAnswer(v)}>
                Check answer
              </button>
              {cues.slice(0, r.hints[id] || 0).map((hint, i) => (
                <p key={i}>{hint}</p>
              ))}
            </div>
          )}
          {!exam && checked && <Feedback q={q} v={v} />}
          {!exam && !busy && (
            <details>
              <summary>Scratchpad & outline</summary>
              <textarea
                defaultValue={r.notes[id]}
                aria-label="Scratchpad"
                onChange={(e) => act('note', [e.target.value])}
              />
            </details>
          )}
        </section>
      </div>
      <footer className="row spread">
        <div className="row">
          {back && !busy && (
            <>
              <button disabled={r.pos === 0} onClick={() => go(r.pos - 1)}>
                Previous
              </button>
              <button aria-pressed={r.flags.includes(id)} onClick={() => act('mark')}>
                <Flag />
                {r.flags.includes(id) ? 'Unmark' : 'Mark'}
              </button>
              <button
                ref={review}
                aria-expanded={grid}
                onClick={() => {
                  toggle(false)
                  show(!grid)
                }}
              >
                Review · {unanswered} unanswered {partial > 0 && ' · ' + partial + ' partial'}
              </button>
            </>
          )}
        </div>
        <div className="row">
          {!busy && !mediaLocked && (back || r.pos === count - 1) && (
            <button
              className={r.pos === count - 1 ? 'primary' : ''}
              onClick={() => {
                if (
                  confirm(
                    'Submit and lock this block? ' + unanswered + ' unanswered, ' + partial + ' partial.',
                  )
                )
                  void act('submit')
              }}
            >
              Submit section
            </button>
          )}
          {!busy && !mediaLocked && r.pos < count - 1 && (
            <button className="primary" onClick={() => go(r.pos + 1)}>
              Next
            </button>
          )}
        </div>
      </footer>
    </div>
  )
}
