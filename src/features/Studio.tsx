import { useMemo, useState, useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { Decision, display, unique, uid, allOptions, type Q } from '../domain'
import { json, library, load, warn } from '../store'
import { Head, Pick } from '../ui'
import { download } from '../backup'
import { DataView } from './Inputs'
import { eligible } from '../engine/skills'
type Report = {
  metrics: { kind: string; clusters: number; affected: number; cross: number }[]
  clusters: { kind: string; ids: string[] }[]
  summary: { type: string; n: number; slots: number; families: number; templates: number; levels: number[] }[]
  problems: string[]
}
function Inspect({ q }: { q: Q }) {
  const log = useLiveQuery(() => db.decisions.where('qid').equals(q.id).sortBy('at'), [q.id], [])
  const [reviewer, name] = useState('Local reviewer'),
    [reason, explain] = useState(''),
    [action, set] = useState('flag')
  const a = q.quality!
  async function save() {
    const record = Decision.parse({
      id: uid(),
      qid: q.id,
      version: q.version,
      at: Date.now(),
      reviewer,
      action,
      reason,
    })
    await db.decisions.add(record)
    explain('')
    await load()
  }
  return (
    <article className="panel stack">
      <h2>
        {q.id} · {q.type}
      </h2>
      <small>
        {q.source} · {q.version} · {a.license}
      </small>
      <p>
        {a.family} · {a.template} · {a.state} ·{' '}
        {eligible(q)
          ? 'Assessment eligible'
          : a.state === 'quarantined'
            ? 'On hold'
            : 'Outside assessment pool'}
      </p>
      {q.protected || a.neighbor ? (
        <p className="well">
          Reserved for {q.protected || 'a similar protected item'}. Stimulus, choices and key are locked.
        </p>
      ) : (
        <>
          <p className="prose">{q.passage || q.audio?.turns.join(' ')}</p>
          <DataView q={q} />
          <b>{q.stem}</b>
          {allOptions(q).map((o) => (
            <p key={o.id}>
              {o.text} · {o.why}
            </p>
          ))}
          <p className="well">
            {q.answer.length ? display(q, q.answer) : q.model}
            <br />
            {q.explanation}
          </p>
        </>
      )}
      <p>
        Level {a.level} · {a.evidence.join(' · ')}
      </p>
      <p>{a.validation.join(' · ')}</p>
      {a.flags.map((f) => (
        <small key={f}>{f}</small>
      ))}
      <h3>Local review log</h3>
      <p>
        Hold removes a whole testlet from new sessions. Clear lifts this item’s local hold. Reviewed records
        your judgment only. Independent approval requires separate evidence.
      </p>
      {log.map((d) => (
        <p key={d.id}>
          {new Date(d.at).toLocaleString()} · {d.reviewer || 'Local'} · {d.action} · {d.reason}
        </p>
      ))}
      <Pick name="Decision" set={set} value={action} options={Decision.shape.action.options} />
      <label>
        Reviewer
        <input value={reviewer} onChange={(e) => name(e.target.value)} maxLength={80} />
      </label>
      <label>
        Reason
        <textarea value={reason} maxLength={2000} onChange={(e) => explain(e.target.value)} />
      </label>
      <button disabled={!reviewer.trim() || reason.trim().length < 4} onClick={() => save().catch(warn)}>
        Record decision
      </button>
    </article>
  )
}
export default function Studio() {
  const bank = library((s) => s.bank),
    forms = library((s) => s.forms),
    [report, set] = useState<Report>(),
    log = useLiveQuery(() => db.decisions.orderBy('at').toArray(), [], [])
  useEffect(() => {
    json<Report>('/bank/audit.json').then(set).catch(warn)
  }, [])
  const [text, search] = useState(''),
    [type, task] = useState(''),
    [level, choose] = useState(''),
    [kind, signature] = useState(''),
    [status, filter] = useState(''),
    [family, select] = useState(''),
    [id, inspect] = useState(''),
    [page, show] = useState(0)
  const groups = useMemo(
    () =>
      Object.groupBy(
        bank.filter((q) => q.quality),
        (q) => q.quality!.family,
      ),
    [bank],
  )
  const cluster = useMemo(
    () => new Set(report?.clusters.filter((c) => c.kind === kind).flatMap((c) => c.ids)),
    [report, kind],
  )
  const view = useMemo(() => {
    const reviewed = new Map(log.map((d) => [d.qid + '@' + d.version, d.action]))
    return bank.filter((q) => {
      const a = q.quality
      if (!a) return false
      const decision = reviewed.get(q.id + '@' + q.version)
      return (
        (!type || q.type === type) &&
        (!family || a.family === family) &&
        (!level || a.level === +level) &&
        (!kind || cluster.has(q.id)) &&
        (!status ||
          status === a.state ||
          (status === 'protected' && q.protected) ||
          (status === 'queue' && (decision === 'flag' || (a.flags.length && decision !== 'reviewed'))) ||
          (status === 'local review' && decision === 'reviewed')) &&
        [q.id, q.topic, q.skill, a.template, q.protected || a.neighbor ? '' : q.stem]
          .join(' ')
          .toLowerCase()
          .includes(text.trim().toLowerCase())
      )
    })
  }, [bank, cluster, log, text, type, family, level, kind, status])
  const offset = page * 12 >= view.length ? 0 : page * 12,
    selected = view.find((q) => q.id === id) || view[offset]
  const sample = view.filter((q) => !q.protected && !q.quality?.neighbor).slice(0, 200)
  return (
    <>
      <Head
        title="Content Quality Studio"
        sub="Advanced tools · Bundled content only. Automated checks cannot certify meaning or difficulty."
      />
      <section className="panel stack">
        <h2>Assessment integrity</h2>
        <p>
          {forms.length} forms · {forms.filter((f) => f.protected).length} reserved ·{' '}
          {bank.filter((q) => q.protected).length} protected items ·{' '}
          {bank.filter((q) => q.quality?.state === 'quarantined').length} on hold
        </p>
        <p>
          {report
            ? report.problems.length + ' build integrity errors · 0 independently reviewed · 0 calibrated'
            : 'Loading integrity report…'}
        </p>
        <details>
          <summary>Coverage and difficulty</summary>
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  {['Task', 'Items', 'Slots', 'Families', 'Frames', 'Levels 1–5'].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report?.summary.map((s) => (
                  <tr key={s.type}>
                    <td>{s.type}</td>
                    <td>{s.n}</td>
                    <td>{s.slots}</td>
                    <td>{s.families}</td>
                    <td>{s.templates}</td>
                    <td>{s.levels.join(' / ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        <details>
          <summary>Repeated content and shared reasoning</summary>
          {report?.metrics.map((m) => (
            <p key={m.kind}>
              {m.kind} · {m.clusters} groups · {m.affected} items · {m.cross} cross a protection boundary
            </p>
          ))}
          <p>
            Shared directions and grouped stimuli can trigger matches. Inspect individual candidates before
            placing a hold.
          </p>
          {Object.entries(groups).map(([k, g]) => (
            <button key={k} onClick={() => select(k)}>
              {k} · {g!.length}
            </button>
          ))}
        </details>
        <button disabled={!report} onClick={() => download('quality-report.json', { ...report, log })}>
          Export report and local decisions
        </button>
      </section>
      <section className="panel stack">
        <h2>Editorial review</h2>
        <div className="grid3" onChange={() => show(0)}>
          <label>
            Search
            <input value={text} onChange={(e) => search(e.target.value)} />
          </label>
          <Pick name="Task" options={unique(bank.map((q) => q.type))} value={type} any="All" set={task} />
          <Pick
            name="Review status"
            options={['queue', 'protected', 'quarantined', 'automatically checked', 'local review']}
            value={status}
            any="All"
            set={filter}
          />
          <Pick name="Level" options={['1', '2', '3', '4', '5']} any="All" value={level} set={choose} />
          <Pick name="Family" options={Object.keys(groups)} any="All" value={family} set={select} />
          <Pick
            name="Similarity"
            options={report?.metrics.map((m) => m.kind) || []}
            any="All"
            value={kind}
            set={signature}
          />
        </div>
        <div className="row">
          <b>{view.length} results</b>
          <button disabled={!offset} onClick={() => show(offset / 12 - 1)}>
            Previous
          </button>
          <button disabled={offset + 12 >= view.length} onClick={() => show(offset / 12 + 1)}>
            Next
          </button>
          <button disabled={!sample.length} onClick={() => download('review-samples.json', sample)}>
            Export {sample.length} unprotected samples
          </button>
        </div>
        <div className="row">
          {view.slice(offset, offset + 12).map((q) => (
            <button aria-pressed={q === selected} key={q.id} onClick={() => inspect(q.id)}>
              {q.id}
            </button>
          ))}
        </div>
      </section>
      {selected && (
        <details className="panel stack">
          <summary>Related clusters for {selected.id}</summary>
          {report?.clusters
            .filter((c) => c.ids.includes(selected.id))
            .map((c) => (
              <div className="row" key={c.kind + c.ids[0]}>
                <strong>
                  {c.kind} · {c.ids.length}
                </strong>
                {c.ids
                  .filter((v) => v !== selected.id)
                  .slice(0, 5)
                  .map((k) => (
                    <button
                      key={k}
                      onClick={() => {
                        filter('')
                        task('')
                        signature('')
                        choose('')
                        select('')
                        search(k)
                        inspect(k)
                      }}
                    >
                      {k}
                    </button>
                  ))}
              </div>
            ))}
        </details>
      )}
      {selected && <Inspect key={selected.id} q={selected} />}
    </>
  )
}
