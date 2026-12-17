import 'fake-indexeddb/auto'
import fs from 'node:fs'
import { expect, it } from 'vitest'
import { db } from '../src/db'
import { Question, spec, type Q } from '../src/domain'
import { create } from '../src/engine/session'
import { ordinary, eligible } from '../src/engine/skills'
import { checkHistory, installPack, release, packCatalog, validatePack } from '../src/engine/packs'
const read = (name: string) => JSON.parse(fs.readFileSync('public/bank/' + name + '.json', 'utf8'))
const lessons = read('lessons'),
  builtin = Question.parse(read('quant')[0])
const q: Q = {
  ...builtin,
  id: 'ours',
  fingerprint: 'ours',
  source: 'Local example',
  stem: 'How much is 27% of 400?',
  answer: ['108'],
  explanation: 'Four groups of one hundred each contribute 27.',
  status: 'approved',
  quality: { ...builtin.quality!, state: 'editorially reviewed', reviewEvidence: 'Author notes' },
}
const legacy = { id: 'addon', version: 'one', license: 'Private', questions: [q] }
const bank = [builtin]
it('upgrades legacy metadata, preserving evidence without granting assessment eligibility', () => {
  const pack = validatePack(legacy, bank, lessons)
  expect(pack.manifest).toMatchObject({ compatibility: spec.version, questionIds: ['ours'] })
  const [runtime] = packCatalog([pack], bank, lessons).items
  expect(ordinary(runtime)).toBe(true)
  expect(eligible(runtime)).toBe(false)
  expect(runtime.quality?.state).toBe('structurally validated')
  expect(release(pack).questions[0].quality?.reviewEvidence).toBe('Author notes')
  expect(() => checkHistory(pack, [runtime])).not.toThrow()
})
it('quarantines invalid releases without shadowing the installed bank', () => {
  const m = release(legacy).manifest
  for (const invalid of [
    { ...legacy, manifest: { ...m, compatibility: 'future' } },
    { ...legacy, manifest: { ...m, questionIds: ['missing'] } },
    { ...legacy, manifest: { ...m, provenance: ' ' } },
    { ...legacy, questions: [q, q] },
    { ...legacy, questions: [{ ...q, protected: 'reserved' }] },
    { ...legacy, questions: [{ ...q, quality: { ...q.quality!, reserved: true } }] },
    { ...legacy, questions: [{ ...q, quality: { ...q.quality!, state: 'quarantined' as const } }] },
    { ...legacy, questions: [{ ...q, id: builtin.id }] },
    { ...legacy, previous: { ...legacy, version: 'old', questions: [builtin] } },
  ]) {
    const catalog = packCatalog([invalid], bank, lessons)
    expect(catalog.quarantine.has(legacy.id)).toBe(true)
    expect(catalog.items).toEqual([])
  }
})
it('atomically updates, detects stale writes, rolls back, and blocks ID reuse after removal', async () => {
  await installPack(legacy, undefined, bank, lessons)
  const first = (await db.packs.get(legacy.id))!
  const next = { ...legacy, version: 'two' }
  await expect(
    installPack({ ...next, questions: [{ ...q, answer: ['109'] }] }, first, bank, lessons),
  ).rejects.toThrow(/ID/)
  expect(await db.packs.get(legacy.id)).toEqual(first)
  await installPack(next, first, bank, lessons)
  const second = (await db.packs.get(legacy.id))!
  await expect(installPack(next, first, bank, lessons)).rejects.toThrow(/changed/)
  await installPack(second.previous!, second, bank, lessons)
  expect((await db.packs.get(legacy.id))?.version).toBe('one')
  await db.runs.add(create(packCatalog([legacy], bank, lessons).items, 'practice', 'Old session'))
  await db.packs.delete(legacy.id)
  await expect(
    installPack({ ...next, questions: [{ ...q, stem: 'Edited' }] }, undefined, bank, lessons),
  ).rejects.toThrow(/ID/)
  expect(await db.packs.count()).toBe(0)
})
