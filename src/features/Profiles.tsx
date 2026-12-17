import { useState } from 'react'
import Dexie from 'dexie'
import { db } from '../db'
import { strict } from '../domain'
import { identity, readLearners, writeLearners, keyFor, databaseName, alone, gate } from '../profiles'
import { warn } from '../store'

export default function Profiles() {
  const [list, set] = useState(readLearners)
  const current = list.learners.find((x) => x.id === identity)!
  const [name, change] = useState(''),
    [title, rename] = useState(current.name),
    [pending, busy] = useState(false)
  async function manage(action: 'new' | 'switch' | 'remove' | 'rename', id = identity) {
    busy(true)
    try {
      await alone()
      await navigator.locks.request(gate, async () => {
        await alone()
        const data = readLearners()
        const next = data.learners.find((x) => x.id === id)
        if (!next) throw Error('Unknown learner')
        const text = (action === 'rename' ? title : name).trim()
        if (
          ['new', 'rename'].includes(action) &&
          (!text || data.learners.some((l) => l.name.toLowerCase() === text.toLowerCase()))
        )
          throw Error('Choose a distinct learner name.')
        await db.transaction('rw', db.tables, async () => {
          if (await db.runs.where('state').anyOf(['active', 'instructions']).filter(strict).first())
            throw Error('Finish the current exam before switching.')
        })
        if (action === 'remove') {
          if (
            id === identity ||
            id === 'default' ||
            !confirm(
              'Permanently delete ' +
                next.name +
                ' and all their data, including recordings? Export their progress first.',
            )
          )
            return
          await Dexie.delete(databaseName(id))
          localStorage.removeItem(keyFor(id))
          sessionStorage.removeItem(keyFor(id))
          data.learners = data.learners.filter((x) => x.id !== id)
        } else if (action === 'rename') next.name = text
        else {
          if (action === 'new') {
            id = crypto.randomUUID()
            data.learners.push({ id, name: text })
          }
          data.active = id
        }
        writeLearners(data)
        if (data.active !== identity) {
          sessionStorage.removeItem(keyFor(identity))
          // A same-document hash change leaves the prior learner's database open in WebView2.
          location.reload()
          return
        }
        set(data)
      })
    } catch (e) {
      warn(e)
    } finally {
      busy(false)
    }
  }
  return (
    <details className="panel">
      <summary>Local learners · {current.name}</summary>
      <fieldset disabled={pending} className="stack">
        <p>
          Separate progress on this device. Anyone with access to this browser can switch learners. Use
          separate operating system accounts for privacy. The dictionary and bundled courses are shared.
        </p>
        <div className="row">
          <label>
            Learner name
            <input value={title} maxLength={40} onChange={(e) => rename(e.target.value)} />
          </label>
          <button disabled={!title.trim() || title === current.name} onClick={() => manage('rename')}>
            Rename learner
          </button>
        </div>
        {list.learners
          .filter((x) => x.id !== identity)
          .map((l) => (
            <div className="row" key={l.id}>
              <button onClick={() => manage('switch', l.id)}>Switch to {l.name}</button>
              {l.id !== 'default' && (
                <button className="bad" onClick={() => manage('remove', l.id)}>
                  Delete {l.name}
                </button>
              )}
            </div>
          ))}
        <div className="row">
          <label>
            New learner
            <input value={name} maxLength={40} onChange={(e) => change(e.target.value)} />
          </label>
          <button disabled={!name.trim()} onClick={() => manage('new')}>
            Create and switch
          </button>
        </div>
        <small>
          Close other PrepForge tabs before switching. To delete a learner, switch away first. The original
          default profile stays in place.
        </small>
      </fieldset>
    </details>
  )
}
