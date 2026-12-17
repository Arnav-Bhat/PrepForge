import { useLocation } from 'react-router-dom'
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { defaults, day, type Profile } from '../domain'
import { save, useProfile, library, load, ui } from '../store'
import { Head, Pick } from '../ui'
import Profiles from './Profiles'
import { providerKey, alone } from '../profiles'
import { Preflight } from './Media'
import { backup, restore, download, previewBackup } from '../backup'
import { Packs, Storage } from './Packs'
import { AISettings } from './AI'
import { disclaimer } from '../App'
function Preferences() {
  const p = useProfile(),
    [replace, set] = useState(false),
    [msg, say] = useState(''),
    recordings = useLiveQuery(() => db.audio.toCollection().primaryKeys(), [], [])
  function edit(diff: Partial<Profile>) {
    void save({ ...p, ...diff, ready: true })
  }
  async function apply(f: File) {
    try {
      if (f.size > 400_000_000) throw Error('Backup exceeds local import budget')
      const data = JSON.parse(await f.text())
      const summary = previewBackup(data)
      if (
        !confirm(
          summary +
            '\n' +
            (replace
              ? 'Replace this learner’s progress? A recovery copy downloads first.'
              : 'Merge into this learner? Existing records win when IDs match.'),
        )
      )
        return
      await alone()
      if (replace) {
        download('prepforge-recovery.json', await backup())
      }
      const n = await restore(data, replace, library.getState().builtins, library.getState().lessons)
      try {
        await load()
      } catch {
        say('Restored. Reload to refresh the course library.')
        return
      }
      say('Restored. Kept ' + n + ' existing records with matching IDs.')
    } catch {
      say('Invalid or incompatible backup. No changes were saved.')
    }
  }
  return (
    <>
      <Head
        title="Settings"
        sub={'PrepForge 1.1.0 · ' + p.exam + ' · Settings and backups apply to the current learner.'}
      />
      <Profiles />
      <details className="panel">
        <summary>Getting started and device checks</summary>
        <p>
          Start a Tutor diagnostic, then open the recommended lesson. Practice offers help. Strict mocks lock
          each section and hide feedback until the end. Reserve protected forms for readiness checks.
        </p>
        <p>
          Open Content packs to check offline readiness and install the full dictionary. Keep the site address
          unchanged and make a backup before clearing browser storage.
        </p>
        <Preflight speaking ready={() => {}} />
      </details>
      <section className="panel stack">
        <h2>Study profile</h2>
        <div className="grid3">
          <label>
            Preferred name
            <input defaultValue={p.name} maxLength={40} onChange={(e) => edit({ name: e.target.value })} />
          </label>
          <Pick
            name="Theme"
            options={['light', 'dark']}
            value={p.theme}
            set={(x) => edit({ theme: x === 'dark' ? 'dark' : 'light' })}
          />
          <Pick
            name="Daily new words"
            value={String(p.quota)}
            options={['5', '10', '15', '20', '30']}
            set={(x) => edit({ quota: +x })}
          />
          {['GRE', 'TOEFL'].map((x) => (
            <label key={x}>
              {x} date
              <input
                type="date"
                min={day()}
                value={p.dates[x] || ''}
                onChange={(e) => edit({ dates: { ...p.dates, [x]: e.target.value } })}
              />
            </label>
          ))}
          {['GRE', 'TOEFL'].map((x) => (
            <label key={x}>
              {x} score goal
              <input
                placeholder={x === 'GRE' ? 'e.g. 320 or Q 165 V 155' : 'e.g. 5 or legacy 100 (enter 100)'}
                value={p.targets[x] || ''}
                onChange={(e) => edit({ targets: { ...p.targets, [x]: e.target.value } })}
              />
            </label>
          ))}
          {(['minutes', 'max'] as const).map((x) => (
            <label key={x}>
              {x === 'minutes' ? 'Daily minutes' : 'Maximum session minutes'}
              <input
                type="number"
                min={5}
                max={300}
                defaultValue={p[x]}
                onBlur={(e) => edit({ [x]: Math.max(5, Math.min(300, +e.target.value)) })}
              />
            </label>
          ))}
          {['Quant', 'Verbal', 'Reading', 'Listening', 'Speaking', 'Writing'].map((x) => (
            <Pick
              key={x}
              name={x + ' confidence'}
              value={p.confidence[x] || ''}
              any="Unsure"
              options={['Low', 'Moderate', 'High']}
              set={(v) => edit({ confidence: { ...p.confidence, [x]: v } })}
            />
          ))}
        </div>
        <div className="row">
          Rest days
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((x, i) => (
            <button
              key={x}
              className={p.rest.includes(i) ? 'selected' : ''}
              onClick={() =>
                edit({ rest: p.rest.includes(i) ? p.rest.filter((r) => r !== i) : [...p.rest, i] })
              }
            >
              {x}
            </button>
          ))}
        </div>
        <label className="row">
          <input type="checkbox" checked={p.mixed} onChange={() => edit({ mixed: !p.mixed })} /> Alternate GRE
          and TOEFL
        </label>
        <label className="row">
          <input
            type="checkbox"
            checked={p.intensity === 0.5}
            onChange={() => edit({ intensity: p.intensity === 1 ? 0.5 : 1 })}
          />{' '}
          Half workload
        </label>
        <button
          onClick={() => {
            edit({})
            ui.getState().alert('Profile saved on this device.')
          }}
        >
          Save profile
        </button>
      </section>
      <section className="panel stack">
        <h2>Data and recovery</h2>
        <Storage />
        <p>
          Backups include learning history and personal practice packs. Export recordings separately. Store
          downloaded files privately.
        </p>
        <button
          className="primary"
          onClick={async () => download('prepforge-' + day() + '.json', await backup())}
        >
          Export progress
        </button>
        <label className="row">
          <input type="checkbox" checked={replace} onChange={() => set(!replace)} /> Replace progress instead
          of merging and keeping existing IDs
        </label>
        <label>
          Restore JSON
          <input
            type="file"
            accept=".json"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void apply(f)
            }}
          />
        </label>
        <p role="status">{msg}</p>
        {recordings.map((id) => (
          <div className="row" key={id}>
            <button
              onClick={async () => {
                const row = await db.audio.get(id)
                if (row)
                  download(
                    id.replaceAll('/', '-') + (row.blob.type.includes('mp4') ? '.mp4' : '.webm'),
                    row.blob,
                  )
              }}
            >
              Download {id.slice(-12)}
            </button>
            <button
              onClick={() => {
                if (confirm('Delete this recording?')) void db.audio.delete(id)
              }}
            >
              Delete audio
            </button>
          </div>
        ))}
        <div className="row">
          {['Progress', 'Recordings', 'All learner data'].map((x) => (
            <button
              key={x}
              className="bad"
              onClick={async () => {
                if (!confirm('Clear ' + x + ' permanently?')) return
                if (x === 'All learner data') {
                  await alone()
                  await db.transaction('rw', db.tables, async () => {
                    for (const t of db.tables) if (!['words', 'meta'].includes(t.name)) await t.clear()
                  })
                  localStorage.removeItem(providerKey)
                  sessionStorage.removeItem(providerKey)
                  location.reload()
                } else if (x === 'Recordings') await db.audio.clear()
                else {
                  await db.transaction(
                    'rw',
                    [db.profile, db.runs, db.attempts, db.notes, db.cards, db.tasks],
                    async () => {
                      for (const t of [db.runs, db.attempts, db.notes, db.cards, db.tasks]) await t.clear()
                      await save(defaults)
                    },
                  )
                  location.reload()
                }
              }}
            >
              Clear {x}
            </button>
          ))}
        </div>
      </section>
      <AISettings />
      <p>{disclaimer}</p>
    </>
  )
}
export default function Manage() {
  return useLocation().pathname === '/settings' ? <Preferences /> : <Packs />
}
