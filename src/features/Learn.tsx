import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { json } from '../store'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { library, useBank, useProfile, useHistory, useStart } from '../store'
import { Head, Empty } from '../ui'
import { shuffle } from '../domain'
import { Lookup } from './Lookup'
import { pathway, strategies } from '../engine/lessons'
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
          {strategies
            .filter((s) => s.exam === p.exam)
            .map((s) => (
              <details key={s.title} className="well">
                <summary>{s.title}</summary>
                <p>
                  {s.use} {s.method}
                </p>
                <p>{s.example}</p>
                <p>
                  <b>Watch out</b> · {s.misuse} {s.limit}
                </p>
                <Link to={'/tutor/' + s.lesson}>Apply this strategy</Link>
              </details>
            ))}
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
  const { pool, examples, example, links, earlier } = pathway(l, bank)
  return (
    <>
      <Head title={l.title} sub={l.section + ' · ' + l.duration + ' min'} />
      <section className="panel stack">
        <p>
          <strong>Goal</strong> · {example?.quality?.strategy || l.method} Then explain how you checked your
          work.
        </p>
        <div className="row">
          <Link className="primary" to={'/tutor/' + l.id}>
            Diagnostic and guided practice
          </Link>
          {lessons
            .filter((x) => earlier.has(x.id))
            .map((x) => (
              <Link key={x.id} to={'/learn/' + x.id}>
                Prerequisite · {x.title}
              </Link>
            ))}
        </div>
        <h3>Recognize the pattern</h3>
        <p>{l.concept}</p>
        <h3>Method</h3>
        <p>{l.method}</p>
        {example?.quality?.alternative && (
          <p>
            <b>Alternative approach</b> · {example.quality.alternative}
          </p>
        )}
        {examples.map((e, i) => (
          <div className="well" key={i}>
            <b>Worked example {i + 1}</b>
            <p className="prose">{e}</p>
          </div>
        ))}
        <h3>Before you answer</h3>
        <p>
          {l.pitfall} {example && <>Aim for {example.target} seconds on a task like the first example. </>}
          Tomorrow, recall the method and explain the trap before checking your notes.
        </p>
        <div className="row">
          <button
            disabled={!pool.length}
            className="primary"
            onClick={() =>
              start(
                shuffle(pool, Date.now()).slice(0, 4),
                'quiz',
                'Knowledge check',
                0,
                undefined,
                undefined,
                undefined,
                { kind: 'checkpoint', skill: l.id },
              )
            }
          >
            Knowledge check
          </button>
          <button
            disabled={!pool.length}
            onClick={() =>
              start(
                shuffle(pool, Date.now()).slice(0, 8),
                'quiz',
                'Independent practice',
                0,
                undefined,
                undefined,
                undefined,
                { kind: 'independent', skill: l.id },
              )
            }
          >
            Independent practice
          </button>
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
        <div className="row">
          {lessons
            .filter((x) => links.has(x.id))
            .map((x) => (
              <Link key={x.id} to={'/learn/' + x.id}>
                Related · {x.title}
              </Link>
            ))}
        </div>
        <Notes id={l.id} />
      </section>
    </>
  )
}
