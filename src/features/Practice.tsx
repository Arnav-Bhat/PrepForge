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
  const choices = topics.filter(
    (q) =>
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
  function launch(fresh = false) {
    let items = shuffle(choices, Date.now()).slice(0, size)
    if (prompt && lab) items = choices.filter((q) => q.id === prompt)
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
      timed && section !== 'Speaking' ? items.reduce((t, q) => t + q.target, 0) : 0,
    )
  }
  const options = (a: Q[], key: keyof Pick<Q, 'section' | 'skill' | 'topic' | 'type'>) =>
    unique(a.map((q) => q[key]))
  return (
    <>
      <Head
        title={lab ? section + ' lab' : quiz ? 'Quiz builder' : 'Practice'}
        sub={
          quiz ? 'Get feedback after submission.' : 'Build a focused set with hints and immediate feedback.'
        }
      />
      {lab && <Link to="/lab">Language lab · lessons, independent tasks and revision</Link>}
      <div className="panel stack">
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
            name="Skill"
            value={skill}
            options={options(topics, 'skill')}
            any="All skills"
            set={setSkill}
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
        </div>
        {lab && (
          <label>
            Prompt
            <select value={prompt} onChange={(e) => setPrompt(e.target.value)}>
              <option value="">Pick for me</option>
              {choices.map((q) => (
                <option key={q.id} value={q.id}>
                  {(q.audio?.turns[0] || q.stem).slice(0, 100)}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="row">
          <input type="checkbox" checked={timed} onChange={(e) => time(e.target.checked)} /> Timed session
        </label>
        <div className="row">
          <Link to={'/tutor/' + skill}>Tutor guidance</Link>
          <Link to="/vocabulary">Lexical drills</Link>
          {p.exam === 'TOEFL' && (
            <button
              onClick={() => {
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
        <p>
          {choices.length.toLocaleString()} available · {Math.min(choices.length, size)} selected
        </p>
        <div className="row">
          <button className="primary" disabled={!choices.length} onClick={() => launch()}>
            Start {lab ? 'session' : quiz || (lab && timed) ? 'quiz' : 'practice'}
          </button>
          {p.exam === 'GRE' && (!section || section === 'Quant') && !quiz && (
            <button onClick={() => launch(true)}>New Quant questions</button>
          )}
        </div>
      </div>
    </>
  )
}
