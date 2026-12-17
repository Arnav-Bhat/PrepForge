import { z } from 'zod'
const entry = z.object({
  id: z.union([z.literal('default'), z.uuid()]),
  name: z.string().trim().min(1).max(40),
})
const index = z
  .object({ active: z.string(), learners: z.array(entry).min(1) })
  .refine(
    ({ active, learners }) =>
      learners.some((l) => l.id === active) &&
      learners.some((l) => l.id === 'default') &&
      learners.length === new Set(learners.map((l) => l.id)).size,
  )
const storage = 'prepforge.learners.v1'
export function registry(raw: string | null) {
  return raw === null
    ? { active: 'default', learners: [{ id: 'default', name: 'Default learner' }] }
    : index.parse(JSON.parse(raw))
}
const web = typeof window !== 'undefined'
export const readLearners = () => registry(web ? localStorage.getItem(storage) : null)
export function writeLearners(next: ReturnType<typeof registry>) {
  localStorage.setItem(storage, JSON.stringify(index.parse(next)))
}
export const identity = (() => {
  try {
    return readLearners().active
  } catch {
    return 'unavailable'
  }
})()
export const databaseName = (id: string) => (id === 'default' ? 'prepforge-v2' : 'prepforge-learner-' + id)
export const keyFor = (id: string) => 'prepforge-ai' + (id === 'default' ? '' : '.' + id)
export const providerKey = keyFor(identity)
export const gate = 'prepforge-learner-switch'
const tab = 'prepforge-tab'
if (web) {
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) location.reload()
  })
  window.addEventListener('storage', (e) => {
    if (e.key === storage && readLearners().active !== identity) location.reload()
  })
  if (navigator.locks)
    void navigator.locks.request(
      tab,
      { mode: 'shared' },
      () =>
        new Promise<void>((resolve) => window.addEventListener('pagehide', () => resolve(), { once: true })),
    )
}
export async function alone() {
  if (!navigator.locks) throw Error('Use a secure browser with Web Locks to manage profiles.')
  const locks = await navigator.locks.query()
  if ((locks.held || []).filter((x) => x.name === tab).length > 1)
    throw Error('Close other PrepForge tabs before changing learners or replacing progress.')
  if (readLearners().active !== identity) throw Error('Learner changed. Reload this window.')
}
