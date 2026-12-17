import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { json } from '../store'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { library, useBank, useProfile, useHistory, useStart } from '../store'
import { Head, Empty, Pick } from '../ui'
import { shuffle, unique, label } from '../domain'
import { Lookup } from './Lookup'
import { pathway, strategies } from '../engine/lessons'
import { mastery } from '../engine/mastery'
import { useCards } from '../store'
import { Notes } from './Review'
export default function Learn() {
  const { lessonId } = useParams(),
    lessons = library((s) => s.lessons),
    bank = useBank(),
    p = useProfile(),
    levels = mastery(useHistory(), useCards()),
    start = useStart(),
    [text, set] = useState(''),
    [section, choose] = useState(''),
    [topic, filter] = useState('')
  const guides = useLiveQuery(() => json<string[][]>('/bank/strategy.json'), [], []),
    essays = useLiveQuery(() => json<string[][]>('/bank/essays.json'), [], []),
    views = useLiveQuery(() => db.notes.where('id').startsWith('view:').primaryKeys(), [], [] as string[])
  useEffect(() => {
    if (lessonId) void db.notes.put({ id: 'view:' + lessonId, text: '', saved: false })
  }, [lessonId])
  const l = lessons.find((x) => x.id === lessonId)
  if (!lessonId) {
    const list = lessons.filter((x) => x.exam === p.exam)
    const items = bank.filter((q) => q.exam === p.exam && (!section || q.section === section))
    const topics = new Map<string, Set<string>>()
    for (const q of items) {
      if (!topics.has(q.lesson)) topics.set(q.lesson, new Set())
      topics.get(q.lesson)!.add(q.topic)
    }
    const matches = list.filter(
      (x) =>
        (!section || x.section === section) &&
        (!topic || topics.get(x.id)?.has(topic)) &&
        [x.title, x.section, x.concept, label(x.id), ...Array.from(topics.get(x.id) ?? [], label)]
          .join(' ')
          .toLowerCase()
          .includes(text.trim().toLowerCase()),
    )
    const recommended =
      matches.find((x) => levels.get(x.id)?.overdue) ||
      matches.find((x) => views.includes('view:' + x.id)) ||
      matches[0]
    return (
      <>
        <Head
          title="Learning playbook"
          sub={p.exam + ' · Study a worked example, practise independently and review your answers.'}
        />
        <div className="grid3">
          <Pick
            name="Section"
            value={section}
            options={unique(list.map((l) => l.section))}
            set={(v) => {
              choose(v)
              filter('')
            }}
            any="All sections"
          />
          <Pick
            name="Topic"
            value={topic}
            options={unique(items.map((q) => q.topic))}
            set={filter}
            any="All topics"
          />
          <label>
            Find a lesson
            <input
              type="search"
              placeholder="Search by skill or concept"
              value={text}
              onChange={(e) => set(e.target.value)}
            />
          </label>
        </div>
        <div className="row">
          <span role="status">{matches.length} lessons</span>
          <Link to="/mistakes">Review mistakes</Link>
          <Link to="/vocabulary">Vocabulary drills</Link>
          <Link to="/lab">Language lab</Link>
        </div>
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
        {!matches.length && (
          <button
            onClick={() => {
              choose('')
              filter('')
              set('')
            }}
          >
            Clear search and filters
          </button>
        )}
        {recommended && (
          <section className="panel row spread">
            <div>
              <small>
                {views.filter((id) => list.some((l) => 'view:' + l.id === id)).length} of {list.length}{' '}
                lessons opened
              </small>
              <h2>{recommended.title}</h2>
            </div>
            <Link className="primary" to={'/learn/' + recommended.id}>
              {views.includes('view:' + recommended.id) ? 'Continue lesson' : 'Open lesson'}
            </Link>
          </section>
        )}
        {unique(matches.map((x) => x.section)).map((group, i) => (
          <details key={group} className="panel topic-list" open={!!text || !!section || i === 0}>
            <summary>
              {group} · {matches.filter((l) => l.section === group).length} lessons
            </summary>
            {matches
              .filter((l) => l.section === group)
              .map((x) => {
                const level = levels.get(x.id)
                return (
                  <Link key={x.id} className="panel block" to={'/learn/' + x.id}>
                    <small>
                      {list.indexOf(x) + 1} · {x.section} / {x.duration} min
                    </small>
                    <h3>{x.title}</h3>
                    <p>{level?.state ?? (views.includes('view:' + x.id) ? 'Viewed' : 'Start lesson')}</p>
                  </Link>
                )
              })}
          </details>
        ))}
      </>
    )
  }
  if (!l)
    return (
      <Empty to="/learn" action="Browse lessons">
        Lesson unavailable
      </Empty>
    )
  const { pool, examples, example, links, earlier } = pathway(l, bank)
  return (
    <>
      <Head title={l.title} sub={l.exam + ' · ' + l.section + ' · ' + l.duration + ' min'}>
        <Link to="/learn">All lessons</Link>
      </Head>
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
        <p>
          Submit a set for explanations and next steps. Review past attempts in{' '}
          <Link to="/review">History</Link>.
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
