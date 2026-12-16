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
  small: false,
  collapse: () => set((s) => ({ small: !s.small })),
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
export const library = store<{ bank: Q[]; lessons: Guide[]; forms: Form[]; ready: boolean }>(() => ({
  bank: [],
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
  library.setState({
    lessons,
    forms,
    bank: [...data.flat(), ...packs.flatMap((p) => p.questions)],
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
  ) => {
    try {
      const r = create(pool, mode, title, seconds, form, order, branch)
      await db.runs.add(r)
      go('/exam/' + r.id)
    } catch (e) {
      warn(e)
    }
  }
}
export const useHistory = () => useLiveQuery(() => db.attempts.orderBy('at').toArray(), [], [])
export const useRuns = () => useLiveQuery(() => db.runs.orderBy('updated').reverse().toArray(), [], [])
export const useCards = () => useLiveQuery(() => db.cards.toArray(), [], [])
export const useBank = () => library((s) => s.bank).filter((q) => !q.protected)
