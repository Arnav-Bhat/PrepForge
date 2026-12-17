import Dexie, { type Table } from 'dexie'
import { z } from 'zod'
import { Decision, Settings, Session, Attempt, SRS, Task, Note, ContentPack, type Word } from './domain'
export const records = {
  decisions: Decision,
  profile: Settings,
  runs: Session,
  attempts: Attempt,
  cards: SRS,
  tasks: Task,
  notes: Note,
  packs: ContentPack,
}
type Store = { [K in keyof typeof records]: Table<z.infer<(typeof records)[K]>, string> }
export function connect(name = 'prepforge-v2') {
  const db = new Dexie(name) as Dexie &
    Store & {
      audio: Table<{ id: string; blob: Blob }, string>
      words: Table<Word, string>
      meta: Table<{ id: string; value: string }, string>
    }
  db.version(1).stores({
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
  db.version(2).stores({
    cards: 'id,kind,due,[kind+due]',
    attempts: 'id,session,at,q.id,q.skill,q.fingerprint,q.group',
  })
  db.version(3).stores({
    decisions: 'id,qid,at',
    attempts: 'id,session,at,q.id,q.skill,q.fingerprint,q.group,[q.skill+at]',
  })
  return db
}
import { identity, databaseName } from './profiles'
export const db = connect(databaseName(identity))
export const dictionaryDb = identity === 'default' ? db : connect()
