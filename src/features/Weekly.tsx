import { Link } from 'react-router-dom'
import { day, label, type Result, type Plan } from '../domain'
import { firsts, summary, weakest } from '../engine/study'
import { pct } from '../ui'
export function Weekly({ rows, tasks }: { rows: Result[]; tasks: Plan[] }) {
  const a = firsts(rows),
    now = summary(a.filter((x) => day(0, new Date(x.at)) >= day(-6))),
    previous = summary(
      a.filter((x) => day(0, new Date(x.at)) >= day(-13) && day(0, new Date(x.at)) < day(-6)),
    )
  return (
    <section className="panel stack">
      <h2>Next four weeks</h2>
      <div className="grid2">
        {[0, 7, 14, 21].map((start) => {
          const week = tasks.filter((t) => t.date >= day(start) && t.date <= day(start + 6) && !t.skip)
          const remaining = week.filter((t) => !t.done)
          return (
            <div className="well" key={start}>
              <b>
                {day(start)} – {day(start + 6)}
              </b>
              <p>
                {remaining.length} days left · {remaining.reduce((sum, t) => sum + t.minutes, 0)} min ·{' '}
                {week.length - remaining.length} completed
              </p>
              <small>
                {['GRE', 'TOEFL']
                  .map((e) => e + ' ' + remaining.filter((t) => t.exam === e).length)
                  .join(' · ')}
              </small>
            </div>
          )
        })}
      </div>
      <h2>Weekly review</h2>
      <p>Independent first attempts in the last seven days</p>
      <div className="grid2">
        {[now, previous].map((s, i) => (
          <div className="well" key={i}>
            <b>
              {i ? 'Previous week' : 'This week'} · {s.n} screens
            </b>
            <p>
              {s.n
                ? pct(s.points, s.total) + ' correct · ' + Math.round(s.avg) + 's average'
                : 'No observations'}
            </p>
          </div>
        ))}
      </div>
      {weakest(a)
        .slice(0, 3)
        .map((x) => (
          <Link key={x.skill} to={'/learn/' + a.find((r) => r.q.skill === x.skill)!.q.lesson}>
            {label(x.skill)} · {pct(x.points, x.total)} · Review lesson
          </Link>
        ))}
      {!now.n && <Link to="/sectional">Take a baseline section</Link>}
    </section>
  )
}
