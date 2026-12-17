import { useState, useEffect, useRef } from 'react'
import { contextFor } from '../engine/contexts'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Pronounce } from './Voices'
import { Bookmark } from 'lucide-react'
import { type Word, day } from '../domain'
import { db, dictionaryDb } from '../db'
import { useCards, useProfile, warn, json } from '../store'
import { dictionary, core, install, lexical, normalize, near } from '../engine/lexical'
import { schedule } from '../engine/grading'
import { Head, Pick, Empty } from '../ui'
export function DictionaryInstall() {
  const m = useLiveQuery(dictionary),
    installed = useLiveQuery(() => dictionaryDb.meta.get('installed')),
    [count, set] = useState(0),
    [running, run] = useState(false),
    controller = useRef<AbortController | null>(null)
  if (!m) return <small>Dictionary manifest unavailable</small>
  return (
    <section className="panel stack">
      <h3>{m.version}</h3>
      <p>
        {m.entries.toLocaleString()} entries · {m.lemmas.toLocaleString()} lemmas ·{' '}
        {m.senses.toLocaleString()} senses · {m.license}
      </p>
      <small>
        Open English Wordnet team and Princeton University · TreeHouse Creations distribution · normalized and
        indexed by PrepForge. <a href="/dictionary/LICENSE.md">License & attribution</a>
        <a href="/dictionary/WNDB_License.txt">Princeton notice</a>
      </small>
      {installed ? (
        <div className="row">
          <b className="good">Offline index installed</b>
          <button
            onClick={() => {
              if (confirm('Remove the full index? Study records are preserved.'))
                void dictionaryDb.transaction('rw', dictionaryDb.words, dictionaryDb.meta, async () => {
                  await dictionaryDb.words.clear()
                  await dictionaryDb.meta.clear()
                })
            }}
          >
            Remove index
          </button>
        </div>
      ) : running ? (
        <>
          <progress max={m.shards.length} value={count} />
          <button onClick={() => controller.current?.abort()}>
            Cancel · {count}/{m.shards.length} chunks
          </button>
        </>
      ) : (
        <button
          onClick={() => {
            run(true)
            controller.current = new AbortController()
            install(set, controller.current.signal)
              .catch(warn)
              .finally(() => run(false))
          }}
        >
          Install offline dictionary · {Math.ceil(m.bytes / 1e6)} MB plus index
        </button>
      )}
    </section>
  )
}
export default function Words() {
  return useLocation().pathname === '/vocabulary' ? <Deck /> : <DictionaryView />
}
function DictionaryView() {
  const { lemmaId } = useParams(),
    [params] = useSearchParams(),
    [browse, browsing] = useState(false),
    [q, query] = useState(params.get('word') || ''),
    [pos, setPos] = useState(''),
    [tier, setTier] = useState(''),
    [page, setPage] = useState(0),
    [priority, filter] = useState(''),
    [listName, nameList] = useState(''),
    cards = useCards(),
    keys = new Set(cards.map((c) => c.ref.split('|')[0])),
    installed = useLiveQuery(() => dictionaryDb.meta.get('installed')),
    key = normalize(q)
  const suggestions = useLiveQuery(core, [], []),
    explore = !lemmaId && !key && !browse && !pos && !tier && !priority
  const list = useLiveQuery(
    async () => {
      if (explore) return []
      const matches = (x: Word) =>
        (!pos || x.pos === pos) &&
        (!tier || x.tier === +tier) &&
        (!priority || (priority === 'Saved' ? keys.has(x.id) : priority === 'GRE' ? x.gre : x.toefl))
      if (lemmaId) {
        const w = installed
          ? await dictionaryDb.words.get(lemmaId)
          : (await core()).find((x) => x.id === lemmaId)
        return w ? [w] : []
      }
      if (!installed)
        return (await core())
          .filter((x) => x.key.startsWith(key) && matches(x))
          .slice(page * 15, page * 15 + 16)
      const a = await dictionaryDb.words
        .where('key')
        .startsWith(key)
        .filter(matches)
        .offset(page * 15)
        .limit(16)
        .toArray()
      if (!a.length && key.length > 2 && !page)
        return dictionaryDb.words
          .where('key')
          .startsWith(key[0])
          .filter((w) => near(w.key, key) && matches(w))
          .limit(10)
          .toArray()
      return a
    },
    [lemmaId, key, pos, tier, priority, page, !!installed, cards.length, explore],
    [],
  )
  useEffect(() => setPage(0), [key, pos, tier, priority])
  return (
    <>
      <Head
        title="Dictionary"
        sub={
          installed
            ? 'Full offline index · Open English Wordnet 2025'
            : 'Starter selection · 150 study entries'
        }
      >
        <Link to="/vocabulary">Study deck</Link>
      </Head>
      {!lemmaId ? (
        <>
          <input
            type="search"
            aria-label="Search dictionary"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && list[0]) query(list[0].lemma)
            }}
            placeholder="Look up a word or prefix"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
          {explore && (
            <section className="panel stack">
              <h2>Explore a study word</h2>
              <div className="row">
                {suggestions.slice(0, 6).map((w) => (
                  <button key={w.id} onClick={() => query(w.lemma)}>
                    {w.lemma}
                  </button>
                ))}
                <button className="primary" onClick={() => browsing(true)}>
                  Browse dictionary
                </button>
              </div>
            </section>
          )}
          <details>
            <summary>Filter results by meaning and exam priority</summary>
            <div className="grid3">
              <Pick name="Part of speech" options={['n', 'v', 'a', 'r']} value={pos} set={setPos} any="All" />
              <Pick name="Tier" options={['1', '2', '3', '4']} value={tier} set={setTier} any="All tiers" />
              <Pick
                name="Priority"
                options={['GRE', 'TOEFL', 'Saved']}
                value={priority}
                set={filter}
                any="Any"
              />
            </div>
          </details>
        </>
      ) : (
        <Link to="/dictionary">All entries</Link>
      )}
      <details>
        <summary>Choose a list for saved senses</summary>
        <label>
          Save new senses to a personal list
          <input
            value={listName}
            maxLength={60}
            onChange={(e) => nameList(e.target.value)}
            placeholder="My words"
          />
        </label>
      </details>
      {!explore && !list.length && <p>No matches in this index. Try a shorter prefix or another filter.</p>}
      {list[0] && !list[0].key.startsWith(key) && <p>Possible spellings</p>}
      {list.slice(0, 15).map((w) => (
        <section key={w.id} className="panel stack">
          <div className="row">
            <Link to={'/dictionary/' + encodeURIComponent(w.id)}>
              <h2>{w.lemma}</h2>
            </Link>
            <small>
              {w.pos} · Tier {w.tier} {w.gre ? 'GRE' : ''} {w.toefl ? 'TOEFL' : ''}
            </small>
            <Pronounce text={w.lemma} />
          </div>
          {w.senses.slice(0, lemmaId ? undefined : 1).map((s, i) => {
            const ref = w.id + '|' + i,
              id = 'word:' + ref
            return (
              <div key={s.id} className="stack">
                <b>
                  {i + 1}. {s.definition}
                </b>
                {s.examples[0] && <p>“{s.examples[0]}” · OEWN</p>}
                {lemmaId &&
                  Object.entries({
                    Synonyms: s.synonyms,
                    Antonyms: s.antonyms,
                    Broader: s.broader,
                    Narrower: s.narrower,
                  }).map(
                    ([k, terms]) =>
                      terms.length > 0 && (
                        <div key={k} className="row">
                          {k}
                          {terms.map((t) => (
                            <Link key={t} to={'/dictionary?word=' + encodeURIComponent(t)}>
                              {t}
                            </Link>
                          ))}
                        </div>
                      ),
                  )}
                <button
                  disabled={cards.some((c) => c.id === id)}
                  onClick={() =>
                    db.cards.put({
                      ...schedule(id, 'word', ref),
                      due: day(),
                      last: '',
                      count: 0,
                      lapses: 0,
                      list: listName.trim() || 'My words',
                      tier: w.tier,
                      log: [],
                    })
                  }
                >
                  <Bookmark />
                  {cards.some((c) => c.id === id) ? 'Saved' : 'Save sense'}
                </button>
              </div>
            )
          })}
        </section>
      ))}
      {!explore && !lemmaId && (
        <div className="row">
          <button disabled={!page} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          {page + 1}
          <button disabled={list.length <= 15} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      )}
      {!installed && <DictionaryInstall />}
    </>
  )
}
function Deck() {
  const [named, showList] = useState('')
  const p = useProfile(),
    cards = useCards().filter((c) => c.kind === 'word'),
    saved = cards.filter((c) => !named || (c.list ?? 'Study deck') === named),
    due = saved.filter((c) => c.due <= day()),
    installed = useLiveQuery(() => dictionaryDb.meta.get('installed'))
  const [kind, choose] = useState('Recognition'),
    [quota, amount] = useState(String(p.quota)),
    [tier, level] = useState(''),
    [answer, set] = useState(''),
    [shown, reveal] = useState(false),
    [queue, start] = useState<string[]>([])
  const pool = useLiveQuery(
    async () => (installed ? dictionaryDb.words.where('rank').belowOrEqual(10000).toArray() : core()),
    [!!installed],
    [],
  )
  const ref = queue[0] || '',
    [id, i] = ref.split('|'),
    candidate = useLiveQuery(
      async () => pool.find((w) => w.id === id) ?? (installed ? dictionaryDb.words.get(id) : undefined),
      [id, pool, !!installed],
    )
  const word = candidate?.id === id && candidate.senses[+i] ? candidate : undefined
  const contexts = useLiveQuery(() => json<string[][]>('/bank/confusables.json'), [], [])
  const context = word ? contextFor(word, +i, contexts) : undefined
  const task =
      word &&
      (kind === 'Context' && context
        ? {
            correct: context[0],
            prompt: context[1],
            options: [context[0], context[2], context[3]].sort((a, b) => a.localeCompare(b)),
          }
        : kind === 'Context'
          ? undefined
          : lexical(word, pool, kind, word.rank + cards.length, +i)),
    current = cards.find((c) => c.ref === ref)
  const seen = new Set(cards.map((c) => c.ref.split('|')[0])),
    fresh = pool.filter(
      (w) => !seen.has(w.id) && (!tier || w.tier === +tier) && (p.exam === 'GRE' ? w.gre : w.toefl),
    )
  const next = () => {
    start(queue.slice(1))
    set('')
    reveal(false)
  }
  const contextual =
    kind === 'Context'
      ? due.filter((c) => {
          const [id, i] = c.ref.split('|')
          const w = pool.find((x) => x.id === id)
          return w && contextFor(w, +i, contexts)
        })
      : due
  const filtered = fresh.filter((w) =>
    kind === 'Context'
      ? !!contextFor(w, 0, contexts)
      : kind === 'Antonym'
        ? !!w.senses[0].antonyms.length
        : kind === 'Synonym'
          ? !!w.senses[0].synonyms.length
          : true,
  )
  const studied = cards.filter((c) => c.first === day() && c.count).length
  const reduced = Math.floor(due.length / 3)
  const newCount = named ? 0 : Math.min(filtered.length, Math.max(0, +quota - reduced - studied))
  return (
    <>
      <Head
        title="Vocabulary"
        sub={
          due.length +
          ' due · ' +
          fresh.length +
          ' unseen in ' +
          p.exam +
          ' pool · ' +
          cards.filter((c) => c.level > 0 && c.level < 4).length +
          ' learning · ' +
          cards.filter((c) => c.level === 4).length +
          ' mastered'
        }
      />
      <section className="panel stack">
        {!queue.length && (
          <div className="grid3">
            <Pick
              name="Skill drill"
              options={['Recognition', 'Recall', 'Synonym', 'Antonym', 'Spelling', 'Context']}
              set={(v) => {
                choose(v)
                set('')
                reveal(false)
              }}
              value={kind}
            />
            <Pick name="New words" options={['5', '10', '15', '20', '30']} value={quota} set={amount} />
          </div>
        )}
        {!queue.length && (
          <details>
            <summary>Choose a personal list or tier</summary>
            <div className="grid2">
              <Pick
                name="Personal list"
                options={[...new Set(cards.map((c) => c.list ?? 'Study deck'))]}
                value={named}
                set={showList}
                any="All lists"
              />
              <Pick name="Priority tier" options={['1', '2', '3']} any="All" value={tier} set={level} />
            </div>
          </details>
        )}
        {!queue.length && (
          <>
            <p>
              {contextual.length} due for this drill · {newCount} eligible new today · {studied} already
              studied across both exams
            </p>
            {!contextual.length && !newCount && (
              <div className="well stack">
                <b>No reviews ready in this selection.</b>
                <p>
                  {named
                    ? 'This list only reviews saved senses. Choose All lists for new words.'
                    : studied >= +quota
                      ? 'You reached today’s allowance. Return tomorrow or change the new-word limit.'
                      : studied + reduced >= +quota
                        ? 'Due reviews have reduced today’s new-word allowance. Complete them first.'
                        : kind === 'Context'
                          ? 'No remaining reviewed context matches this selection. Try recognition.'
                          : !filtered.length
                            ? 'No eligible words remain for this drill and tier. Reset filters or change the drill.'
                            : 'Come back when the next review is due.'}
                </p>
                <div className="row">
                  <button
                    onClick={() => {
                      level('')
                      showList('')
                      choose('Recognition')
                    }}
                  >
                    Reset to recognition
                  </button>
                  <Link to="/dictionary">Find another word</Link>
                </div>
              </div>
            )}
          </>
        )}
        {!queue.length && (
          <Link to={'/tutor/' + (p.exam === 'GRE' ? 'pairing' : 'word_formation')}>
            Apply vocabulary in context
          </Link>
        )}
        {!queue.length ? (
          <button
            className="primary"
            disabled={!contextual.length && !newCount}
            onClick={() =>
              start([...contextual.map((c) => c.ref), ...filtered.slice(0, newCount).map((w) => w.id + '|0')])
            }
          >
            Study {contextual.length} due + {newCount} new
          </button>
        ) : task && word ? (
          <>
            <small>
              {queue.length} remaining · {current ? 'Review' : 'New'} · Tier {word.tier}
            </small>
            <div className="row spread">
              <h2>{task.prompt}</h2>
              <button
                onClick={() => {
                  start([])
                  reveal(false)
                  set('')
                }}
              >
                End drill
              </button>
            </div>
            {task.options.length ? (
              task.options.map((x) => (
                <button
                  key={x}
                  className={x === answer ? 'choice selected' : 'choice'}
                  disabled={shown}
                  onClick={() => {
                    set(x)
                    reveal(true)
                  }}
                >
                  {x}
                </button>
              ))
            ) : (
              <>
                <input aria-label="Your recall" value={answer} onChange={(e) => set(e.target.value)} />
                <button onClick={() => reveal(true)}>Reveal</button>
              </>
            )}
            {shown && (
              <div className="well stack">
                <b>
                  {normalize(task.correct) === normalize(answer) ? 'Correct' : 'Review'} · {word.lemma} ·{' '}
                  {task.correct}
                </b>
                <div className="row">
                  <strong>
                    {word.lemma} · {word.pos}
                  </strong>
                  <Pronounce text={word.lemma} />
                </div>
                <p>{word.senses[+i].definition}</p>
                <p>{word.senses[+i].examples[0]}</p>
                {kind === 'Context' && context && <p>{context[4]}</p>}
                <div className="row">
                  {['Again', 'Hard', 'Good', 'Easy'].map((x, j) => (
                    <button
                      key={x}
                      onClick={async () => {
                        await db.cards.put({
                          ...schedule('word:' + ref, 'word', ref, current, j, kind),
                          tier: word.tier,
                        })
                        next()
                      }}
                    >
                      {x}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <Empty to="/dictionary" action="Check index">
              This sense or relation is unavailable for the selected drill. Try Recall.
            </Empty>
            <button onClick={next}>Skip word</button>
          </>
        )}
      </section>
      <details className="panel">
        <summary>Mastery and review history</summary>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Tier</th>
                <th>Learning</th>
                <th>Familiar</th>
                <th>Mastered</th>
                <th>Due</th>
              </tr>
            </thead>
            <tbody>
              {[1, 2, 3, 4].map((t) => {
                const rows = saved.filter((c) => c.tier === t)
                return (
                  <tr key={t}>
                    <td>{t}</td>
                    <td>{rows.filter((c) => c.level < 2).length}</td>
                    <td>{rows.filter((c) => c.level === 2 || c.level === 3).length}</td>
                    <td>{rows.filter((c) => c.level === 4).length}</td>
                    <td>{rows.filter((c) => c.due <= day()).length}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <table>
            <thead>
              <tr>
                <th>Skill</th>
                <th>Reviews</th>
                <th>Good or easy</th>
                <th>Last week</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(
                Object.groupBy(
                  saved.flatMap((c) => c.log || []),
                  (e) => e.dimension,
                ),
              ).map(([kind, events]) => (
                <tr key={kind}>
                  <td>{kind}</td>
                  <td>{events!.length}</td>
                  <td>{events!.filter((e) => e.score >= 2).length}</td>
                  <td>{events!.filter((e) => e.day >= day(-6)).length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {named && (
          <button
            onClick={() => {
              choose('Recall')
              set('')
              reveal(false)
              start(saved.map((c) => c.ref))
            }}
          >
            Review this list now
          </button>
        )}
      </details>
      <details className="panel">
        <summary>Confusable meanings · 10 distinctions</summary>
        {contexts.map(([key, line, , , note]) => (
          <div key={key} className="line">
            <strong>{key}</strong>
            <p>
              {line.replace('___', key)} {note}
            </p>
          </div>
        ))}
      </details>
      <small>
        Skill practice · OEWN 2025 · Relevance tiers use a heuristic ranking. Mastery needs repeated retrieval
        on different days.
      </small>
      {!installed && <DictionaryInstall />}
    </>
  )
}
