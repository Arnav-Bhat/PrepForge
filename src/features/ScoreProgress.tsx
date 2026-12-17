import { Link } from 'react-router-dom'
import { day, type Exam, type Run, type Result } from '../domain'
import {
  comparison,
  mainMeasure,
  personalGap,
  progression,
  scoreHistory,
  sections,
  targetFor,
  type Sitting,
} from '../engine/scores'
import { useProfile } from '../store'

const signed = (n: number) => (n > 0 ? '+' : '') + Number(n.toFixed(2))
function Trace({ values, floor, ceiling }: { values: number[]; floor: number; ceiling: number }) {
  const xs = values.map((v, i) => [
    8 + (284 * i) / (values.length - 1),
    65 - (58 * (v - floor)) / (ceiling - floor),
  ])
  return (
    <svg
      role="img"
      aria-label={'Scores in date order · ' + values.join(', ')}
      viewBox="0 0 300 74"
      width="100%"
      style={{ maxWidth: 420, color: 'inherit' }}
    >
      <path d="M8 7H292 M8 36H292 M8 65H292" stroke="currentColor" opacity=".15" />
      <polyline
        points={xs.map((p) => p.join(',')).join(' ')}
        stroke="currentColor"
        strokeWidth="2"
        fill="none"
      />
      {xs.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3" fill="currentColor">
          <title>{values[i]}</title>
        </circle>
      ))}
    </svg>
  )
}

function Measure({
  sittings,
  name,
  scope,
  current,
  exam,
}: {
  sittings: Sitting[]
  name: string
  scope: string
  current?: Sitting
  exam: Exam
}) {
  const p = useProfile(),
    trend = progression(sittings, name, scope),
    primary = mainMeasure(exam) === name
  const score = current ? current.scores[name] : trend?.latest
  const target = targetFor(p, exam, name),
    gap = scope === 'Full mock' ? personalGap(p, sittings, exam, name) : undefined
  const legacyGoal = Number(p.targets.TOEFL?.replace(/\+$/, ''))
  const trackLegacy =
    name === 'Overall' && Number.isInteger(legacyGoal) && legacyGoal > 6 && legacyGoal <= 120
  const legacy = name === 'Overall' && score ? comparison(score.value) : undefined
  const label = name === 'Writing' && exam === 'GRE' ? 'Analytical Writing' : name
  const ceiling = exam === 'TOEFL' || name === 'Writing' ? 6 : primary ? 340 : 170
  const floor = exam === 'TOEFL' ? 1 : name === 'Writing' ? 0 : primary ? 260 : 130
  const last = sittings.filter((s) => s.scope === scope).at(-1)
  const reason = (current || last)?.missing[name]
  if (!score || !trend)
    return (
      <div>
        <b>{label} · Unavailable</b>
        <p>{reason || 'Complete a timed mock for this estimate.'}</p>
      </div>
    )
  const milestone = Math.min(
    target && target > score.value ? target : ceiling,
    score.value + (ceiling === 6 ? 0.5 : primary ? 4 : 2),
  )
  return (
    <div className={primary ? 'well stack' : 'stack'}>
      <div className="row spread">
        <strong>
          {label} · {score.value} / {ceiling}
        </strong>
        <span>
          Range {score.low}–{score.high}
        </span>
      </div>
      <small>
        {day(0, new Date(trend.latest.at))} ·{' '}
        {score.self
          ? 'Limited · includes self-ratings'
          : trend.n === 3 && score.count === score.slots
            ? 'Broader evidence'
            : 'Limited evidence'}{' '}
        · {score.route && score.route + ' route · '}
        {score.detail}
      </small>
      {legacy && (
        <p>
          Legacy comparison · {legacy.mid} / 120 midpoint ({legacy.low}–{legacy.high}) · recent mean{' '}
          {Number(
            (trend.points.slice(-3).reduce((sum, x) => sum + comparison(x.value)!.mid, 0) / trend.n).toFixed(
              2,
            ),
          )}
          {trackLegacy && (
            <>
              <br />
              Goal {legacyGoal} ·{' '}
              {legacyGoal <= legacy.mid
                ? 'Reached on the midpoint estimate'
                : legacyGoal - legacy.mid + ' to go'}
            </>
          )}
        </p>
      )}
      {reason && <small>Latest attempt excluded · {reason}</small>}
      <div className="row">
        <span>Best {trend.best}</span>
        <span>Baseline {trend.baseline}</span>
        <span>Change {signed(trend.change)}</span>
        <span>
          Mean of last {trend.n} · {Number(trend.average.toFixed(2))}
        </span>
      </div>
      {trend.points.length > 1 && (
        <Trace values={trend.points.map((x) => x.value)} floor={floor} ceiling={ceiling} />
      )}
      {target !== undefined ? (
        <p>
          Goal {target} ·{' '}
          {target <= score.value
            ? 'Reached on this estimate. Confirm on a fresh form.'
            : target - score.value + ' to go'}
        </p>
      ) : (
        primary && !trackLegacy && <Link to="/settings">Set a {exam === 'GRE' ? '260–340' : '1–6'} goal</Link>
      )}
      {primary && milestone > score.value && (
        <p>Next milestone · {milestone}. Confirm it on an unseen timed mock.</p>
      )}
      {trend.plateau && (
        <Link to="/daily">Three similar results · practise the weakest skill and reassess</Link>
      )}
      {gap && (
        <small>
          Personal calibration · entered practice results averaged {signed(gap.delta)} relative to this
          estimate series across {gap.n} pairs within seven days. No score adjustment.
        </small>
      )}
    </div>
  )
}

export function ScoreProgress({
  exam,
  runs,
  history,
  session,
}: {
  exam: Exam
  runs: Run[]
  history: Result[]
  session?: string
}) {
  const all = scoreHistory(exam, runs, history)
  const current = session ? all.find((s) => s.id === session) : undefined
  const sittings = current ? all.slice(0, all.indexOf(current) + 1) : all
  const scope = current?.scope || 'Full mock',
    main = mainMeasure(exam)
  const measures =
    scope === 'Full mock'
      ? [main, ...sections(exam)]
      : Object.keys({ ...current?.scores, ...current?.missing })
  if (session && !current) return null
  if (!sittings.length)
    return (
      <section className="panel row spread">
        <div>
          <h2>Estimated practice score · {exam}</h2>
          <p>
            Complete an unseen timed module to establish a baseline. A total needs one sufficiently covered
            mock{exam === 'TOEFL' ? ' with all speaking and writing responses rated' : ''}.
          </p>
        </div>
        <Link className="button" to="/sectional">
          Take a timed section
        </Link>
      </section>
    )
  return (
    <section className="panel stack">
      <div className="row spread">
        <h2>Estimated practice score · {exam}</h2>
        <small>{scope} · Provisional estimate</small>
      </div>
      {!current && !sittings.some((s) => s.scope === scope) ? (
        <p>No full mock yet. Open the timed module below to review section evidence.</p>
      ) : (
        measures.map((name) => <Measure key={name} {...{ sittings, name, scope, current, exam }} />)
      )}
      {!session &&
        Array.from(new Set(all.filter((s) => s.scope !== 'Full mock').map((s) => s.scope))).map((block) => (
          <details key={block}>
            <summary>{block} · standalone module</summary>
            {sections(exam)
              .filter((name) =>
                sittings.some((s) => s.scope === block && (s.scores[name] || s.missing[name])),
              )
              .map((name) => (
                <Measure key={name} {...{ sittings, name, exam }} scope={block} />
              ))}
          </details>
        ))}
      {sittings.length > 0 && (
        <details>
          <summary>Assessment history · {sittings.length}</summary>
          {sittings
            .slice()
            .reverse()
            .map((s) => (
              <div key={s.id} className="well stack">
                <Link to={'/results/' + s.id}>
                  {day(0, new Date(s.at))} · {s.title}
                </Link>
                <span>
                  {Object.entries(s.scores)
                    .map(([k, v]) => k + ' ' + v.value)
                    .join(' · ') || 'No eligible score'}
                </span>
                {Object.entries(s.missing).map(([k, v]) => (
                  <small key={k}>
                    {k} · {v}
                  </small>
                ))}
              </div>
            ))}
        </details>
      )}
      <details>
        <summary>How estimates work</summary>
        <p>
          Only completed timed forms count. Each module requires 80% fresh, unaided slots and responses to 70%
          of those. Omissions count as misses. Retakes, coaching and assisted work do not count. Standalone
          modules have their own history. Totals always come from one full mock.
        </p>
        <p>
          For independent accuracy p, add 4p(1−p) times a challenge adjustment. Each mean difficulty level
          above or below 3 adds or subtracts 0.03. Upper and lower adaptive routes add or subtract 0.025. Map
          this fraction linearly to the section scale. Time limits apply without a speed bonus.
        </p>
        <p>
          {exam === 'GRE'
            ? 'Round Quant and Verbal to whole points and sum them. Report a separate rubric self-rating for a submitted Issue essay.'
            : 'Writing averages the sentence task estimate and both rubric self-ratings. Speaking averages the two task means after all eleven responses are rated. Round sections and their overall mean to half bands, ties up. Legacy totals show the midpoint of the ETS comparison interval.'}
        </p>
        <p>
          The range is a sensitivity guide. For objective sections use half the scale span divided by the
          square root of independent stimulus groups, rounded outward. Allow one point for self-rated
          sections. Combine endpoints using the same rule as the total. These are uncalibrated learning
          estimates without statistical confidence or ETS equivalence.
        </p>
        <p>
          All dates for this learner. The baseline is the first eligible result. Trends compare like
          assessments and keep official practice entries separate. Ratings can change during review.
        </p>
      </details>
      <Link to="/mocks">Choose an unseen mock or enter a practice result</Link>
    </section>
  )
}
