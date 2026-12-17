import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { day, label, type Result } from '../domain'
import { ordinary } from '../engine/skills'
import { planning, workshop } from '../engine/lab'
import { useProfile, useBank, useHistory, useStart } from '../store'
import { Head } from '../ui'
import Grammar from './Grammar'
export default function Lab() {
  const p = useProfile(),
    start = useStart(),
    history = useHistory(),
    bank = useBank()
  const previous = history.filter((x) => x.q.exam === p.exam && !x.total && ordinary(x.q)).reverse()
  const seen = new Set(history.map((a) => a.q.id))
  return (
    <>
      <Head title="Language lab" sub="Study a model, practise with support or respond independently.">
        <Link to="/review">All sessions</Link>
      </Head>
      <div className="row actions">
        <Link to="/writing">Choose a writing prompt</Link>
        {p.exam === 'TOEFL' && <Link to="/speaking">Choose a speaking prompt</Link>}
        <Link to="/sectional">Strict timed assessment</Link>
      </div>
      {p.exam === 'TOEFL' && <Grammar />}
      <div className="stack">
        {Object.entries(planning).map(([type, steps]) => {
          const pool = bank.filter((q) => q.exam === p.exam && q.type === type && !q.quality?.demonstration)
          const q = pool.find((x) => !seen.has(x.id)) || pool[0]
          if (!q) return null
          return (
            <details className="panel" key={type} open={p.exam === 'GRE'}>
              <summary>
                <small>
                  {q.exam} · {q.section} ·{' '}
                  {q.target >= 60 ? Math.round(q.target / 60) + ' min' : q.target + ' s'} practice target ·
                </small>
                <strong>
                  {
                    (
                      {
                        issue: 'Analyze an Issue',
                        email: 'Write an Email',
                        discussion: 'Academic Discussion',
                        repeat: 'Listen and Repeat',
                        interview: 'Take an Interview',
                      } as Record<string, string>
                    )[type]
                  }
                </strong>
              </summary>
              <div className="stack">
                <ol>
                  {steps.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ol>
                <div className="row">
                  <Link to={'/learn/' + q.lesson}>Learn</Link>
                  <button onClick={() => start([q])}>Guided</button>
                  <button onClick={() => start([q], 'quiz', 'Independent ' + type)}>Independent</button>
                  <button
                    className="primary"
                    onClick={() => start([q], 'quiz', 'Timed ' + type, q.audio ? 0 : q.target)}
                  >
                    Timed practice
                  </button>
                </div>
                {q.audio && (
                  <small>
                    Recordings have a response limit in every mode. Use a timed section for one-play rules.
                  </small>
                )}
              </div>
            </details>
          )
        })}
      </div>
      {p.exam === 'TOEFL' && (
        <details className="panel">
          <summary>Email workshop · five additional situations</summary>
          {workshop.map((q) => (
            <div className="line" key={q.id}>
              <p>{q.stem.split('\n')[1]}</p>
              <button onClick={() => start([q], 'practice', 'Email workshop')}>
                {q.stem.split('\n')[0]}
              </button>
            </div>
          ))}
        </details>
      )}
      <section className="panel stack">
        <h2>Review and revise</h2>
        {!previous.length && <p>Submit a response to compare drafts or revisit your recording here.</p>}
        {previous.slice(0, 25).map((x) => (
          <Link key={x.id} to={'/results/' + x.session + '?item=' + encodeURIComponent(x.q.id)}>
            <span>
              <small>
                {day(0, new Date(x.at))} · {label(x.q.type)} ·{' '}
                {x.self === undefined ? 'Unassessed' : 'Self-rating ' + x.self}
              </small>
              <br />
              {x.q.audio?.turns[0] || x.q.stem}
            </span>
          </Link>
        ))}
      </section>
    </>
  )
}
export function Revision({ result: a }: { result: Result }) {
  const bank = useBank(),
    start = useStart()
  const drafts = useLiveQuery(
    () =>
      db.attempts
        .where('q.id')
        .equals(a.q.id)
        .filter((x) => x.at < a.at && x.q.version === a.q.version)
        .sortBy('at'),
    [a.id],
    [],
  )
  const current = [...workshop, ...bank].find((q) => q.id === a.q.id && q.version === a.q.version)
  const follow = bank.find(
    (q) =>
      q.type === a.q.type &&
      q.id !== a.q.id &&
      !q.quality?.demonstration &&
      (!a.q.group || q.group !== a.q.group),
  )
  const writing = a.q.interaction.kind === 'essay'
  if (!ordinary(a.q) || a.total) return null
  return (
    <section className="panel stack">
      <h3>{writing ? 'Revision desk' : 'Rehearsal'}</h3>
      {writing &&
        drafts
          .slice()
          .reverse()
          .map((x, i) => (
            <details key={x.id} open={i === 0}>
              <summary>Compare draft · {day(0, new Date(x.at))}</summary>
              <div className="split">
                <article>
                  <b>Earlier</b>
                  <p className="prose">{x.value[0]}</p>
                </article>
                <article>
                  <b>This draft</b>
                  <p className="prose">{a.value[0]}</p>
                </article>
              </div>
              <p>
                Which change improves the response to the task? Check whether you removed a needed detail.
              </p>
            </details>
          ))}
      <div className="row">
        {current && (
          <button
            onClick={() =>
              start(
                [current],
                'practice',
                'Revision',
                0,
                undefined,
                undefined,
                undefined,
                { kind: 'revision', skill: current.skill },
                writing ? a.value[0] : undefined,
              )
            }
          >
            {writing ? 'Revise this draft' : 'Practise again'}
          </button>
        )}
        {follow && (
          <button onClick={() => start([follow], 'practice', 'Follow-up')}>Try a different prompt</button>
        )}
        <Link to="/lab">Language lab</Link>
      </div>
    </section>
  )
}
