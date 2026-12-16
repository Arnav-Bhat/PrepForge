import { useState } from 'react'
import { useLocation } from 'react-router-dom'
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
    seen = new Set(history.map((a) => a.q.id))
  const [media, ok] = useState(false)
  const [selected, set] = useState(spec.order[p.exam][p.exam === 'GRE' ? 2 : 0]),
    [branch, choose] = useState('lower'),
    [fresh, preview] = useState<Form>()
  const block = spec.order[p.exam].includes(selected) ? selected : spec.order[p.exam][0]
  const needs =
    p.exam === 'TOEFL' && (mock || ['Speaking', 'Listening'].includes(spec.modules[block].section))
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
    const repeat = formIds(f).filter((id) => seen.has(id)).length
    return (
      <section className="panel stack" key={f.id}>
        <h3>{f.protected ? 'Protected benchmark' : 'Assembled form'}</h3>
        <small>{f.id}</small>
        <p>
          {repeat ? repeat + ' previously seen items · exposed' : 'Unseen items'} across all routes ·{' '}
          {f.overlap} IDs shared with earlier forms or recorded exposure
        </p>
        <button disabled={needs && !media} onClick={() => launch(f)}>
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
          <div className="grid3">{forms.map(card)}</div>
        </>
      ) : (
        <div className="panel stack">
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
          <p>
            {spec.modules[block].slots} responses · {spec.modules[block].seconds / 60} minutes
          </p>
          <button className="primary" disabled={needs && !media} onClick={build}>
            Start section
          </button>
        </div>
      )}
    </>
  )
}
