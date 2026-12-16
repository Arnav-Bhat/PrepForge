import { Link, useLocation } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { ContentPack, defaults, day, type Profile } from '../domain'
import { save, useProfile, library, load, ui } from '../store'
import { Head, Pick } from '../ui'
import { backup, restore, download } from '../backup'
import { DictionaryInstall } from './Words'
import { AISettings } from './AI'
import { eligible } from '../engine/skills'
import { validateImports } from '../engine/quality'
import { disclaimer } from '../App'
function Storage() {
  const [size, set] = useState<StorageEstimate>({})
  useEffect(() => {
    navigator.storage?.estimate().then(set)
  }, [])
  return (
    <p>
      {size.quota
        ? ((size.usage || 0) / 1e6).toFixed(1) +
          ' MB used · ' +
          Math.round(size.quota / 1e6) +
          ' MB browser quota'
        : 'Storage estimate unavailable'}
    </p>
  )
}
function Packs() {
  const { bank, lessons, forms } = library(),
    packs = useLiveQuery(() => db.packs.toArray(), [], []),
    [status, set] = useState(''),
    [offline, check] = useState(false)
  useEffect(() => {
    if ('caches' in window) caches.match('/bank/manifest.json').then((v) => check(!!v))
  }, [])
  async function add(file: File) {
    try {
      set('Reading file…')
      if (file.size > 20000000) throw Error('Split packs above 20 MB.')
      const pack = ContentPack.parse(JSON.parse(await file.text()))
      validateImports(pack.questions, bank, lessons)
      if (packs.some((p) => p.id === pack.id)) throw Error('This pack is already installed.')
      set('Validated ' + pack.questions.length + ' item records. Saving…')
      await db.packs.add(pack)
      await load()
      set('Installed ' + pack.questions.length + ' practice-only items.')
    } catch {
      set('Import rejected. Check schema, IDs, protection and lesson references.')
    }
  }
  return (
    <>
      <Head title="Content packs" sub="Immutable local content and optional offline installations." />
      <section className="panel stack">
        <h2>PrepForge 3.0.0</h2>
        <Link to="/studio">Advanced · Content Quality Studio</Link>
        <p>
          {bank.length.toLocaleString()} screens · {bank.reduce((t, q) => t + q.slots, 0).toLocaleString()}{' '}
          response slots · {lessons.length} lessons · {forms.length} forms
        </p>
        <p>
          {bank.filter((q) => q.protected).length} protected · {bank.filter((q) => !eligible(q)).length}{' '}
          skill-only · {bank.filter((q) => q.status === 'machine').length} machine-validated · 0 independently
          human-reviewed
        </p>
        <Storage />
        <p>
          Shell and exam cache · {offline ? 'Installed' : 'Preparing or unavailable in development'}
          <br />
          Local English voices ·{' '}
          {window.speechSynthesis?.getVoices().filter((v) => v.localService && v.lang.startsWith('en'))
            .length || 0}
          <br />
          Recording ·{' '}
          {window.MediaRecorder && navigator.mediaDevices ? 'Supported, permission required' : 'Unavailable'}
        </p>
        <button
          onClick={async () => {
            const reg = await navigator.serviceWorker?.getRegistration()
            if (reg?.waiting && confirm('Apply cached update and reload now?')) {
              reg.waiting.postMessage('activate')
              navigator.serviceWorker.addEventListener('controllerchange', () => location.reload())
            } else set('No waiting update found.')
          }}
        >
          Check for waiting update
        </button>
        <label>
          Import practice pack
          <input
            type="file"
            accept=".json"
            onChange={(e) => {
              if (e.target.files?.[0]) void add(e.target.files[0])
            }}
          />
        </label>
        <p role="status">{status}</p>
        {packs.map((x) => (
          <div key={x.id} className="row">
            {x.id} · {x.version} · {x.license}
            <button onClick={() => download(x.id + '.json', x)}>Export pack</button>
            <button
              onClick={async () => {
                if (confirm('Remove content? Session snapshots will remain.')) {
                  await db.packs.delete(x.id)
                  await load()
                }
              }}
            >
              Remove
            </button>
          </div>
        ))}
      </section>
      <DictionaryInstall />
    </>
  )
}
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
      if (replace) {
        if (!confirm('Replace local progress? A recovery copy will download first.')) return
        download('prepforge-recovery.json', await backup())
      }
      const n = await restore(
        data,
        replace,
        library.getState().bank.filter((q) => q.status !== 'skill'),
        library.getState().lessons,
      )
      await load()
      say('Restored. Kept ' + n + ' existing records with matching IDs.')
    } catch {
      say('Invalid or incompatible backup. No changes were saved.')
    }
  }
  return (
    <>
      <Head title="Settings" sub="Learning preferences stay in this browser." />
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
          {['Progress', 'Recordings', 'All local data'].map((x) => (
            <button
              key={x}
              className="bad"
              onClick={async () => {
                if (!confirm('Clear ' + x + ' permanently?')) return
                if (x === 'All local data') {
                  await db.delete()
                  localStorage.removeItem('prepforge-ai')
                  sessionStorage.removeItem('prepforge-ai')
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
