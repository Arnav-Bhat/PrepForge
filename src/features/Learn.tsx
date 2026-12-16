import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { json } from '../store'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { library, useBank, useProfile, useHistory, useStart } from '../store'
import { Head, Empty } from '../ui'
import { shuffle } from '../domain'
import { Lookup } from './Lookup'
import { Notes } from './Review'
export default function Learn() {
  const { lessonId } = useParams(),
    lessons = library((s) => s.lessons),
    bank = useBank(),
    p = useProfile(),
    history = useHistory(),
    start = useStart(),
    [text, set] = useState('')
  const guides = useLiveQuery(() => json<string[][]>('/bank/strategy.json'), [], []),
    essays = useLiveQuery(() => json<string[][]>('/bank/essays.json'), [], []),
    views = useLiveQuery(() => db.notes.where('id').startsWith('view:').primaryKeys(), [], [] as string[])
  useEffect(() => {
    if (lessonId) void db.notes.put({ id: 'view:' + lessonId, text: '', saved: false })
  }, [lessonId])
  const l = lessons.find((x) => x.id === lessonId)
  if (!lessonId)
    return (
      <>
        <Head title="Learning playbook" sub="Follow the sequence or jump straight to a topic." />
        <details className="panel">
          <summary>Strategy hub · pacing, revision and test day</summary>
          {guides.map(([name, body]) => (
            <div className="line" key={name}>
              <h3>{name}</h3>
              <p>{body}</p>
            </div>
          ))}
        </details>
        <input
          type="search"
          aria-label="Find a lesson"
          placeholder="Find a lesson"
          value={text}
          onChange={(e) => set(e.target.value)}
        />
        <div className="grid3">
          {lessons
            .filter(
              (x) =>
                x.exam === p.exam &&
                [x.title, x.section, x.concept].join(' ').toLowerCase().includes(text.toLowerCase()),
            )
            .map((x, i) => {
              const a = history.filter((y) => y.q.lesson === x.id && y.first && !y.assisted && y.total)
              return (
                <Link key={x.id} className="panel block" to={'/learn/' + x.id}>
                  <small>
                    {i + 1} · {x.section} / {x.duration} min
                  </small>
                  <h3>{x.title}</h3>
                  <p>
                    {!a.length
                      ? views.includes('view:' + x.id)
                        ? 'Viewed'
                        : 'Start lesson'
                      : a.length >= 4 &&
                          a.filter((y) => y.points === y.total && y.seconds <= y.q.target).length >=
                            0.75 * a.length
                        ? 'Proficient'
                        : a.at(-1)?.points
                          ? 'Practised'
                          : 'Needs review'}
                  </p>
                </Link>
              )
            })}
        </div>
      </>
    )
  if (!l)
    return (
      <Empty to="/learn" action="Browse lessons">
        Lesson unavailable
      </Empty>
    )
  const pool = shuffle(
    bank.filter((q) => q.lesson === l.id),
    Date.now(),
  )
  return (
    <>
      <Head title={l.title} sub={l.section + ' · ' + l.duration + ' min'} />
      <section className="panel stack">
        {l.prerequisite && <Link to={'/learn/' + l.prerequisite}>Prerequisite · {l.prerequisite}</Link>}
        <h3>Recognize the pattern</h3>
        <p>{l.concept}</p>
        <h3>Method</h3>
        <p>{l.method}</p>
        {l.examples.map((e, i) => (
          <div className="well" key={i}>
            <b>Worked example {i + 1}</b>
            <p>{e}</p>
          </div>
        ))}
        <h3>Before you answer</h3>
        <p>
          {l.pitfall} Aim for {pool[0]?.target} seconds. If stuck, isolate what you know and eliminate
          inconsistent choices.
        </p>
        <div className="row">
          <button className="primary" onClick={() => start(pool.slice(0, 4), 'quiz', 'Knowledge check')}>
            Knowledge check
          </button>
          <button onClick={() => start(pool.slice(0, 8))}>Independent practice</button>
        </div>
        {l.id === 'issue_writing' &&
          essays.map(([name, text, review]) => (
            <details key={name}>
              <summary>{name}</summary>
              <article className="prose">{text.replaceAll('\\n', '\n')}</article>
              <p>{review}</p>
            </details>
          ))}
        <div className="row">
          <Lookup />
          {l.prerequisite && (
            <button
              onClick={() =>
                start(
                  shuffle(
                    bank.filter((q) => q.lesson === l.prerequisite),
                    Date.now(),
                  ).slice(0, 3),
                  'quiz',
                  'Prerequisite check',
                )
              }
            >
              Check prerequisite
            </button>
          )}
          <button
            onClick={() =>
              start(
                shuffle(
                  bank.filter((q) => q.exam === l.exam && q.section === l.section && q.lesson !== l.id),
                  Date.now(),
                ).slice(0, 6),
                'quiz',
                'Cumulative revision',
              )
            }
            disabled={!bank.some((q) => q.section === l.section && q.exam === l.exam && q.lesson !== l.id)}
          >
            Mixed revision
          </button>
        </div>
        <Notes id={l.id} />
      </section>
    </>
  )
}
