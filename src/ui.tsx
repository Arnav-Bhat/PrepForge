import { Link } from 'react-router-dom'
import { type ReactNode } from 'react'
import { label } from './domain'
import { ArrowRight } from 'lucide-react'
export function Head({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="row spread pagehead">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children}
    </div>
  )
}
export function Pick({
  name,
  value,
  options,
  set,
  any,
}: {
  name: string
  value: string
  options: string[]
  set: (x: string) => void
  any?: string
}) {
  return (
    <label>
      {name}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {any && <option value="">{any}</option>}
        {options.map((x) => (
          <option key={x} value={x}>
            {label(x)}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Empty({
  children,
  to = '/practice',
  action = 'Explore practice',
}: {
  children: ReactNode
  to?: string
  action?: string
}) {
  return (
    <section className="panel stack">
      <p>{children}</p>
      <Link to={to}>
        {action} <ArrowRight />
      </Link>
    </section>
  )
}
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) + '%' : '—')
export function format(t: number) {
  const s = Math.ceil(t)
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}
