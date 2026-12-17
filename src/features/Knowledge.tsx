import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { type Result, label, unique, day } from '../domain'
import { useHistory, useCards, useProfile, useRuns, library, useBank } from '../store'
import { Head, Pick, pct } from '../ui'
import { summary } from '../engine/study'
import { requires, related, levelOf } from '../engine/skills'
import { mastery, checkGraph } from '../engine/mastery'

export default function Knowledge() {
  const lessons = library((s) => s.lessons),
    bank = useBank(),
    history = useHistory(),
    cards = useCards(),
    p = useProfile()
  const levels = useMemo(() => mastery(history, cards), [history, cards])
  const [focus, set] = useState(''),
    [filter, choose] = useState(''),
    [search, find] = useState('')
  const topics = useMemo(() => new Map(bank.map((q) => [q.skill, q.topic])), [bank])
  const local = lessons.filter((l) => l.exam === p.exam)
  const matches = local.filter(
    (l) =>
      (!focus || focus === l.section) &&
      (!filter || filter === (levels.get(l.id)?.state || 'Unattempted')) &&
      [l.title, topics.get(l.id), l.section, l.concept]
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase()),
  )
  const next = matches
    .slice()
    .sort((a, b) => (levels.get(a.id)?.index ?? 1) - (levels.get(b.id)?.index ?? 1))[0]
  try {
    checkGraph(
      lessons.map((x) => x.id),
      requires,
      related,
    )
  } catch {
    return <p>Some topics have invalid links. Reload the bundled lessons before continuing.</p>
  }
  return (
    <>
      <Head title="Knowledge map" sub={p.exam + ' · ' + matches.length + ' of ' + local.length + ' skills'}>
        <Link to="/analytics">See learning evidence</Link>
      </Head>
      <div className="grid3">
        <Pick
          name="Section"
          value={focus}
          any="All sections"
          options={unique(local.map((l) => l.section))}
          set={set}
        />
        <Pick
          name="Mastery"
          value={filter}
          any="All levels"
          options={['Unattempted', 'Learning', 'Developing', 'Proficient', 'Strong', 'Revision due']}
          set={choose}
        />
        <label>
          Find a skill
          <input type="search" value={search} onChange={(e) => find(e.target.value)} />
        </label>
      </div>
      {next && (
        <section className="panel row spread">
          <div>
            <small>{levels.has(next.id) ? 'Build this skill' : 'Start with a diagnostic'}</small>
            <h2>{next.title}</h2>
          </div>
          <Link className="primary" to={'/tutor/' + next.id}>
            Open tutor
          </Link>
        </section>
      )}
      <details className="panel">
        <summary>How to read this map</summary>
        <p>
          Start with a prerequisite if you need the rule. A fresh, unaided response carries more weight than a
          guess or a hinted answer. Retakes and solution reveals cannot establish proficiency. Practice across
          days and test recall after two days. Proficiency needs five independent observations and delayed
          success. Strong also needs different reasoning contexts. Sparse or repetitive evidence limits these
          indicators. Open responses require self-review.
        </p>
      </details>
      {!matches.length && <p>No topics match. Clear a filter or switch exam.</p>}
      {unique(matches.map((l) => l.section)).map((section, i) => (
        <details key={section} className="panel" open={!!search || !!filter || !!focus || i === 0}>
          <summary>
            {section} · {matches.filter((l) => l.section === section).length} skills
          </summary>
          <div className="topic-list">
            {matches
              .filter((l) => l.section === section)
              .map((l) => {
                const x = levels.get(l.id),
                  before = requires[l.id] || [],
                  after = Object.keys(requires).filter((k) => requires[k].includes(l.id)),
                  links = unique([...(related[l.id] || []), ...after])
                const list = (ids: string[]) =>
                  ids.map((id) => (
                    <Link key={id} to={'/tutor/' + id}>
                      {label(id)} · {levels.get(id)?.state || 'Unattempted'}
                    </Link>
                  ))
                return (
                  <article className="panel stack" key={l.id}>
                    <small>
                      {label(topics.get(l.id) || l.section)} · {l.id.replaceAll('_', ' ')}
                    </small>
                    <h3>{l.title}</h3>
                    <strong>{x?.state ?? 'Unattempted'}</strong>
                    {x &&
                      (!x.open ? (
                        <>
                          <p>
                            {pct(x.success, x.n)} unaided · {x.n} fresh attempts · {x.frames} contexts ·{' '}
                            {x.delay} delayed successes
                          </p>
                          <small>
                            {x.enough ? 'Multiple days of evidence' : 'Limited evidence'} · {x.guessed}{' '}
                            guesses · {x.coached} helped
                          </small>
                          {x.overdue && <Link to="/mistakes">Review due work</Link>}
                        </>
                      ) : (
                        <p>Open responses · review with rubric</p>
                      ))}
                    {before.length > 0 && (
                      <details>
                        <summary>Review first</summary>
                        {list(before)}
                      </details>
                    )}
                    {links.length > 0 && (
                      <details>
                        <summary>Related skills</summary>
                        <div className="stack">{list(links)}</div>
                      </details>
                    )}
                    <div className="row">
                      <Link to={'/tutor/' + l.id}>Practise {l.title}</Link>
                      <Link to={'/learn/' + l.id}>Lesson</Link>
                    </div>
                  </article>
                )
              })}
          </div>
        </details>
      ))}
    </>
  )
}

export function Evidence({ rows }: { rows: Result[] }) {
  const cards = useCards(),
    p = useProfile(),
    runs = useRuns()
  const vocab = cards.filter((c) => c.kind === 'word'),
    reviews = vocab.flatMap((c) => c.log?.filter((x) => x.day > c.first) ?? [])
  const completed = runs.filter((x) => x.exam === p.exam && x.mode === 'mock' && x.state === 'completed')
  const segments: [string, Result[]][] = [
    ['Independent first', rows.filter((x) => x.first && !x.assisted)],
    ['Retake', rows.filter((x) => !x.first)],
    ['Assisted', rows.filter((x) => x.assisted)],
    ['Guessed', rows.filter((x) => x.certainty === 1)],
    ['Somewhat confident', rows.filter((x) => x.certainty === 2)],
    ['Confident', rows.filter((x) => x.certainty === 3)],
    ['Recovery drills', rows.filter((x) => x.coaching?.kind === 'remediation')],
    [
      'Unaided revision',
      rows.filter((x) => x.coaching?.kind === 'revision' && !x.assisted && x.first && x.certainty !== 1),
    ],
    ...[1, 2, 3, 4, 5].map(
      (n) => ['Level ' + n, rows.filter((x) => levelOf(x.q) === n)] as [string, Result[]],
    ),
  ]
  return (
    <section className="panel stack">
      <div className="row spread">
        <h2>Evidence by attempt</h2>
        <Link to="/knowledge">Knowledge map</Link>
      </div>
      <small>
        Objective results in this view. Rows overlap. Check confident errors against your explanation.
        Immediate recovery alone cannot establish retention.
      </small>
      <details>
        <summary>Independent, assisted and repeated responses</summary>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Signal</th>
                <th>Screens</th>
                <th>Points</th>
                <th>Accuracy</th>
              </tr>
            </thead>
            <tbody>
              {segments
                .filter(([, list]) => list.some((x) => x.total))
                .map(([name, list]) => {
                  const s = summary(list)
                  return (
                    <tr key={name}>
                      <td>{name}</td>
                      <td>{s.n}</td>
                      <td>
                        {s.points} / {s.total}
                      </td>
                      <td>{s.total ? pct(s.points, s.total) : '—'}</td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </div>
      </details>
      <p>
        {rows.filter((x) => x.certainty === 3 && x.points < x.total).length} confident errors ·{' '}
        <Link to="/mistakes">Investigate mistakes</Link>
      </p>
      <p>
        Vocabulary across exams · {reviews.filter((x) => x.score >= 2).length} successful later ratings out of{' '}
        {reviews.length} · {vocab.filter((x) => x.due <= day()).length} due
      </p>
      <details>
        <summary>Completed mocks and entered benchmarks · all dates</summary>
        {completed.map((r) => (
          <p key={r.id}>
            <Link to={'/results/' + r.id}>
              {day(0, new Date(r.updated))} · {r.title}
            </Link>
          </p>
        ))}
        {p.benchmarks
          ?.filter((x) => x.exam === p.exam)
          .map((x) => (
            <p key={x.id}>
              {x.date} · {x.measure} · {x.score} · learner-entered official practice
            </p>
          ))}
        <Link to="/mocks">Take a mock or enter a benchmark</Link>
      </details>
    </section>
  )
}
