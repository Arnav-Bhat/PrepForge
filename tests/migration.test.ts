import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { expect, it } from 'vitest'
import legacy from './fixtures/legacy.json'
import { db, connect } from '../src/db'
import { Question, defaults, day } from '../src/domain'
import { backup, restore } from '../src/backup'
import { create } from '../src/engine/session'
import { schedule, diagnose } from '../src/engine/grading'
const q = Question.parse(legacy),
  r = { ...create([q], 'practice', 'V2 saved run'), state: 'completed' as const },
  a = {
    id: r.id + '/' + q.id,
    q,
    session: r.id,
    at: 100,
    points: 1,
    total: 1,
    value: q.answer,
    first: true,
    seconds: 35,
    assisted: false,
    flag: false,
    timeout: false,
    changed: 0,
    diagnosis: diagnose(q, q.answer, 35, [], []),
  }
const card = schedule('word:test', 'word', 'example', undefined, 2, 'meaning', day(-3))
it('upgrades a real version two schema including attempts, word progress, recordings and snapshots', async () => {
  const name = 'version-two-fixture',
    old = new Dexie(name)
  old
    .version(2)
    .stores({
      profile: 'id',
      runs: 'id,state,updated',
      attempts: 'id,session,at,q.id,q.skill,q.fingerprint,q.group',
      cards: 'id,kind,due,[kind+due]',
      tasks: 'id,date',
      notes: 'id',
      audio: 'id',
      packs: 'id',
      words: 'id,key,rank,tier',
      meta: 'id',
    })
  await old.table('profile').put({ ...defaults, name: 'Legacy' })
  await old.table('runs').put(r)
  await old.table('attempts').put(a)
  await old.table('cards').put(card)
  await old.table('audio').put({ id: 'sample', blob: new Blob(['voice']) })
  old.close()
  const current = connect(name)
  await current.open()
  expect((await current.profile.get('me'))?.name).toBe('Legacy')
  expect((await current.attempts.get(a.id))?.q).toEqual(q)
  expect((await current.runs.get(r.id))?.pool[0].version).toBe('2.0.0')
  expect(await current.cards.get(card.id)).toEqual(card)
  expect(await (await current.audio.get('sample'))?.blob.text()).toBe('voice')
  expect(await current.decisions.count()).toBe(0)
  await current.delete()
})
it('restores V2 and V3, preserves decisions and rejects corrupt references atomically', async () => {
  const payload = {
    version: 2,
    content: '2.0.0',
    profile: [defaults],
    runs: [r],
    attempts: [a],
    cards: [card],
    tasks: [],
    notes: [],
    packs: [],
  }
  await restore(payload, true)
  await db.decisions.put({
    id: 'check',
    version: q.version,
    qid: q.id,
    at: 1,
    action: 'hold',
    reason: 'Check alternatives',
  })
  const b = await backup()
  expect(b.version).toBe(3)
  await db.decisions.clear()
  await restore(b, true)
  await expect(restore({ ...b, attempts: [{ ...a, session: 'unknown' }] }, true)).rejects.toThrow()
  expect(await db.decisions.count()).toBe(1)
  expect((await db.attempts.get(a.id))?.points).toBe(1)
})
