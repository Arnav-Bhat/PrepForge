import { pathway } from '../engine/lessons'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { db } from '../db'
import { day, type Guide, type Q, type Result } from '../domain'
import { levelOf, requires, ordinary } from '../engine/skills'
import { library, useBank, useCards, useHistory, useProfile, useRuns, useStart, warn } from '../store'
import { Empty, Head, format } from '../ui'
import { Notes } from './Review'

const names = {
  diagnostic: 'Diagnostic',
  guided: 'Guided practice',
  independent: 'Independent practice',
  checkpoint: 'Mastery checkpoint',
  revision: 'Delayed revision',
}
type Stage = keyof typeof names
const stages = Object.keys(names) as Stage[]
const clean = (x: Result) =>
  x.first && !x.assisted && !x.hintLevel && x.certainty !== 1 && x.total > 0 && x.points === x.total

function recommended(rows: Result[]): Stage {
  const last = rows.at(-1)?.coaching?.kind
  if (!last) return 'diagnostic'
  if (last === 'diagnostic' || last === 'remediation') return 'guided'
  if (rows.some((x) => (x.total ? x.points < x.total : !x.value.some(Boolean)))) return 'guided'
  if (last === 'guided' || rows.some((x) => x.total && !clean(x))) return 'independent'
  return last === 'independent' ? 'checkpoint' : 'revision'
}

// Keep same-skill testlets together and avoid reusing viewed stimuli or worked examples.
function choose(pool: Q[], history: Result[], stage: Stage) {
  const prior = new Set(history.flatMap((x) => [x.q.id, x.q.fingerprint, x.q.group]))
  const viewed = new Set(history.map((x) => x.q.quality?.template))
  const target = { diagnostic: 2, guided: 1, independent: 3, checkpoint: 4, revision: 3 }[stage]
  const groups = Object.groupBy(pool, (q) => q.group || q.id)
  const unseen = Object.values(groups).filter(
    (g): g is Q[] =>
      !!g &&
      !g.some(
        (q) =>
          q.quality?.demonstration ||
          prior.has(q.id) ||
          prior.has(q.fingerprint) ||
          (!!q.group && prior.has(q.group)),
      ),
  )
  const weight = (q: Q) => Math.abs(target - levelOf(q)) + Number(viewed.has(q.quality?.template))
  unseen.sort((a, b) => weight(a[0]) - weight(b[0]))
  const result: Q[] = []
  const size = stage === 'checkpoint' ? 3 : stage === 'independent' ? 2 : 1
  for (const group of unseen) {
    if (result.length >= size || result.some((q) => q.target >= 120)) break
    result.push(...group)
  }
  return result
}

export default function Tutor() {
  const { lessonId } = useParams(),
    lessons = library((s) => s.lessons),
    profile = useProfile(),
    history = useHistory()
  const [search, setSearch] = useState('')
  if (lessonId) {
    const lesson = lessons.find((l) => l.id === lessonId)
    if (!lesson)
      return (
        <Empty to="/tutor" action="Choose another topic">
          This lesson is unavailable.
        </Empty>
      )
    return <Path key={lessonId} lesson={lesson} lessons={lessons} history={history} />
  }
  const matches = lessons.filter(
    (l) =>
      l.exam === profile.exam &&
      [l.title, l.section, l.concept].join(' ').toLowerCase().includes(search.trim().toLowerCase()),
  )
  const recent = history.findLast((a) => a.q.exam === profile.exam && (a.coaching || a.points < a.total))
  const recommendation =
    matches.find((l) => l.id === (recent?.coaching?.skill || recent?.q.lesson)) || matches[0]
  return (
    <>
      <Head
        title="Tutor mode"
        sub={profile.exam + ' · Choose a topic to start or return to a saved lesson.'}
      />
      <input
        type="search"
        aria-label="Find a tutor topic"
        placeholder="Find a topic"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {!matches.length && <p>No matching topic. Try a section name or a shorter search.</p>}
      {recommendation && (
        <section className="panel row spread">
          <div>
            <small>Diagnostic → worked example → independent check</small>
            <h2>{recommendation.title}</h2>
          </div>
          <Link className="primary" to={'/tutor/' + recommendation.id}>
            {recent ? 'Continue learning' : 'Begin here'}
          </Link>
        </section>
      )}
      {Array.from(new Set(matches.map((l) => l.section))).map((group, i) => (
        <details key={group} open={i === 0 || !!search} className="panel topic-list">
          <summary>
            {group} · {matches.filter((l) => l.section === group).length} topics
          </summary>
          {matches
            .filter((l) => l.section === group)
            .map((l) => {
              const recent = history.findLast((x) => x.coaching?.skill === l.id)
              return (
                <Link className="panel block" to={'/tutor/' + l.id} key={l.id}>
                  <small>
                    {l.section} · {l.duration} min lesson
                  </small>
                  <h3>{l.title}</h3>
                  <span>
                    {recent
                      ? 'Continue · ' +
                        names[recommended(history.filter((x) => x.session === recent.session))]
                      : 'Start diagnostic'}
                  </span>
                </Link>
              )
            })}
        </details>
      ))}
    </>
  )
}

function Path({ lesson: l, lessons, history }: { lesson: Guide; lessons: Guide[]; history: Result[] }) {
  const bank = useBank(),
    cards = useCards(),
    runs = useRuns(),
    start = useStart()
  const topic = bank.filter((q) => q.lesson === l.id && ordinary(q) && q.status !== 'skill')
  const rows = history.filter((x) => x.coaching?.skill === l.id)
  const latest = rows.at(-1)
  const report = rows.filter((x) => x.session === latest?.session)
  const next = recommended(report)
  const [selected, setSelected] = useState<Stage>()
  const stage = selected ?? next
  const items = choose(topic, history, stage)
  const active = runs.find((r) => r.coaching?.skill === l.id && ['active', 'paused'].includes(r.state))
  const prerequisites = lessons.filter(
    (x) => (requires[l.id] || []).includes(x.id) || x.id === l.prerequisite,
  )
  const { examples } = pathway(l, topic)
  const check = rows.findLast((x) => x.coaching?.kind === 'checkpoint')
  const reviews = cards
    .filter((c) => c.kind === 'mistake' && rows.some((x) => c.id === 'mistake:' + x.q.id))
    .sort((a, b) => a.due.localeCompare(b.due))
  const due = reviews[0]?.due
  const open = topic.some((q) => ['essay', 'record'].includes(q.interaction.kind))
  const origin = stage === 'revision' ? rows.find((x) => x.id === reviews[0]?.ref) : undefined
  const delay = stage === 'revision' && !!due && due > day()
  const message = {
    diagnostic: 'Try a new item before opening the lesson. Your report will show what to practise.',
    guided: 'Read the method below. In practice, request one hint at a time, then check your work.',
    independent: 'Apply the method to fresh material without hints. Record a guess if you are unsure.',
    checkpoint: open
      ? 'Respond unaided and compare your work with the rubric.'
      : 'Work without hints. The checkpoint schedules a later review, even after a correct answer.',
    revision: 'Retrieve the method from memory in a new context before looking at the lesson again.',
  }
  return (
    <>
      <Head title={l.title} sub={'Tutor mode · ' + l.exam + ' / ' + l.section}>
        <Link to="/tutor">Change topic</Link>
      </Head>
      <section className="panel stack">
        <div className="row">
          {stages.map((s, i) => (
            <button
              type="button"
              key={s}
              className={stage === s ? 'selected' : ''}
              aria-pressed={stage === s}
              onClick={() => setSelected(s)}
            >
              {i + 1} · {names[s]}
            </button>
          ))}
        </div>
        {latest && (
          <div className="well">
            <div className="row spread">
              <strong>
                Last session ·{' '}
                {open
                  ? 'Review your response'
                  : report.reduce((n, x) => n + x.points, 0) +
                    ' / ' +
                    report.reduce((n, x) => n + x.total, 0) +
                    ' points'}
              </strong>
              <Link to={'/results/' + latest.session}>Review feedback</Link>
            </div>
            {!open && report.some((x) => !clean(x)) && (
              <p>
                {report.find((x) => !clean(x))?.diagnosis.intervention ||
                  'Try another item independently before moving on.'}
              </p>
            )}
            <p>Recommended next · {names[next]}</p>
          </div>
        )}
        <h2>{names[stage]}</h2>
        <p>{message[stage]}</p>
        {open && <p>Use the rubric for self-assessment. Completion records participation only.</p>}
        {due && <Link to="/mistakes">Next scheduled review · {due}</Link>}
        {active ? (
          <Link className="primary" to={'/exam/' + active.id}>
            Resume {active.title}
          </Link>
        ) : delay ? (
          <p>Return on {due} for delayed recall. Independent practice is available now.</p>
        ) : !items.length ? (
          <p>
            No fresh questions remain for this topic. <Link to={'/learn/' + l.id}>Revisit the lesson</Link> or
            try a prerequisite.
          </p>
        ) : (
          <div className="row">
            <button
              className="primary"
              onClick={() =>
                start(
                  items,
                  stage === 'guided' ? 'practice' : 'quiz',
                  names[stage] + ' · ' + l.title,
                  0,
                  undefined,
                  undefined,
                  undefined,
                  { kind: stage, skill: l.id, origin: origin?.id },
                )
              }
            >
              Start {names[stage].toLowerCase()}
            </button>
            <small>
              {items.length} {items.length === 1 ? 'question' : 'questions'} · aim for{' '}
              {format(items.reduce((n, q) => n + q.target, 0))} · untimed
            </small>
          </div>
        )}
        {stage === 'revision' && !check && !due && (
          <small>Complete a checkpoint first to establish a review baseline.</small>
        )}
      </section>
      {prerequisites.length > 0 && (
        <section className="panel stack">
          <h2>Check prerequisites</h2>
          {prerequisites.map((p) => {
            const previous = history.findLast((x) => x.q.skill === p.id)
            return (
              <div key={p.id} className="row spread">
                <Link to={'/tutor/' + p.id}>{p.title}</Link>
                <small>
                  {!previous
                    ? 'No attempt yet'
                    : clean(previous)
                      ? 'Last check correct without help'
                      : 'Review recommended'}
                </small>
              </div>
            )
          })}
        </section>
      )}
      <details
        className="panel"
        key={stage}
        open={stage === 'guided'}
        onToggle={(e) => {
          if (e.currentTarget.open)
            void db.notes.put({ id: 'view:' + l.id, text: '', saved: false }).catch(warn)
        }}
      >
        <summary>Learn the concept · {l.duration} min</summary>
        <div className="stack">
          <h3>Recognize the pattern</h3>
          <p>{l.concept}</p>
          <h3>Method</h3>
          <p>{l.method}</p>
          {topic.find((q) => q.id === l.exampleIds?.[0])?.quality?.alternative && (
            <p>{topic.find((q) => q.id === l.exampleIds?.[0])?.quality?.alternative}</p>
          )}
          <p>
            <strong>Watch for this trap. </strong>
            {l.pitfall}
          </p>
          {examples.map((text, i) => (
            <details key={i} className="well">
              <summary>Worked example {i + 1}</summary>
              <p className="prose">{text}</p>
            </details>
          ))}
          <Link to={'/learn/' + l.id}>Open full lesson</Link>
          <Notes id={l.id} />
        </div>
      </details>
    </>
  )
}
