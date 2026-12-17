import { useMemo } from 'react'
import { ordinary } from './engine/skills'
import { packCatalog } from './engine/packs'
import { create as store } from 'zustand'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { db } from './db'
import { defaults, type Profile, type Guide, type Form, type Q, type Run } from './domain'
import { create } from './engine/session'
export const ui = store<{
  message: string
  alert: (message: string) => void
  drawer: boolean
  toggle: () => void
  small: boolean
  collapse: () => void
}>((set) => ({
  message: '',
  alert: (message) => set({ message }),
  drawer: false,
  toggle: () => set((s) => ({ drawer: !s.drawer })),
  small: typeof localStorage !== 'undefined' && localStorage.getItem('rail') === 'compact',
  collapse: () =>
    set((s) => {
      localStorage.setItem('rail', s.small ? 'open' : 'compact')
      return { small: !s.small }
    }),
}))
export const warn = (e: unknown) =>
  ui
    .getState()
    .alert(e instanceof Error ? e.message : 'Storage or content unavailable. Check free space and retry.')
let cachedProfile = defaults
export const useProfile = () => useLiveQuery(() => db.profile.get('me')) ?? cachedProfile
export const save = (p: Profile) => {
  cachedProfile = p
  return db.profile.put(p)
}
export async function json<T>(url: string): Promise<T> {
  const r = await fetch(url)
  if (!r.ok || !r.headers.get('content-type')?.includes('json'))
    throw Error('Missing data at ' + url + '. Check offline readiness in Content packs.')
  return r.json()
}
export const library = store<{
  bank: Q[]
  builtins: Q[]
  quarantine: Set<string>
  lessons: Guide[]
  forms: Form[]
  ready: boolean
}>(() => ({
  bank: [],
  builtins: [],
  quarantine: new Set(),
  lessons: [],
  forms: [],
  ready: false,
}))
export async function load() {
  cachedProfile = (await db.profile.get('me')) ?? defaults
  const m = await json<{ files: string[]; forms?: boolean }>('/bank/manifest.json')
  const [lessons, forms] = await Promise.all([
    json<Guide[]>('/bank/lessons.json'),
    m.forms ? json<Form[]>('/bank/forms.json') : [],
  ])
  const data = await Promise.all(m.files.map((f) => json<Q[]>('/bank/' + f + '.json')))
  const packs = await db.packs.toArray()
  const builtins = data.flat()
  const { items, quarantine } = packCatalog(packs, builtins, lessons)
  const bank = [...builtins, ...items]
  const decisions = await db.decisions.orderBy('at').toArray()
  const holds = new Set<string>()
  for (const d of decisions)
    if (d.action === 'hold') holds.add(d.qid + '@' + d.version)
    else if (d.action === 'clear') holds.delete(d.qid + '@' + d.version)
  const groups = new Set(bank.flatMap((q) => (q.group && holds.has(q.id + '@' + q.version) ? [q.group] : [])))
  for (const q of bank)
    if (holds.has(q.id + '@' + q.version) || groups.has(q.group || '')) {
      if (q.quality) {
        q.quality.state = 'quarantined'
        q.quality.eligible = false
        q.quality.flags.push('Local editorial hold')
      }
    }
  library.setState({
    builtins,
    quarantine,
    lessons,
    forms,
    bank,
    ready: true,
  })
}
export function useStart() {
  const go = useNavigate()
  return async (
    pool: Q[],
    mode: Run['mode'] = 'practice',
    title = 'Practice',
    seconds = 0,
    form?: Form,
    order?: string[],
    branch?: string,
    coaching?: Run['coaching'],
    draft?: string,
  ) => {
    try {
      const r = create(pool, mode, title, seconds, form, order, branch)
      if (!form && coaching) r.coaching = coaching
      if (mode === 'practice' && draft && pool.length === 1 && pool[0].interaction.kind === 'essay')
        r.answers[pool[0].id] = [draft]
      await db.transaction('rw', db.runs, async () => {
        if (
          await db.runs
            .where('state')
            .anyOf(['active', 'instructions'])
            .filter((x) => x.mode === 'section' || x.mode === 'mock')
            .first()
        )
          throw Error('Finish the active assessment first.')
        const forbidden = new Set(
          library
            .getState()
            .bank.filter((q) => !ordinary(q))
            .map((q) => q.id + '@' + q.version),
        )
        if (!form?.protected && pool.some((q) => forbidden.has(q.id + '@' + q.version)))
          throw Error('A selected item is on hold or reserved.')
        await db.runs.add(r)
      })
      go('/exam/' + r.id)
    } catch (e) {
      warn(e)
    }
  }
}
export const useHistory = () => useLiveQuery(() => db.attempts.orderBy('at').toArray(), [], [])
export const useRuns = () => useLiveQuery(() => db.runs.orderBy('updated').reverse().toArray(), [], [])
export const useCards = () => useLiveQuery(() => db.cards.toArray(), [], [])
export function useBank() {
  const bank = library((s) => s.bank)
  return useMemo(() => bank.filter(ordinary), [bank])
}
