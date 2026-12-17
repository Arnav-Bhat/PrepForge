import { useState } from 'react'
import { useLocation, Link } from 'react-router-dom'
import { protectedIndex } from '../engine/exposure'
import { mathTeaching } from '../engine/mathTeaching'
import { classify } from '../engine/audit'
import { eligible, levelOf } from '../engine/skills'
import { library, useBank, useStart, useHistory, useProfile, useCards, warn } from '../store'
import { day, label, shuffle, unique, type Q } from '../domain'
import { Head, Pick } from '../ui'
import { families, generate, verifyQuant } from '../engine/quant'
export default function Practice() {
  const path = useLocation().pathname,
    quiz = path === '/quiz',
    lab = path === '/speaking' || path === '/writing',
    bank = useBank(),
    start = useStart(),
    history = useHistory(),
    cards = useCards(),
    p = useProfile()
  const [section, choose] = useState(lab ? label(path.slice(1)) : ''),
    [search, find] = useState(''),
    [seed] = useState(Date.now),
    [type, setType] = useState(''),
    [topic, setTopic] = useState(''),
    [skill, setSkill] = useState(''),
    [level, setLevel] = useState(''),
    [filter, setFilter] = useState('Unseen'),
    [size, amount] = useState(lab ? 1 : quiz ? 10 : 5),
    [timed, time] = useState(quiz),
    [prompt, setPrompt] = useState('')
  const byExam = bank.filter((q) => q.exam === (path === '/speaking' ? 'TOEFL' : p.exam)),
    bySection = byExam.filter((q) => !section || q.section === section),
    byType = bySection.filter((q) => !type || q.type === type),
    topics = byType.filter((q) => !topic || q.topic === topic)
  const seen = new Set(history.map((a) => a.q.id)),
    wrong = new Set(history.filter((a) => a.points < a.total).map((a) => a.q.id)),
    flagged = new Set(history.filter((a) => a.flag).map((a) => a.q.id)),
    due = new Set(cards.filter((c) => c.due <= day()).map((c) => c.id))
  const query = search.trim().toLowerCase()
  const choices = topics.filter(
    (q) =>
      (!query ||
        label([q.topic, q.type, q.skill, q.quality?.subtopic].join(' ')).toLowerCase().includes(query)) &&
      (!skill || q.skill === skill) &&
      (!level || levelOf(q) === +level) &&
      {
        Unseen: !seen.has(q.id),
        Attempted: seen.has(q.id),
        Incorrect: wrong.has(q.id),
        Flagged: flagged.has(q.id),
        Due: due.has('mistake:' + q.id),
        Composed: q.status === 'authored',
        Generated: q.status === 'machine',
        'Skill only': !eligible(q),
        'Mock eligible': eligible(q),
        All: true,
      }[filter],
  )
  const selected = lab && choices.find((q) => q.id === prompt)
  const sample = selected ? [selected] : shuffle(choices, seed).slice(0, size)
  const duration = sample.reduce((t, q) => t + q.target + (q.audio?.seconds || 0), 0)
  const slots = sample.reduce((n, q) => n + q.slots, 0)
  function reset(pool: string) {
    choose(lab ? label(path.slice(1)) : '')
    setType('')
    setTopic('')
    setSkill('')
    setLevel('')
    setPrompt('')
    find('')
    setFilter(pool)
  }
  function launch(fresh = false) {
    let items = sample
    if (fresh) {
      items = []
      const protectedMatch = protectedIndex(library.getState().bank)
      const ids = new Set([...library.getState().bank, ...history.map((a) => a.q)].map((q) => q.fingerprint)),
        fs = families.filter((f) => topics.some((q) => q.skill === f) && (!skill || skill === f))
      for (let i = 0; fs.length && i < 3000 && items.length < size; i++) {
        const q = generate(
          Math.floor(Date.now() / 100) + i,
          fs[i % fs.length],
          Math.min(3, Math.ceil(Number(level || 3) / 2)),
        )
        q.quality = classify(q, q.skill, [], mathTeaching(q))
        if (
          (!level || levelOf(q) === +level) &&
          (!type || type === q.type) &&
          !ids.has(q.fingerprint) &&
          !protectedMatch(q) &&
          verifyQuant(q)
        ) {
          items.push(q)
          ids.add(q.fingerprint)
        }
      }
      if (items.length !== size)
        return warn(Error('Insufficient fresh variants. Try another family or a smaller set.'))
    }
    void start(
      items,
      quiz || (lab && timed) ? 'quiz' : 'practice',
      lab ? section + ' lab' : quiz ? 'Quiz' : 'Practice',
      timed && section !== 'Speaking' ? items.reduce((t, q) => t + q.target + (q.audio?.seconds || 0), 0) : 0,
    )
  }
  const options = (a: Q[], key: keyof Pick<Q, 'section' | 'skill' | 'topic' | 'type'>) =>
    unique(a.map((q) => q[key]))
  return (
    <>
      <Head
        title={lab ? section + ' lab' : quiz ? 'Quiz builder' : 'Practice'}
        sub={
          (path === '/speaking' ? 'TOEFL' : p.exam) +
          ' · ' +
          (lab
            ? timed
              ? 'Timed response with feedback after submission.'
              : 'Guided response with a model and self-review after submission.'
            : quiz || (lab && timed)
              ? 'Get feedback after submission.'
              : 'Build a focused set with hints and immediate feedback.')
        }
      />
      <div className="row">
        {lab ? (
          <>
            <Link className="button" to="/lab">
              All lab tasks
            </Link>
            {path === '/speaking' && <Link to="/settings#devices">Check microphone & voice</Link>}
          </>
        ) : (
          <>
            <Link className={quiz ? 'button' : 'button selected'} to="/practice">
              Practice · check as you go
            </Link>
            <Link className={quiz ? 'button selected' : 'button'} to="/quiz">
              Quiz · review at the end
            </Link>
          </>
        )}
      </div>
      <div className="panel stack builder">
        {!lab && (
          <div className="row">
            <strong>Quick set</strong>
            {[1, 5, 10].map((n) => (
              <button key={n} className={size === n ? 'selected' : ''} onClick={() => amount(n)}>
                {n} {n === 1 ? 'question' : 'questions'}
              </button>
            ))}
            <button onClick={() => reset('Unseen')}>Reset filters</button>
          </div>
        )}
        {lab && (
          <p>
            {section === 'Speaking'
              ? 'Listen, then record one answer. Recordings stop at the task limit. Choose a strict section for automatic one-play timing.'
              : 'Choose a task, write one response and use the rubric to guide your next draft.'}
          </p>
        )}
        <div className="grid3">
          {!lab && (
            <Pick
              name="Section"
              value={section}
              options={options(byExam, 'section')}
              any="All sections"
              set={(x) => {
                choose(x)
                setType('')
                setTopic('')
                setSkill('')
              }}
            />
          )}
          <Pick
            name="Question type"
            value={type}
            options={options(bySection, 'type')}
            any="All types"
            set={(x) => {
              setType(x)
              setTopic('')
              setSkill('')
              setPrompt('')
            }}
          />
          {!lab && (
            <Pick
              name="Skill"
              value={skill}
              options={options(topics, 'skill')}
              any="All skills"
              set={setSkill}
            />
          )}
        </div>
        <details>
          <summary>Advanced filters · {filter}</summary>
          <label>
            Search topics and skills
            <input type="search" value={search} onChange={(e) => find(e.target.value)} />
          </label>
          <div className="grid3">
            <Pick
              name="Topic"
              value={topic}
              options={options(byType, 'topic')}
              any="All topics"
              set={(x) => {
                setTopic(x)
                setSkill('')
              }}
            />
            <Pick
              name="Difficulty"
              value={level}
              options={['1', '2', '3', '4', '5']}
              any="Mixed"
              set={setLevel}
            />
            <Pick
              name="Pool"
              value={filter}
              options={[
                'Unseen',
                'All',
                'Attempted',
                'Incorrect',
                'Flagged',
                'Due',
                'Composed',
                'Generated',
                'Skill only',
                'Mock eligible',
              ]}
              set={setFilter}
            />
          </div>
        </details>
        <div className="row timing">
          {!lab && (
            <label>
              Questions
              <input
                min="1"
                max="50"
                type="number"
                value={size}
                onChange={(e) => amount(Math.min(50, Math.max(1, +e.target.value)))}
              />
            </label>
          )}
          <label className="row">
            <input type="checkbox" checked={timed} onChange={(e) => time(e.target.checked)} /> Timed session
          </label>
        </div>
        {lab && (
          <label>
            Prompt
            <select value={selected ? selected.id : ''} onChange={(e) => setPrompt(e.target.value)}>
              <option value="">Pick for me</option>
              {choices.map((q) => (
                <option key={q.id} value={q.id}>
                  {(q.audio?.turns[0] || q.stem).slice(0, 100)}
                </option>
              ))}
            </select>
          </label>
        )}
        <details className="extras">
          <summary>Related lessons and drills</summary>
          <div className="row actions">
            {skill && sample[0] && <Link to={'/learn/' + sample[0].lesson}>Lesson and worked examples</Link>}
            <Link to={'/tutor/' + (skill && sample[0] ? sample[0].lesson : '')}>Tutor guidance</Link>
            <Link to="/vocabulary">Lexical drills</Link>
            {!lab && <Link to="/lab">Language lab</Link>}
            <Link to="/mistakes">Review mistakes</Link>
            {!lab && p.exam === 'TOEFL' && (
              <button
                onClick={() => {
                  reset('All')
                  choose('Writing')
                  setType('build_sentence')
                  setTopic('')
                  setSkill('')
                }}
              >
                Grammar drills
              </button>
            )}
          </div>
        </details>
        <div className="row spread launch">
          <p role="status">
            {choices.length.toLocaleString()} available · {sample.length} screens · {slots} responses
            {duration > 0
              ? ' · About ' + Math.ceil(duration / 60) + ' min including audio'
              : ' · Try another pool or clear the filters.'}
          </p>
          <div className="row">
            <button className="primary" disabled={!choices.length} onClick={() => launch()}>
              Start {lab ? 'session' : quiz || (lab && timed) ? 'quiz' : 'practice'}
            </button>
            {!choices.length && <button onClick={() => reset('All')}>Show all available</button>}
            {!lab &&
              p.exam === 'GRE' &&
              (!section || section === 'Quant') &&
              !quiz &&
              !query &&
              ['Unseen', 'All', 'Generated'].includes(filter) && (
                <button onClick={() => launch(true)}>New Quant questions</button>
              )}
          </div>
        </div>
      </div>
    </>
  )
}
