import { Link } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { ContentPack, spec } from '../domain'
import { library, load } from '../store'
import { Head } from '../ui'
import { download } from '../backup'
import { DictionaryInstall } from './Words'
import { eligible } from '../engine/skills'
import { installPack, packLimit, release, type Pack } from '../engine/packs'
export function Storage() {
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
import { useVoices } from './Voices'
export function Packs() {
  const voices = useVoices()
  const { bank, builtins, quarantine, lessons, forms } = library(),
    packs = useLiveQuery(() => db.packs.toArray(), [], []),
    [status, set] = useState(''),
    [offline, check] = useState(false)
  useEffect(() => {
    if ('caches' in window) caches.match('/bank/manifest.json').then((v) => check(!!v))
  }, [])
  async function add(file: File | Pack) {
    try {
      if (file instanceof File && file.size > packLimit) throw Error('Split packs above 20 MB.')
      const result = ContentPack.safeParse(file instanceof File ? JSON.parse(await file.text()) : file)
      if (!result.success) throw Error('Check the JSON schema and manifest.')
      const pack = result.data,
        current = packs.find((p) => p.id === pack.id)
      if (current?.version === pack.version) throw Error('This version is already installed.')
      if (
        current &&
        !confirm(
          'Replace ' +
            pack.id +
            ' ' +
            current.version +
            ' with ' +
            pack.version +
            ' (' +
            pack.questions.length +
            ' questions, ' +
            pack.license +
            ')? Only the current release will remain as a rollback copy.',
        )
      )
        return
      set('Checking pack and history…')
      await installPack(pack, current, builtins, lessons)
      try {
        await load()
        set('Installed ' + pack.questions.length + ' practice-only items.')
      } catch {
        set('Pack saved. Reload to refresh the library.')
      }
    } catch (e) {
      set(
        'Import rejected. ' +
          (e instanceof SyntaxError
            ? 'Invalid JSON.'
            : e instanceof Error
              ? e.message
              : 'Check local storage.'),
      )
    }
  }
  return (
    <>
      <Head title="Content packs" sub="Immutable local content and optional offline installations." />
      <section className="panel stack">
        <h2>PrepForge 1.1.0 · content {spec.version}</h2>
        <details>
          <summary>Advanced · content coverage and review</summary>
          <Link to="/studio">Content Quality Studio</Link>
          <p>
            {bank.length.toLocaleString()} screens · {bank.reduce((t, q) => t + q.slots, 0).toLocaleString()}{' '}
            response slots · {lessons.length} lessons · {forms.length} forms
          </p>
          <p>
            {bank.filter((q) => q.protected).length} protected · {bank.filter((q) => !eligible(q)).length}{' '}
            skill-only · {bank.filter((q) => q.status === 'machine').length} machine-validated · 0
            independently human-reviewed
          </p>
        </details>
        <h3>Offline status</h3>
        <Storage />
        <p>
          Shell and exam cache ·{' '}
          {location.hostname === 'tauri.localhost'
            ? 'Bundled desktop files'
            : offline
              ? 'Installed'
              : 'Preparing or unavailable in development'}
          <br />
          Local English voices · {voices.length} detected · <Link to="/settings#devices">Test playback</Link>
          <br />
          Recording ·{' '}
          {window.MediaRecorder && navigator.mediaDevices ? 'Supported, permission required' : 'Unavailable'}
        </p>
        {location.hostname !== 'tauri.localhost' && (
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
        )}
        <h3>Personal practice packs</h3>
        <p>
          Use original or licensed JSON up to 20 MB. Imports remain practice-only. Review source claims and
          answers in the studio.
        </p>
        <label>
          Import practice pack
          <input
            type="file"
            accept=".json"
            onChange={(e) => {
              if (e.target.files?.[0]) void add(e.target.files[0])
              e.target.value = ''
            }}
          />
        </label>
        <p role="status">{status}</p>
        {packs.map((x) => (
          <div key={x.id} className="row">
            {quarantine.has(x.id) ? (
              <strong>Quarantined · {String(x.id)} · incompatible or invalid data</strong>
            ) : (
              <>
                {x.id} · {x.version} · {x.license} · {release(x).manifest.provenance}
                <button onClick={() => download(x.id.replace(/[^a-zA-Z0-9_-]/g, '-') + '.json', release(x))}>
                  Export pack
                </button>
                {x.previous && (
                  <button onClick={() => void add(x.previous!)}>Roll back to {x.previous.version}</button>
                )}
              </>
            )}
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
