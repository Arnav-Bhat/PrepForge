import { Link } from 'react-router-dom'
import { day, label, type Q, type Run, type Result } from '../domain'
import { useStart } from '../store'
import { mixes, recoverySet, type Adaptive } from '../engine/recovery'
import { levelOf } from '../engine/skills'

export function Recovery({
  plan,
  bank,
  rows,
  runs,
  minutes,
}: {
  plan: Adaptive
  bank: Q[]
  rows: Result[]
  runs: Run[]
  minutes: number
}) {
  const start = useStart()
  const { skill, lesson, pace, reason, pending, plateau, due } = plan
  const current = runs.find(
    (r) => r.exam === plan.exam && r.coaching?.recovery && ['active', 'paused'].includes(r.state),
  )
  const ready = !pending || !due || due <= day()
  const items = ready && !current && skill ? recoverySet(plan, bank, rows, runs) : []
  const audio = new Map(items.flatMap((q) => (q.audio ? [[q.audio.id, q.audio.seconds] as const] : [])))
  const seconds = items.reduce((s, q) => s + q.target, 0) + [...audio.values()].reduce((s, n) => s + n, 0)
  const time = Math.ceil(seconds / 60)
  const challenge = items.filter((x) => levelOf(x) >= 4).length
  return (
    <section className="well stack">
      <h3>
        {pace} mix{skill ? ' · ' + label(skill) : ''}
      </h3>
      {plateau && (
        <p>
          Three comparable mocks show little change in {plateau}. Work through the recurring error before
          trying a fresh form.
        </p>
      )}
      {plan.passed && !skill && (
        <p>Independent check passed. Return to exam-level work and confirm progress on a fresh assessment.</p>
      )}
      {reason && (
        <p>
          {label(reason)}
          {plan.count ? ' · ' + plan.count + ' recent errors with this pattern' : ''}. {plan.tip}
        </p>
      )}
      <small>
        Target mix from very easy to very hard · {mixes[pace].join('% / ')}%. Due reviews, complete passages,
        time and available difficulty levels take priority.
      </small>
      {skill && (
        <>
          {lesson && (
            <div className="row">
              <Link to={'/learn/' + lesson}>Review the method</Link>
              <Link to={'/tutor/' + lesson}>Work with the tutor</Link>
            </div>
          )}
          {pending ? (
            <p>
              Independent reassessment{' '}
              {due ? 'scheduled for ' + due : 'available now because no study date fits before the exam'}. Use
              fresh questions without hints. Aim for 80% without guessing.
            </p>
          ) : (
            <p>
              Use hints as needed. Finish the set to schedule an unseen check after two days. Only timed
              assessments update practice scores.
            </p>
          )}
          {current ? (
            <Link to={'/exam/' + current.id}>Resume {current.title}</Link>
          ) : (
            ready &&
            (!items.length ? (
              <p>
                Not enough fresh items for this skill. Choose a new timed section for independent practice.
              </p>
            ) : (
              <>
                <small>
                  Optional separate set · {items.length} screens · {challenge} hard or very hard · about{' '}
                  {time} min. {time > minutes ? 'Longer than this study block. Allow extra time.' : ''}
                </small>
                <button
                  onClick={() =>
                    start(
                      items,
                      pending ? 'quiz' : 'practice',
                      (pending ? 'Independent reassessment' : 'Recovery') + ' · ' + label(skill),
                      pending ? seconds : 0,
                      undefined,
                      undefined,
                      undefined,
                      { kind: pending ? 'checkpoint' : 'remediation', recovery: true, skill },
                    )
                  }
                >
                  {pending ? 'Start independent reassessment' : 'Start guided recovery'}
                </button>
              </>
            ))
          )}
        </>
      )}
    </section>
  )
}
