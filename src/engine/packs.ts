import { ContentPack, Question, spec, type Guide, type Q } from '../domain'
import { db } from '../db'
import { classify } from './audit'
import { validateImports } from './quality'

export type Pack = ReturnType<typeof ContentPack.parse>
export const packLimit = 20_000_000

export function release(pack: Pack) {
  const { id, version, license, questions } = pack
  return {
    id,
    version,
    license,
    questions,
    manifest: pack.manifest ?? {
      format: 1 as const,
      compatibility: spec.version,
      provenance: 'Legacy pack · see individual question sources',
      questionIds: questions.map((q) => q.id),
    },
  }
}

function identity(q: Q) {
  // Normalize property order and ignore locally calculated eligibility and review status.
  return JSON.stringify(Question.parse({ ...q, status: 'skill', quality: undefined }))
}
export function checkHistory(pack: Pack, snapshots: Q[]) {
  const items = new Map([...pack.questions, ...(pack.previous?.questions ?? [])].map((q) => [q.id, q]))
  for (const q of snapshots) {
    const candidate = items.get(q.id)
    if (candidate && identity(candidate) !== identity(q))
      throw Error('Question ID already used. Assign a new ID to edited material.')
  }
}

export function validatePack(input: unknown, bank: Q[], lessons: Guide[]): Pack {
  const result = ContentPack.safeParse(input)
  if (!result.success) throw Error('Invalid pack schema or format.')
  const pack = result.data
  if (pack.previous && (pack.previous.id !== pack.id || pack.previous.version === pack.version))
    throw Error('Invalid rollback version.')
  if (pack.previous) checkHistory(pack.previous, pack.questions)
  for (const row of [pack, pack.previous]) {
    if (!row) continue
    const { manifest } = release(row)
    if (
      manifest.compatibility !== spec.version ||
      manifest.questionIds.length !== row.questions.length ||
      row.questions.some((q, i) => q.id !== manifest.questionIds[i])
    )
      throw Error('Incompatible version or incorrect question list.')
    row.manifest = manifest
    if (new Blob([JSON.stringify(release(row))]).size > packLimit) throw Error('Split packs above 20 MB.')
    if (
      !row.id.trim() ||
      !row.version.trim() ||
      row.questions.some(
        (q) =>
          !q.source.trim() ||
          q.quality?.reserved ||
          q.quality?.neighbor ||
          ['draft', 'retired', 'quarantined'].includes(q.quality?.state ?? '') ||
          [q.id, q.skill, q.audio?.id, q.group].some(
            (k) => k !== undefined && (!k.trim() || k in Object.prototype || k.includes('@')),
          ),
      )
    )
      throw Error('Invalid identifier, missing source or reserved or held question.')
    // Validate disposable copies. Preserve author declarations in the portable file.
    validateImports(
      row.questions.map((q) => ({ ...q })),
      bank,
      lessons,
    )
  }
  return pack
}

export function packCatalog(packs: Pack[], builtins: Q[], lessons: Guide[]) {
  const reserved = [...builtins],
    items: Q[] = [],
    quarantine = new Set<string>()
  for (const raw of packs) {
    try {
      const pack = validatePack(raw, reserved, lessons)
      const runtime = pack.questions.map((q) => {
        const item: Q = { ...q, status: 'skill', quality: undefined }
        item.quality = {
          ...classify(item, pack.id, []),
          license: q.quality?.license ?? pack.license,
          state: 'structurally validated',
        }
        return item
      })
      items.push(...runtime)
      reserved.push(...pack.questions, ...(pack.previous?.questions ?? []))
    } catch {
      quarantine.add(raw.id)
    }
  }
  return { items, reserved, quarantine }
}

// A single row contains the active release and at most one recovery generation.
export async function installPack(next: Pack, expected: Pack | undefined, builtins: Q[], lessons: Guide[]) {
  if (next.previous) throw Error('Import only one release at a time.')
  return db.transaction('rw', [db.packs, db.runs, db.attempts], async () => {
    const installed = await db.packs.toArray()
    const current = installed.find((p) => p.id === next.id)
    if (JSON.stringify(current) !== JSON.stringify(expected))
      throw Error('Packs changed. Reload and try again.')
    const others = packCatalog(
      installed.filter((p) => p.id !== next.id),
      builtins,
      lessons,
    )
    const candidate = validatePack(
      { ...next, previous: current && release(current) },
      others.reserved,
      lessons,
    )
    const snapshots: Q[] = []
    const ids = new Set([...candidate.questions, ...(candidate.previous?.questions ?? [])].map((q) => q.id))
    await db.runs.each((run) => {
      for (const q of run.pool) if (ids.has(q.id)) snapshots.push(q)
    })
    await db.attempts
      .where('q.id')
      .anyOf([...ids])
      .each((a) => {
        snapshots.push(a.q)
      })
    checkHistory(candidate, snapshots)
    await db.packs.put(candidate)
  })
}
