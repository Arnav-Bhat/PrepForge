import 'fake-indexeddb/auto'
import { test, expect } from 'vitest'
import Dexie from 'dexie'
import { connect, db } from '../src/db'
import { registry, keyFor, databaseName } from '../src/profiles'
import { defaults } from '../src/domain'
import { previewBackup, backup, restore } from '../src/backup'
import { create } from '../src/engine/session'
import { workshop } from '../src/engine/lab'
test('default identity, damaged registry, version one migration, interrupted upgrade and reopening', async () => {
  expect(databaseName(registry(null).active)).toBe('prepforge-v2')
  expect(() => registry('{"active":"x"}')).toThrow()
  expect(keyFor('other')).not.toEqual(keyFor('default'))
  const name = databaseName('fixture'),
    legacy = new Dexie(name)
  legacy
    .version(1)
    .stores({
      profile: 'id',
      runs: 'id,state,updated',
      attempts: 'id,session,at,q.id,q.skill,q.fingerprint',
      cards: 'id,kind,due',
      tasks: 'id,date',
      notes: 'id',
      audio: 'id',
      packs: 'id',
      words: 'id,key,rank,tier',
      meta: 'id',
    })
  await legacy.table('profile').add({ ...defaults, name: 'Existing' })
  await legacy.table('notes').put({ id: 'original', text: 'Study', saved: true })
  legacy.close()
  const interrupted = new Dexie(name)
  interrupted
    .version(2)
    .stores({ notes: 'id,text' })
    .upgrade(async (t) => {
      await t.table('notes').clear()
      throw Error('interrupted')
    })
  await expect(interrupted.open()).rejects.toThrow()
  interrupted.close()
  for (let i = 0; i < 2; i++) {
    const upgraded = connect(name)
    expect((await upgraded.profile.get('me'))?.name).toBe('Existing')
    expect((await upgraded.notes.get('original'))?.text).toBe('Study')
    expect(await db.notes.count()).toBe(0)
    upgraded.close()
  }
})
test('active draft portable, malformed, truncated and duplicate records rejected atomically', async () => {
  const r = create([workshop[0]], 'practice', 'Draft')
  r.answers[r.ids[0]] = ['<img onerror=alert(1)>']
  await db.runs.add(r)
  const b = await backup()
  expect(previewBackup(b)).toContain('1 sessions')
  expect(() => previewBackup(JSON.stringify(b).slice(0, -2))).toThrow()
  for (const invalid of [
    { ...b, runs: [r, r] },
    { ...b, content: 'unrecognized' },
    { ...b, runs: [{ ...r, ids: ['absent'] }] },
  ]) {
    await expect(restore(invalid, true)).rejects.toThrow()
    expect((await db.runs.get(r.id))?.answers).toEqual(r.answers)
  }
  await restore(b, true)
  expect(await restore(b, false)).toBe(1)
})
