import { useEffect, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'

const key = 'prepforge-voice-'
function list() {
  const installed = window.speechSynthesis?.getVoices() || []
  return installed.filter((v) => v.localService && /^en(?:[-_]|$)/i.test(v.lang.trim()))
}
const identity = (v: SpeechSynthesisVoice) => v.voiceURI || v.name || v.lang
export function useVoices() {
  const [options, set] = useState(list)
  useEffect(() => {
    const refresh = () => set(list())
    const synth = window.speechSynthesis
    synth?.addEventListener?.('voiceschanged', refresh)
    refresh()
    const timers = [250, 900, 2500].map((t) => window.setTimeout(refresh, t))
    return () => {
      timers.forEach((t) => clearTimeout(t))
      synth?.removeEventListener?.('voiceschanged', refresh)
    }
  }, [])
  return options
}
export function VoicePicker({ reset, disabled }: { reset: () => void; disabled: boolean }) {
  const voices = useVoices()
  const [choices, choose] = useState(() => [0, 1].map((i) => localStorage.getItem(key + i) || ''))
  const [inputs, devices] = useState<MediaDeviceInfo[]>([])
  useEffect(() => {
    const refresh = () =>
      navigator.mediaDevices
        ?.enumerateDevices?.()
        .then((all) => devices(all.filter((d) => d.kind === 'audioinput' && d.deviceId)))
        .catch(() => devices([]))
    void refresh()
    navigator.mediaDevices?.addEventListener?.('devicechange', refresh)
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', refresh)
  }, [disabled])
  return (
    <div className="row">
      {['Main voice', 'Second speaker'].map((title, i) => (
        <label key={i}>
          {title}
          <select
            disabled={disabled}
            value={choices[i]}
            onChange={(e) => {
              const value = e.target.value
              localStorage.setItem(key + i, value)
              choose(choices.map((v, j) => (j === i ? value : v)))
              reset()
            }}
          >
            <option value="">Automatic · {voices.length} local</option>
            {voices.map((v, j) => (
              <option key={j} value={identity(v)}>
                {v.name || v.lang}
              </option>
            ))}
          </select>
        </label>
      ))}
      {inputs.length > 0 && (
        <label>
          Microphone
          <select
            disabled={disabled}
            defaultValue={localStorage.getItem(key + 'input') || ''}
            onChange={(e) => {
              localStorage.setItem(key + 'input', e.target.value)
              reset()
            }}
          >
            <option value="">System default</option>
            {inputs.map((d, i) => (
              <option key={i} value={d.deviceId}>
                {d.label || 'Input ' + (i + 1)}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  )
}
export const device = () => localStorage.getItem(key + 'input')
async function waitForVoices(signal?: AbortSignal) {
  const start = Date.now()
  let voices = list()
  for (let tries = 0; !voices.length && tries < 30 && Date.now() - start < 3000; tries++) {
    if (signal?.aborted || !window.speechSynthesis) break
    await new Promise((resolve) => window.setTimeout(resolve, 100))
    voices = list()
  }
  if (!voices.length)
    throw Error(
      'No local English voice. In Windows Settings → Time & language → Speech, add an English voice. Restart the app, test again or use transcript practice.',
    )
  const first = voices.find((v) => identity(v) === localStorage.getItem(key + 0)) || voices[0]
  const second =
    voices.find((v) => identity(v) === localStorage.getItem(key + 1) && v !== first) ||
    voices.find((v) => v !== first) ||
    first
  return [first, second]
}
let playing: AbortController | undefined
export async function speak(turns: string[], speed = 1, external?: AbortSignal, roles: string[] = []) {
  playing?.abort()
  const job = new AbortController()
  playing = job
  const abort = () => job.abort()
  external?.addEventListener('abort', abort)
  if (external?.aborted) abort()
  try {
    const voices = await waitForVoices(job.signal)
    const speakers = Array.from(new Set(roles))
    for (const [i, text] of turns.entries()) {
      if (job.signal.aborted) throw Error('Playback cancelled.')
      await new Promise<void>((resolve, reject) => {
        const u = new SpeechSynthesisUtterance(text)
        u.voice = voices[(roles[i] ? speakers.indexOf(roles[i]) : i) % 2]
        u.lang = u.voice.lang
        u.rate = speed
        const stop = () => {
          finish('Playback stopped. Check the selected speaker and audio output.')
          window.speechSynthesis.cancel()
        }
        const timer = window.setTimeout(stop, 15000 + (1200 * text.split(/\s+/).length) / speed)
        function finish(error?: string) {
          clearTimeout(timer)
          job.signal.removeEventListener('abort', stop)
          u.onend = null
          u.onerror = null
          if (error) reject(Error(error))
          else resolve()
        }
        job.signal.addEventListener('abort', stop)
        u.onend = () => finish()
        u.onerror = (e) =>
          finish('Speech interrupted (' + (e.error || 'voice unavailable') + '). Check voice settings.')
        try {
          window.speechSynthesis.speak(u)
        } catch {
          finish('Playback failed. Test your selected voice in Settings.')
        }
      })
    }
  } finally {
    external?.removeEventListener('abort', abort)
    if (playing === job) playing = undefined
  }
}
export function Pronounce({ text }: { text: string }) {
  const controller = useRef<AbortController | null>(null)
  const [status, set] = useState('')
  useEffect(() => () => controller.current?.abort(), [text])
  return (
    <>
      <button
        aria-label="Pronounce word"
        disabled={status === 'Playing…'}
        onClick={async () => {
          const c = new AbortController()
          controller.current = c
          set('Playing…')
          try {
            await speak([text], 1, c.signal)
            set('Playback complete')
          } catch (e) {
            if (!c.signal.aborted) set((e as Error).message)
          }
        }}
      >
        <Volume2 /> Listen
      </button>
      {status && <small role="status">{status}</small>}
    </>
  )
}
