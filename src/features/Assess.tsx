import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { Benchmarks } from './Benchmarks'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { familyOf, eligible } from '../engine/skills'
import { spec, type Form } from '../domain'
import { useHistory, useProfile, useStart, library, warn } from '../store'
import { assemble, branches, formIds, validateForm } from '../engine/forms'
import { Preflight } from './Media'
import { Head, Pick } from '../ui'
export default function Assess() {
  const p = useProfile(),
    bank = library((s) => s.bank),
    forms = library((s) => s.forms).filter((f) => f.exam === p.exam),
    mock = useLocation().pathname === '/mocks',
    start = useStart(),
    history = useHistory(),
    views = useLiveQuery(() => db.notes.where('id').startsWith('view:').primaryKeys(), [], [] as string[]),
    seen = new Set([
      ...history.map((a) => a.q.id),
      ...library
        .getState()
        .lessons.flatMap((l) => (views.includes('view:' + l.id) ? l.exampleIds || [] : [])),
    ])
  const [media, ok] = useState(false)
  const [selected, set] = useState(spec.order[p.exam][p.exam === 'GRE' ? 2 : 0]),
    [branch, choose] = useState('lower'),
    [fresh, preview] = useState<Form>()
  const block = spec.order[p.exam].includes(selected) ? selected : spec.order[p.exam][0]
  const needs =
    p.exam === 'TOEFL' && (mock || ['Speaking', 'Listening'].includes(spec.modules[block].section))
  const blueprint = forms[0]?.blocks[block]
  const screens = (blueprint?.base ?? blueprint?.[branch])?.length
  const prior = new Set(history.map((a) => familyOf(a.q))),
    index = new Map(bank.map((q) => [q.id, q]))
  function build() {
    try {
      const f = assemble(p.exam, bank, Date.now(), seen, false, mock ? undefined : block)
      if (mock) {
        validateForm(f, bank)
        preview(f)
      } else launch(f)
    } catch (e) {
      warn(e)
    }
  }
  function launch(f: Form) {
    const byId = new Map(bank.map((q) => [q.id, q]))
    if (mock) validateForm(f, bank)
    void start(
      formIds(f).map((id) => byId.get(id)!),
      mock ? 'mock' : 'section',
      mock ? 'Mock ' + f.id : block + ' sectional',
      0,
      f,
      mock ? spec.order[p.exam] : [block],
      branch,
    )
  }
  const card = (f: Form) => {
    const ids = formIds(f),
      repeat = ids.filter((id) => seen.has(id)).length,
      shared = ids.filter((id) => prior.has(familyOf(index.get(id)!))).length,
      blocked = ids.some((id) => !eligible(index.get(id)!))
    return (
      <section className="panel stack" key={f.id}>
        <h3>{f.protected ? 'Protected benchmark' : 'Assembled form'}</h3>
        <small>
          {f.id} · {repeat ? 'Retake or prior exposure' : 'First exposure'} · {shared} in familiar families
        </small>
        {blocked && <p>Unavailable due to a quality hold.</p>}
        <p>
          {repeat ? repeat + ' previously seen items · exposed' : 'Unseen items'} across all routes ·{' '}
          {f.overlap} IDs shared with earlier forms or recorded exposure
        </p>
        <button disabled={blocked || (needs && !media)} onClick={() => launch(f)}>
          Start mock
        </button>
      </section>
    )
  }
  return (
    <>
      <Head
        title={mock ? 'Full mocks' : 'Section tests'}
        sub={
          mock
            ? 'Adaptive practice · ' +
              spec.order[p.exam].reduce((s, b) => s + spec.modules[b].seconds / 60, 0) +
              ' minutes'
            : 'Strict timing and navigation. Feedback unlocks on submission.'
        }
      />
      {needs && <Preflight speaking={mock || spec.modules[block].section === 'Speaking'} ready={ok} />}
      {mock ? (
        <>
          <section className="panel stack">
            <h2>Choose an unseen form</h2>
            <p>
              Protected forms reserve questions for a first benchmark. Assembled forms support repeated exam
              practice.
            </p>
            <p>{spec.order[p.exam].join(' → ')}</p>
            <p>
              Forms reuse language patterns and teaching contexts. Protection reserves exact items. Score
              ranges and routing are approximate. Local timers continue while hidden. This browser cannot
              provide tamper-proof proctoring.
            </p>
            <button className="primary" onClick={build}>
              Assemble fresh mock
            </button>
            {fresh && card(fresh)}
          </section>
          <Benchmarks rows={history} />
          <h2>Reserved for benchmarking</h2>
          <div className="grid2">{forms.filter((f) => f.protected).map(card)}</div>
          <details className="panel">
            <summary>Browse assembled forms · {forms.filter((f) => !f.protected).length}</summary>
            <div className="grid3">{forms.filter((f) => !f.protected).map(card)}</div>
          </details>
        </>
      ) : (
        <div className="panel stack">
          <div className="row">
            {Array.from(new Set(spec.order[p.exam].map((k) => spec.modules[k].section))).map((section) => (
              <button
                className={spec.modules[block].section === section ? 'selected' : ''}
                key={section}
                onClick={() => {
                  set(spec.order[p.exam].find((k) => spec.modules[k].section === section)!)
                  ok(false)
                }}
              >
                {section}
              </button>
            ))}
          </div>
          <Pick
            name="Standalone module"
            options={spec.order[p.exam]}
            value={block}
            set={(x) => {
              ok(false)
              set(x)
            }}
          />
          {branches(block).length > 1 && (
            <Pick name="Simulated route" options={branches(block)} value={branch} set={choose} />
          )}
          <h2>{block}</h2>
          <p>{spec.modules[block].types.map((t) => t.replaceAll('_', ' ')).join(' · ')}</p>
          <p>
            {spec.modules[block].back
              ? 'Review and change answers within this module.'
              : 'Forward only. Listen once and respond before time runs out.'}{' '}
            {spec.modules[block].calculator ? 'Calculator available.' : ''} Standalone results stay separate
            from full mock scores.
          </p>
          <p>
            {spec.modules[block].slots} response slots · {screens ?? 'Variable'} screens ·{' '}
            {spec.modules[block].seconds / 60} minutes
          </p>
          <button className="primary" disabled={needs && !media} onClick={build}>
            Start section
          </button>
        </div>
      )}
    </>
  )
}
