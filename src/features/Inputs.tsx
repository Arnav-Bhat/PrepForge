import { useState } from 'react'
import { type Q } from '../domain'
import { Minus, Plus } from 'lucide-react'
type InputProps = { q: Q; v: string[]; set: (v: string[]) => void; locked: boolean; exam: boolean }
function Choices({ q, v, set, locked }: InputProps) {
  const i = q.interaction
  if (!('options' in i)) return null
  const multi = i.kind === 'multi'
  return (
    <div className="stack">
      {i.kind === 'sentence' && (
        <small>Choose a sentence in the passage or select the matching option below.</small>
      )}
      {multi && <small>{q.type === 'equivalence' ? 'Choose exactly two' : 'Select all that apply'}</small>}
      {i.options.map((o, j) => (
        <label className={'choice ' + (v.includes(o.id) ? 'selected' : '')} key={o.id}>
          <input
            type={multi ? 'checkbox' : 'radio'}
            name={q.id}
            disabled={locked}
            checked={v.includes(o.id)}
            onChange={() =>
              set(multi ? (v.includes(o.id) ? v.filter((x) => x !== o.id) : [...v, o.id]) : [o.id])
            }
          />
          <b>{String.fromCharCode(65 + j)}</b> {o.text}
        </label>
      ))}
    </div>
  )
}
function Entry({ q, v, set, locked }: InputProps) {
  const frac = q.interaction.kind === 'fraction',
    parts = (v[0] || '').split('/')
  return (
    <div className="row">
      {(frac ? ['Numerator', 'Denominator'] : ['Your answer']).map((x, i) => (
        <label key={x}>
          {x}
          <input
            autoComplete="off"
            disabled={locked}
            value={parts[i] || ''}
            onChange={(e) => {
              parts[i] = e.target.value
              set([frac ? [parts[0], parts[1]].join('/') : e.target.value])
            }}
          />
        </label>
      ))}
    </div>
  )
}
function Blanks({ q, v, set, locked }: InputProps) {
  const i = q.interaction
  if (i.kind !== 'blanks' && i.kind !== 'words') return null
  const fill = (j: number, x: string) => set(q.answer.map((_, k) => (j === k ? x : v[k] || '')))
  return i.kind === 'blanks' ? (
    <div className="grid3">
      {i.groups.map((g, j) => (
        <fieldset key={j} disabled={locked}>
          <legend>Blank {j + 1}</legend>
          {g.map((o) => (
            <label className="choice" key={o.id}>
              <input name={'b' + j} type="radio" checked={v[j] === o.id} onChange={() => fill(j, o.id)} />
              {o.text}
            </label>
          ))}
        </fieldset>
      ))}
    </div>
  ) : (
    <div className="prose completion">
      <p className="muted">
        Finish each word. Type only the missing letters. Use Tab to move between blanks.
      </p>
      {q.stem.split('___').map((s, j) => {
        const prefix = i.prefixes[j]
        if (!prefix) return <span key={j}>{s}</span>
        const before = s.endsWith(prefix) ? s.slice(0, -prefix.length) : s
        return (
          <span key={j}>
            {before}
            <span className="word-unit">
              {prefix}
              <input
                disabled={locked}
                placeholder={'·'.repeat(q.answer[j].length)}
                aria-label={'Missing letters ' + (j + 1) + ' · ' + q.answer[j].length + ' letters'}
                className="suffix"
                style={{ width: q.answer[j].length + 0.85 + 'ch' }}
                spellCheck={false}
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="off"
                maxLength={q.answer[j].length}
                value={v[j] || ''}
                onChange={(e) => fill(j, e.target.value)}
              />
            </span>
          </span>
        )
      })}
      <small className="block">
        {q.answer.filter((x, k) => v[k]?.trim().length === x.length).length} of 10 blanks filled
      </small>
    </div>
  )
}
export function Restored({ q, v }: { q: Q; v: string[] }) {
  if (q.interaction.kind !== 'words') return null
  const prefixes = q.interaction.prefixes
  const right = (j: number) => v[j]?.trim().toLowerCase() === q.answer[j].toLowerCase()
  return (
    <div className="stack">
      <p className="prose">
        {q.stem.split('___').map((s, j) =>
          !prefixes[j] ? (
            <span key={j}>{s}</span>
          ) : (
            <span key={j}>
              {s.slice(0, -prefixes[j].length)}
              <strong className={right(j) ? 'good' : 'bad'}>{prefixes[j] + q.answer[j]}</strong>
            </span>
          ),
        )}
      </p>
      <table>
        <thead>
          <tr>
            <th>Blank</th>
            <th>Your answer</th>
            <th>Correct answer</th>
          </tr>
        </thead>
        <tbody>
          {prefixes.map((p, j) => (
            <tr key={j}>
              <td>
                {j + 1} · {right(j) ? 'Correct' : v[j] ? 'Review' : 'Omitted'}
              </td>
              <td>
                {p}
                <strong className={right(j) ? 'good' : 'bad'}>{v[j] || '…'}</strong>
              </td>
              <td>
                {p}
                <strong>{q.answer[j]}</strong>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Check the highlighted endings against the complete words above. Keep the printed letters and add only
        the missing part.
      </p>
    </div>
  )
}
function Tokens({ q, v, set, locked }: InputProps) {
  const i = q.interaction
  if (i.kind !== 'tokens') return null
  return (
    <fieldset disabled={locked} className="stack">
      <div
        aria-label="Your sentence"
        role="group"
        className="row well"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          const x = e.dataTransfer.getData('text')
          if (i.tokens.some((t) => t.id === x) && !v.includes(x)) set([...v, x])
        }}
      >
        {v.map((x) => (
          <button key={x} onClick={() => set(v.filter((y) => x !== y))}>
            {i.tokens.find((t) => t.id === x)?.text} <Minus />
          </button>
        ))}
        {i.end}
      </div>
      <div className="row">
        {i.tokens
          .filter((t) => !v.includes(t.id))
          .map((t) => (
            <button
              key={t.id}
              draggable
              onDragStart={(e) => e.dataTransfer.setData('text', t.id)}
              onClick={() => set([...v, t.id])}
            >
              <Plus />
              {t.text}
            </button>
          ))}
      </div>
      <div className="row">
        <button onClick={() => set(v.slice(0, -1))}>Undo</button>
        <button onClick={() => set([])}>Reset</button>
      </div>
    </fieldset>
  )
}
function Essay({ v, set, exam, locked }: InputProps) {
  return (
    <label>
      Response
      <textarea
        rows={13}
        value={v[0] || ''}
        spellCheck={!exam}
        autoComplete="off"
        autoCorrect={exam ? 'off' : 'on'}
        disabled={locked}
        onChange={(e) => set([e.target.value])}
      />
      <small>
        {v[0]?.match(/\S+/g)?.length || 0} words · {v[0]?.match(/[.!?]+/g)?.length || 0} sentence endings ·
        Autosaved on this device
      </small>
    </label>
  )
}
const registry = {
  single: Choices,
  multi: Choices,
  sentence: Choices,
  qc: Choices,
  numeric: Entry,
  fraction: Entry,
  blanks: Blanks,
  words: Blanks,
  tokens: Tokens,
  essay: Essay,
  record: () => null,
}
export function Inputs(props: InputProps) {
  const Input = registry[props.q.interaction.kind]
  return <Input {...props} />
}
export function DataView({ q }: { q: Q }) {
  const d = q.data
  if (!d)
    return q.skill === 'triangles' ? (
      <svg
        viewBox="0 0 300 130"
        width="285"
        role="img"
        aria-label="Triangle with perpendicular height, not to scale"
      >
        <path stroke="currentColor" fill="none" d="M20 90L90 12L250 90Z M90 12V90h10v-10H90" />
        <text x="15" y="119" fill="currentColor">
          Perpendicular height · not to scale
        </text>
      </svg>
    ) : null
  const points = d.values.map((n, j) => [50 + 100 * j, 110 - (n * 90) / Math.max(...d.values)])
  return (
    <div>
      {d.kind !== 'table' && (
        <svg viewBox="0 0 300 125" width="300" aria-label="Monthly counts, values provided in table">
          <polyline
            stroke="currentColor"
            strokeWidth={2}
            fill="none"
            points={d.kind === 'line' ? points.map((x) => x.join(',')).join(' ') : ''}
          />
          {points.map(([x, y]) =>
            d.kind === 'line' ? (
              <circle key={x} cx={x} cy={y} r={5} fill="var(--accent)" />
            ) : (
              <rect key={x} x={x - 26} width={52} y={y} height={110 - y} fill="var(--accent)" />
            ),
          )}
        </svg>
      )}
      <table>
        <caption>Monthly orders</caption>
        <thead>
          <tr>
            {['April', 'May', 'June'].map((x) => (
              <th key={x}>{x}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {d.values.map((x, i) => (
              <td key={i}>{x}</td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  )
}
export function calculate(s: string) {
  const tokens = s.match(/\d*\.?\d+|[-+*/()√]/g) || []
  if (tokens.join('') !== s || s.length > 120) throw Error()
  let i = 0
  function atom(): number {
    const t = tokens[i++]
    if (t === '-') return -atom()
    if (t === '√') return Math.sqrt(atom())
    if (t === '(') {
      const x = expr()
      if (tokens[i++] !== ')') throw Error()
      return x
    }
    return Number(t)
  }
  function product() {
    let n = atom()
    while (['*', '/'].includes(tokens[i])) n = tokens[i++] === '*' ? n * atom() : n / atom()
    return n
  }
  function expr() {
    let n = product()
    while (['+', '-'].includes(tokens[i])) n = tokens[i++] === '+' ? n + product() : n - product()
    return n
  }
  const out = expr()
  if (i !== tokens.length || !Number.isFinite(out)) throw Error()
  return String(+out.toPrecision(13))
}
export function Calculator({ transfer }: { transfer?: (v: string) => void }) {
  const [s, set] = useState('')
  function press(k: string) {
    try {
      set(k === 'C' ? '' : k === '⌫' ? s.slice(0, -1) : k === '=' ? calculate(s) : s + k)
    } catch {
      set('Invalid')
    }
  }
  return (
    <section className="panel calc">
      <input
        aria-label="Calculation"
        value={s}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') press('=')
        }}
      />
      {[...'C⌫()789/456*123-0.√+='].map((k) => (
        <button key={k} onClick={() => press(k)}>
          {k}
        </button>
      ))}
      {transfer && (
        <button
          onClick={() => {
            try {
              transfer(calculate(s))
            } catch {
              set('Invalid')
            }
          }}
        >
          Transfer
        </button>
      )}
    </section>
  )
}
