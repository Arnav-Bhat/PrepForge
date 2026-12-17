import { z } from 'zod'
import { validatePack, checkHistory } from './engine/packs'
import { grade } from './engine/grading'
import { strict } from './domain'
import { type Q, type Guide } from './domain'
import { db, records } from './db'
import { Decision, ContentPack, Settings, Session, Attempt, SRS, Task, Note, spec } from './domain'
const Backup = z.object({
  version: z.union([z.literal(2), z.literal(3)]),
  decisions: Decision.array().default([]),
  content: z.string().regex(/^[23]\.\d+\.\d+$/),
  profile: Settings.array(),
  runs: Session.array(),
  attempts: Attempt.array(),
  cards: SRS.array(),
  tasks: Task.array(),
  notes: Note.array(),
  packs: ContentPack.array(),
})
export function previewBackup(input: unknown) {
  const b = Backup.parse(input)
  return (
    'Backup v' +
    b.version +
    ' · content ' +
    b.content +
    ' · ' +
    b.runs.length +
    ' sessions · ' +
    b.attempts.length +
    ' attempts · ' +
    b.cards.length +
    ' cards · ' +
    b.packs.length +
    ' packs. Audio is separate.'
  )
}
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
      const payload: Record<string, unknown> = { version: 3, content: spec.version }
      for (const k of keys) payload[k] = await db[k].toArray()
      return Backup.parse(payload)
    },
  )
}
export async function restore(input: unknown, replace: boolean, bank: Q[] = [], lessons: Guide[] = []) {
  const b = Backup.parse(input)
  if (bank.length) {
    const all = [...bank]
    const existing = replace ? [] : await db.packs.toArray()
    for (const pack of existing) {
      checkHistory(
        pack,
        b.runs.flatMap((r) => r.pool),
      )
      all.push(...pack.questions, ...(pack.previous?.questions ?? []))
    }
    const snapshots = b.packs.length
      ? [...b.runs, ...(replace ? [] : await db.runs.toArray())].flatMap((r) => r.pool)
      : []
    for (const [i, item] of b.packs.entries()) {
      if (existing.some((p) => p.id === item.id)) continue
      const pack = validatePack(item, all, lessons)
      checkHistory(pack, snapshots)
      b.packs[i] = pack
      all.push(...pack.questions, ...(pack.previous?.questions ?? []))
    }
  }
  if (b.packs.length && !bank.length) throw Error('Restore packs with the installed catalog.')
  if (
    b.profile.some((p) => p.id !== 'me' || p.max > 300 || p.minutes > 300) ||
    b.tasks.some(
      (t) =>
        !/^\/(?:daily|quiz|practice|mocks|learn|sectional|vocabulary|mistakes|writing|speaking)(?:\?|\/|$)/.test(
          t.link,
        ),
    )
  )
    throw Error('Invalid preferences or task.')
  const sessions = new Map(b.runs.map((r) => [r.id, r]))
  const protectedIds = new Set(
    bank.filter((q) => q.protected || q.quality?.neighbor || q.quality?.reserved).map((q) => q.id),
  )
  const active = (r: (typeof b.runs)[number]) => strict(r) && ['active', 'instructions'].includes(r.state)
  if (b.runs.filter(active).length > 1) throw Error('Concurrent exams.')
  for (const a of b.attempts) {
    const q = sessions.get(a.session)?.pool.find((q) => q.id === a.q.id)
    if (
      !q ||
      q.version !== a.q.version ||
      q.fingerprint !== a.q.fingerprint ||
      a.id !== a.session + '/' + q.id
    )
      throw Error('Attempt snapshot mismatch.')
    if (b.content === spec.version && q.version === spec.version) {
      const g = grade(q, a.value)
      if (g.total !== a.total || g.points !== a.points) throw Error('Invalid grade.')
    }
  }
  for (const a of b.attempts)
    if (a.points < 0 || a.points > a.total || a.seconds < 0 || !sessions.has(a.session))
      throw Error('Broken attempt')
  for (const k of keys)
    if (new Set(b[k].map((x) => x.id)).size !== b[k].length) throw Error('Duplicate records in backup.')
  for (const r of b.runs)
    if (
      r.pool.length > 500 ||
      r.ids.length > 500 ||
      new Set(r.pool.map((q) => q.id)).size !== r.pool.length ||
      (strict(r) &&
        (r.checked.length || Object.keys(r.hints).length || Object.keys(r.certainty || {}).length)) ||
      (['active', 'instructions', 'paused'].includes(r.state) &&
        r.pool.some((q) => protectedIds.has(q.id) && (!q.protected || r.form?.id !== q.protected))) ||
      !r.ids[r.pos] ||
      r.pos < 0 ||
      new Set(r.ids).size !== r.ids.length ||
      (['active', 'instructions', 'paused'].includes(r.state) &&
        r.pool.some((q) => q.protected && (r.mode !== 'mock' || q.protected !== r.form?.id))) ||
      (r.form &&
        Object.values(r.form.blocks).some((block) =>
          Object.values(block).some((ids) => ids.some((id) => !r.pool.some((q) => q.id === id))),
        )) ||
      !r.ids.every((id) => r.pool.some((q) => q.id === id)) ||
      (r.form && !spec.modules[r.block])
    )
      throw Error('Invalid session references.')
  return db.transaction(
    'rw',
    keys.map((k) => db[k]),
    async () => {
      if (await db.runs.where('state').anyOf(['active', 'instructions']).filter(strict).first())
        throw Error('Finish the active exam first.')
      if (!replace)
        for (const r of b.runs) {
          const local = await db.runs.get(r.id)
          if (local && JSON.stringify(Session.parse(local)) !== JSON.stringify(r))
            throw Error('Conflicting session versions. Use replace with recovery.')
        }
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
