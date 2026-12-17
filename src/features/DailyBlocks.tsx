import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, dictionaryDb } from '../db'
import { core, normalize } from '../engine/lexical'
import { schedule } from '../engine/grading'
import { day, type Word, type Card, type Guide } from '../domain'
import { useProfile } from '../store'
export function DailyBlocks({
  focus,
  due,
  minutes,
  lesson,
  all,
  date,
}: {
  focus: string
  due: Card[]
  minutes: number
  lesson?: Guide
  all: Card[]
  date: string
}) {
  const p = useProfile(),
    key = 'day:' + day() + ':' + focus,
    pending = due.map((c) => c.ref),
    words = useLiveQuery(
      async () => {
        if (!minutes) return []
        const pool = (await dictionaryDb.meta.get('installed'))
          ? await dictionaryDb.words.where('rank').below(10001).toArray()
          : await core()
        const seen = new Set(all.map((c) => c.ref.split('|')[0]))
        const introduced = all.filter((x) => x.kind === 'word' && x.first === day() && x.count > 0).length
        const newWords = pool
          .filter(
            (w) =>
              !seen.has(w.id) && (focus === 'Mixed' ? w.gre || w.toefl : focus === 'GRE' ? w.gre : w.toefl),
          )
          .slice(0, Math.max(0, Math.min(minutes * 2 - pending.length, p.quota - introduced)))
        const refs = [...pending, ...newWords.map((w) => w.id + '|0')]
        const output: { word: Word; ref: string; i: number }[] = []
        for (const ref of refs) {
          const [id, i] = ref.split('|')
          const word = pool.find((w) => w.id === id) ?? (await dictionaryDb.words.get(id))
          if (word?.senses[+i]) output.push({ ref, word, i: +i })
        }
        return output
      },
      [minutes, focus, p.quota, all.length, date, pending.join(',')],
      [],
    )
  const [answer, set] = useState(''),
    [show, reveal] = useState(false),
    [reviews, count] = useState(0)
  const card = words.find((x) => !all.some((c) => c.ref === x.ref && c.last === day())),
    done = useLiveQuery(() => db.notes.get(key), [key])
  return (
    <>
      {!minutes ? null : card && reviews < minutes * 2 ? (
        <details className="well">
          <summary>Recall a word now · {reviews} reviewed</summary>
          <div className="stack">
            <h3>{card.word.senses[card.i].definition}</h3>
            <input aria-label="Recall word" value={answer} onChange={(e) => set(e.target.value)} />
            <button onClick={() => reveal(true)}>Reveal word</button>
            {show && (
              <>
                <b>
                  {normalize(answer) === card.word.key ? 'Correct' : 'Review'} · {card.word.lemma}
                </b>
                <div className="row">
                  {['Again', 'Hard', 'Good', 'Easy'].map((x, j) => (
                    <button
                      key={x}
                      onClick={async () => {
                        const id = 'word:' + card.ref
                        await db.cards.put({
                          ...schedule(
                            id,
                            'word',
                            card.ref,
                            all.find((c) => c.id === id),
                            j,
                            'Recall',
                          ),
                          tier: card.word.tier,
                        })
                        count(reviews + 1)
                        reveal(false)
                        set('')
                      }}
                    >
                      {x}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </details>
      ) : (
        <small>Retrieval block complete or no further words available.</small>
      )}
      {lesson && (
        <details className="well">
          <summary>
            Study {lesson.title} here {done?.text === lesson.id ? '✓' : ''}
          </summary>
          <div className="stack">
            <p>{lesson.concept}</p>
            <p>{lesson.method}</p>
            <h3>Worked example</h3>
            <p>{lesson.examples[0]}</p>
            <p>{lesson.pitfall}</p>
            <button onClick={() => db.notes.put({ id: key, saved: false, text: lesson.id })}>
              Mark lesson viewed
            </button>
          </div>
        </details>
      )}
    </>
  )
}
