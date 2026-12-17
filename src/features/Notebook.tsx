import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { download } from '../backup'
import { day, display, label, unique, type Result, type Card } from '../domain'
import { levelOf, ordinary } from '../engine/skills'
import { schedule } from '../engine/grading'
import { useHistory, useBank, useCards, useStart, warn } from '../store'
import { Head, Empty, Pick } from '../ui'
import { Notes } from './Review'
import { DataView } from './Inputs'

const dateOf = (r: Result) => day(0, new Date(r.at))
const confidence = (r: Result) => ['Unreported', 'Guessed', 'Unsure', 'Confident'][r.certainty ?? 0]
function signals(r: Result) {
  const tags: string[] = []
  if (r.points < r.total) tags.push(r.value.some(Boolean) ? 'Incorrect' : 'Omitted')
  if (r.assisted || r.hintLevel) tags.push('Assisted')
  if (r.certainty === 1) tags.push('Guessed')
  if (r.seconds > r.q.target) tags.push('Slow')
  return tags
}

function Revision({ r, card }: { r: Result; card?: Card }) {
  const [due, change] = useState(card?.due ?? day(1))
  const [saved, setSaved] = useState(false)
  async function save() {
    await db.transaction('rw', db.cards, async () => {
      const id = 'mistake:' + r.q.id
      const old = await db.cards.get(id)
      if (old) await db.cards.update(id, { due })
      else
        await db.cards.add({
          ...schedule(id, 'mistake', r.id, undefined, r.points < r.total ? 0 : 1, 'recall', dateOf(r)),
          due,
        })
    })
    setSaved(true)
  }
  return (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault()
        void save().catch(warn)
      }}
    >
      <label>
        Next revision
        <input
          type="date"
          required
          value={due}
          onChange={(e) => {
            change(e.target.value)
            setSaved(false)
          }}
        />
      </label>
      <button type="submit">Save revision</button>
      <small role="status">
        {saved ? 'Revision saved · ' : ''}
        {card ? 'Due ' + card.due : 'Unscheduled'}
      </small>
    </form>
  )
}

export default function Notebook() {
  const history = useHistory(),
    bank = useBank(),
    cards = useCards(),
    start = useStart()
  const notes = useLiveQuery(() => db.notes.toArray(), [], [])
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [limit, setLimit] = useState(20)
  const byId = useMemo(() => new Map(bank.map((q) => [q.id, q])), [bank])
  const today = day()
  const entries = useMemo(() => {
    const cardMap = new Map(cards.filter((c) => c.kind === 'mistake').map((c) => [c.id, c]))
    const same = Object.groupBy(history, (r) => r.q.id)
    const drills = Object.groupBy(
      history.filter((r) => r.coaching?.kind === 'remediation'),
      (r) => r.coaching!.origin ?? '',
    )
    return history
      .flatMap((r) => {
        const tags = signals(r)
        if (!r.total || !tags.length || !ordinary(r.q)) return []
        const q = r.q,
          current = byId.get(q.id),
          retry = current?.version === q.version ? current : undefined
        const card = cardMap.get('mistake:' + q.id)
        const revisions = (same[q.id] ?? []).filter(
          (x) => x.at > r.at && x.q.version === q.version && x.total,
        )
        const recovery = drills[r.id] ?? []
        const latest = revisions.at(-1)
        const status =
          latest &&
          latest.points === latest.total &&
          !latest.assisted &&
          !latest.hintLevel &&
          latest.certainty !== 1
            ? dateOf(latest) > dateOf(r)
              ? 'Delayed success'
              : 'Same-day success'
            : latest
              ? 'Retry needed'
              : recovery.length
                ? 'Drills attempted'
                : 'Pending'
        const revision = !card
          ? 'Unscheduled'
          : card.due < today
            ? 'Overdue'
            : card.due === today
              ? 'Due today'
              : 'Upcoming'
        const fields: Record<string, string[]> = {
          Exam: [q.exam],
          Section: [q.section],
          Topic: [q.topic],
          Skill: [q.skill],
          Diagnosis: unique([r.diagnosis.cause, ...r.diagnosis.factors]),
          Difficulty: [String(levelOf(q))],
          Date: [dateOf(r)],
          Confidence: [confidence(r)],
          Signal: tags,
          Recovery: [status],
          Revision: [revision],
        }
        return [{ r, card, retry, tags, fields, status, revisions, recovery }]
      })
      .reverse()
  }, [history, byId, cards, today])
  const list = entries.filter(({ fields }) =>
    Object.entries(filters).every(([key, value]) => !value || fields[key].includes(value)),
  )
  const selected = Array.from(
    new Map(list.flatMap(({ retry }) => (retry ? [[retry.id, retry] as const] : []))).values(),
  )
  const ids = new Set(list.map(({ r }) => r.q.id))
  const exported = notes
    .filter((n) => ids.has(n.id) && n.text.trim())
    .map((n) => ({ question: n.id, note: n.text }))
  const recurring = Object.values(
    Object.groupBy(
      list.filter((x) => x.r.points < x.r.total),
      ({ r }) => [r.q.exam, r.q.skill, r.diagnosis.cause].join('/'),
    ),
  )
    .filter((group) => group!.length > 1)
    .sort((a, b) => b!.length - a!.length)
  return (
    <>
      <Head
        title="Mistake notebook"
        sub="Review errors, guesses, assisted responses and attempts over target time."
      >
        <button
          disabled={!exported.length}
          onClick={() => download('study-notes-' + today + '.json', exported)}
        >
          Export notes only
        </button>
        <button className="primary" disabled={!selected.length} onClick={() => start(selected.slice(0, 10))}>
          Retry selection ({Math.min(10, selected.length)})
        </button>
      </Head>
      {!entries.length ? (
        <Empty>Complete a practice set to collect questions for review.</Empty>
      ) : (
        <>
          <section className="panel stack">
            <div className="row spread">
              <b>
                {list.length} of {entries.length} entries
              </b>
              <button
                onClick={() => {
                  setFilters({})
                  setLimit(20)
                }}
              >
                Clear filters
              </button>
            </div>
            <div className="grid3">
              {['Exam', 'Signal', 'Revision'].map((name) => (
                <Pick
                  key={name}
                  name={name}
                  any="All"
                  value={filters[name] || ''}
                  options={unique(entries.flatMap((e) => e.fields[name])).sort()}
                  set={(value) => {
                    setFilters({ ...filters, [name]: value })
                    setLimit(20)
                  }}
                />
              ))}
            </div>
            <details>
              <summary>More filters · topic, diagnosis and recovery</summary>
              <div className="grid3">
                {Object.keys(entries[0].fields)
                  .filter((k) => !['Exam', 'Signal', 'Revision'].includes(k))
                  .map((name) => (
                    <Pick
                      key={name}
                      name={name}
                      any="All"
                      value={filters[name] || ''}
                      options={unique(entries.flatMap((e) => e.fields[name])).sort()}
                      set={(value) => {
                        setFilters({ ...filters, [name]: value })
                        setLimit(20)
                      }}
                    />
                  ))}
              </div>
            </details>
            <small>
              Retry uses the first ten matching available questions. Export includes only your written notes
              and the matching question IDs. Revision dates apply to all attempts on that question.
            </small>
            {recurring.length > 0 && (
              <details>
                <summary>Recurring errors ({recurring.length})</summary>
                {recurring.map((group) => {
                  const { r } = group![0]
                  return (
                    <p key={r.id}>
                      {label(r.q.skill)} · {label(r.diagnosis.cause)} · {group!.length} errors from{' '}
                      {dateOf(group!.at(-1)!.r)} to {dateOf(r)}
                    </p>
                  )
                })}
              </details>
            )}
          </section>
          {!list.length && <Empty>No matching entries. Try clearing the filters.</Empty>}
          {list.slice(0, limit).map(({ r, card, tags, retry, status, revisions, recovery }) => {
            const q = r.q,
              d = r.diagnosis
            const follow = unique(d.follow).flatMap((id) => {
              const x = byId.get(id)
              return x && x.id !== q.id && x.exam === q.exam ? [x] : []
            })
            return (
              <article key={r.id} className="panel stack">
                <small>
                  {dateOf(r)} · {q.exam} / {q.section} · {label(q.skill)} · Level {levelOf(q)} ·{' '}
                  {Math.round(r.seconds)}s / {q.target}s
                </small>
                <div className="row">
                  {tags.map((t) => (
                    <span key={t} className="badge">
                      {t}
                    </span>
                  ))}
                  <small>
                    {status} · Confidence {confidence(r).toLowerCase()}
                  </small>
                </div>
                <h3>{q.stem}</h3>
                <details>
                  <summary>Original response and explanation</summary>
                  {q.passage && <p className="prose">{q.passage}</p>}
                  {q.audio && <p>{q.audio.turns.join(' ')}</p>}
                  <DataView q={q} />
                  <p>
                    <b>Your answer</b> · {display(q, r.value)}
                  </p>
                  <p>
                    <b>Correct answer</b> · {display(q, q.answer)}
                  </p>
                  <p>{q.explanation}</p>
                  <p>{q.fast}</p>
                </details>
                <div className="well">
                  <b>Likely cause · {label(d.cause)}</b>
                  <p>{d.evidence.join(' ')}</p>
                  {d.correction && <p>{d.correction}</p>}
                  {d.why && <p>{d.why}</p>}
                </div>
                <div className="row">
                  <Link to={'/results/' + r.session}>View analysis</Link>
                  <Link to={'/learn/' + q.lesson}>Related lesson · {label(q.skill)}</Link>
                  {retry ? (
                    <button onClick={() => start([retry])}>Retry</button>
                  ) : (
                    <small>Original version unavailable for retry.</small>
                  )}
                  {follow.length > 0 && (
                    <button
                      onClick={() =>
                        start(follow, 'practice', 'Recovery', 0, undefined, undefined, undefined, {
                          kind: 'remediation',
                          skill: q.skill,
                          origin: r.id,
                        })
                      }
                    >
                      Practise {follow.length} follow-up drills
                    </button>
                  )}
                </div>
                {follow.length < 3 && (
                  <small>Only {follow.length} of 3 suggested drills are available for practice.</small>
                )}
                <details>
                  <summary>Recovery history ({revisions.length + recovery.length})</summary>
                  {!revisions.length && !recovery.length && (
                    <p>Try the follow-up exercises, then retry this question on a later day.</p>
                  )}
                  {[...revisions, ...recovery]
                    .sort((a, b) => b.at - a.at)
                    .map((x) => (
                      <p key={x.id}>
                        <Link to={'/results/' + x.session}>
                          {dateOf(x)} · {x.q.id === q.id ? 'Retry' : 'Drill'} · {label(x.q.skill)}
                        </Link>{' '}
                        · {x.points}/{x.total} · {signals(x).join(' · ') || 'Independent'}
                      </p>
                    ))}
                </details>
                <Revision r={r} card={card} />
                <Notes id={q.id} />
              </article>
            )
          })}
          {list.length > limit && <button onClick={() => setLimit(limit + 20)}>Show more entries</button>}
        </>
      )}
    </>
  )
}
