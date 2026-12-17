import { dictionaryDb as db } from '../db'
import { Entry, shuffle, type Word, unique } from '../domain'
import { json } from '../store'
export type Dictionary = {
  version: string
  license: string
  entries: number
  lemmas: number
  bytes: number
  senses: number
  curriculum: number
  gre: number
  toefl: number
  overlap: number
  shards: { file: string; sha: string; first: string; last: string }[]
}
export const dictionary = () => json<Dictionary>('/dictionary/manifest.json')
export const core = () => json<Word[]>('/dictionary/core.json')
export const normalize = (s: string) => s.trim().normalize('NFKC').toLowerCase()
export async function install(progress: (x: number) => void, signal: AbortSignal) {
  const m = await dictionary()
  if (await db.meta.get('installed')) throw Error('Dictionary already installed.')
  for (const [i, part] of m.shards.entries()) {
    signal.throwIfAborted()
    if (await db.meta.get(part.sha)) {
      progress(i + 1)
      continue
    }
    const bytes = await (await fetch('/dictionary/' + part.file, { signal })).arrayBuffer()
    const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (x) =>
      x.toString(16).padStart(2, '0'),
    ).join('')
    if (part.sha !== digest) throw Error('Damaged dictionary shard. Retry installation.')
    const entries = Entry.array().parse(JSON.parse(new TextDecoder().decode(bytes)))
    await db.transaction('rw', db.words, db.meta, async () => {
      await db.words.bulkPut(entries)
      await db.meta.put({ id: part.sha, value: 'verified' })
    })
    progress(i + 1)
  }
  if ((await db.words.count()) !== m.entries) throw Error('Index count mismatch.')
  await db.meta.put({ id: 'installed', value: m.version })
}
export function lexical(word: Word, pool: Word[], kind: string, seed: number, senseIndex = 0) {
  const sense = word.senses[senseIndex],
    spell = kind === 'Spelling',
    syn = kind === 'Synonym',
    anti = kind === 'Antonym',
    recall = kind === 'Recall'
  const correct = syn
    ? sense.synonyms[0]
    : anti
      ? sense.antonyms[0]
      : spell || recall
        ? word.lemma
        : sense.definition
  if (!correct) return
  const avoid = word.senses.flatMap((s) => [s.id, s.synset, s.definition, ...s.synonyms, ...s.antonyms])
  const others = unique(
    shuffle(
      pool.filter(
        (w) =>
          w.key !== word.key &&
          w.pos === word.pos &&
          !avoid.includes(w.lemma) &&
          !w.senses.some(
            (s) =>
              (!!s.synset && avoid.includes(s.synset)) ||
              avoid.includes(s.definition) ||
              s.synonyms.includes(word.lemma),
          ),
      ),
      seed,
    ).map((w) => (syn || anti ? w.lemma : w.senses[0].definition)),
  )
    .filter((x) => x !== correct)
    .slice(0, 3)
  if (!recall && !spell && others.length !== 3) return
  return {
    sense: sense.id,
    key: word.id + '|' + sense.id + '|' + kind,
    seed,
    correct,
    prompt:
      recall || spell
        ? sense.definition + (spell ? ' · ' + correct[0] + '… (' + correct.length + ' letters)' : '')
        : syn || anti
          ? kind + ' of ' + word.lemma + ' meaning “' + sense.definition + '”'
          : word.lemma + ' · ' + word.pos,
    options: recall || spell ? [] : shuffle([correct, ...others], seed + 17),
  }
}
export function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false
  if (a.length > b.length) return near(b, a)
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  return a.slice(i + Number(a.length === b.length)) === b.slice(i + 1)
}
