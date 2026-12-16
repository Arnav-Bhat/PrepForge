import { useState } from 'react'
import { day, uid, Benchmark, type Result, unique } from '../domain'
import { save, useProfile, library } from '../store'
import { firsts, summary } from '../engine/study'
import { Pick, pct } from '../ui'
export function Benchmarks({ rows }: { rows: Result[] }) {
  const p = useProfile(),
    gre = p.exam === 'GRE'
  const [date, choose] = useState(day()),
    [measure, set] = useState(gre ? 'Quant' : 'Overall'),
    [score, enter] = useState('')
  const benchmarks = p.benchmarks || [],
    records = benchmarks.filter((x) => x.exam === p.exam && x.measure === measure)
  const checked = Benchmark.safeParse({ id: uid(), exam: p.exam, date, measure, score: +score })
  const clean = firsts(
    rows.filter((a) => a.q.exam === p.exam && (measure === 'Overall' || a.q.section === measure)),
  )
  const s = summary(clean),
    lessons = library((x) => x.lessons).filter(
      (l) => l.exam === p.exam && (measure === 'Overall' || l.section === measure),
    )
  return (
    <details className="panel">
      <summary>Compare an official practice result</summary>
      <div className="stack">
        <p>
          Enter scores only. Results stay on this device. Keep the official scale separate from practice
          accuracy.
        </p>
        <div className="grid3">
          <Pick
            name="Measure"
            options={
              gre
                ? ['Quant', 'Verbal', 'Writing']
                : ['Overall', 'Reading', 'Listening', 'Writing', 'Speaking']
            }
            value={measure}
            set={set}
          />
          <label>
            Test date
            <input type="date" value={date} max={day()} onChange={(e) => choose(e.target.value)} />
          </label>
          <label>
            Official practice score · {gre ? (measure === 'Writing' ? '0–6' : '130–170') : '1–6'}
            <input
              type="number"
              step={gre && measure !== 'Writing' ? 1 : 0.5}
              value={score}
              onChange={(e) => enter(e.target.value)}
            />
          </label>
        </div>
        <button
          disabled={!score || !checked.success || date > day()}
          onClick={() => {
            if (checked.success) {
              void save({ ...p, benchmarks: [...benchmarks, checked.data] })
              enter('')
            }
          }}
        >
          Save benchmark
        </button>
        <p>
          PrepForge objective first attempts ·{' '}
          {s.n
            ? pct(s.points, s.total) +
              ' · median ' +
              Math.round(s.median) +
              ' s · ' +
              unique(clean.map((x) => x.q.skill)).length +
              ' of ' +
              lessons.length +
              ' skills'
            : 'Insufficient evidence'}
        </p>
        {records.map((r) => (
          <div key={r.id} className="row">
            <b>
              {r.date} · {r.measure} · {r.score}
            </b>
            <button onClick={() => save({ ...p, benchmarks: benchmarks.filter((x) => x.id !== r.id) })}>
              Remove score
            </button>
          </div>
        ))}
        <small>
          {records.length < 2
            ? 'Insufficient evidence for a trend.'
            : 'Compare directions across several dates. Different test populations, task mix and scoring prevent direct conversion.'}{' '}
          Self-entered results never calibrate the bank.
        </small>
      </div>
    </details>
  )
}
