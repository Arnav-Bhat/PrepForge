import { z } from 'zod'
import { db, records } from './db'
import { ContentPack, Settings, Session, Attempt, SRS, Task, Note, spec } from './domain'
const Backup = z.object({
  version: z.literal(2),
  content: z.string(),
  profile: Settings.array(),
  runs: Session.array(),
  attempts: Attempt.array(),
  cards: SRS.array(),
  tasks: Task.array(),
  notes: Note.array(),
  packs: ContentPack.array(),
})
const keys = Object.keys(records) as (keyof typeof records)[]
export function download(name: string, data: unknown) {
  const url = URL.createObjectURL(
      data instanceof Blob ? data : new Blob([JSON.stringify(data)], { type: 'application/json' }),
    ),
    a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
export async function backup() {
  return db.transaction(
    'r',
    keys.map((k) => db[k]),
    async () => {
      const payload: Record<string, unknown> = { version: 2, content: spec.version }
      for (const k of keys) payload[k] = await db[k].toArray()
      return Backup.parse(payload)
    },
  )
}
export async function restore(input: unknown, replace: boolean) {
  const b = Backup.parse(input)
  for (const k of keys)
    if (new Set(b[k].map((x) => x.id)).size !== b[k].length) throw Error('Duplicate records in backup.')
  for (const r of b.runs)
    if (
      !r.ids[r.pos] ||
      !r.ids.every((id) => r.pool.some((q) => q.id === id)) ||
      (r.form && !spec.modules[r.block])
    )
      throw Error('Invalid session references.')
  return db.transaction(
    'rw',
    keys.map((k) => db[k]),
    async () => {
      let conflicts = 0
      for (const k of keys) {
        const table = db.table(k)
        if (replace) await table.clear()
        const existing = new Set(await table.toCollection().primaryKeys())
        const rows = b[k].filter((x) => !existing.has(x.id))
        conflicts += b[k].length - rows.length
        await table.bulkAdd(rows)
      }
      return conflicts
    },
  )
}
