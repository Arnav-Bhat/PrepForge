import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { db } from '../db'
import { type Run, type Q, current, spec, strict } from '../domain'
import { type Action } from '../engine/session'
import { warn } from '../store'
function voices() {
  return window.speechSynthesis?.getVoices().filter((v) => v.localService && /^en/i.test(v.lang)) || []
}
export async function speak(turns: string[], speed = 1, signal?: AbortSignal) {
  const available = voices()
  if (!available.length)
    throw Error('No local English voice. Install an English voice or use transcript practice.')
  for (const [i, text] of turns.entries())
    await new Promise<void>((resolve, reject) => {
      if (signal?.aborted) return reject(Error('Playback cancelled.'))
      const u = new SpeechSynthesisUtterance(text)
      u.voice = available[i % available.length]
      u.rate = speed
      const interrupt = () => {
        finish(Error('Speech interrupted. Check voice settings.'))
        speechSynthesis.cancel()
      }
      const timeout = window.setTimeout(interrupt, 15000 + (1200 * text.split(/\s+/).length) / speed)
      const finish = (error?: unknown) => {
        clearTimeout(timeout)
        signal?.removeEventListener('abort', interrupt)
        if (error) reject(error)
        else resolve()
      }
      signal?.addEventListener('abort', interrupt)
      u.onend = () => finish()
      u.onerror = () => finish(Error('Speech interrupted. Check voice settings.'))
      try {
        speechSynthesis.speak(u)
      } catch (error) {
        finish(error)
      }
    })
}
async function mic() {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
    throw Error('Recording unavailable. Use HTTPS or localhost in a compatible browser.')
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch {
    throw Error('Microphone unavailable. Check permission and the connected device, then retry.')
  }
}
function makeRecorder(stream: MediaStream) {
  const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'].find((t) =>
    MediaRecorder.isTypeSupported?.(t),
  )
  if (!mimeType) throw Error('No supported audio recording format. Try another browser.')
  return new MediaRecorder(stream, { mimeType })
}
const release = (stream?: MediaStream) => stream?.getTracks().forEach((t) => t.stop())
export function Preflight({ speaking, ready }: { speaking: boolean; ready: (v: boolean) => void }) {
  const [testing, busy] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => {
    busy(false)
    ready(false)
    return () => request.current?.abort()
  }, [speaking, ready])
  const [message, set] = useState(
    'Test an installed English voice' + (speaking ? ' and microphone' : '') + ' before starting.',
  )
  return (
    <section className="well stack">
      <h3>Audio preflight</h3>
      <p role="status">{message}</p>
      <button
        disabled={testing}
        onClick={async () => {
          const controller = new AbortController()
          request.current = controller
          ready(false)
          busy(true)
          try {
            await speak(['Your study session is ready.'], 1, controller.signal)
            if (speaking) {
              const stream = await mic()
              try {
                makeRecorder(stream)
              } finally {
                release(stream)
              }
            }
            if (controller.signal.aborted) return
            set(
              'Playback completed' +
                (speaking ? ' and microphone opened.' : '.') +
                ' Confirm you heard the voice.',
            )
            ready(confirm('Did you hear the test sentence clearly?'))
          } catch (error) {
            if (controller.signal.aborted) return
            ready(false)
            set(
              'Media unavailable. ' +
                (error instanceof Error ? error.message : 'Check local voices and microphone permission.'),
            )
          } finally {
            if (!controller.signal.aborted) busy(false)
          }
        }}
      >
        Test voice{speaking ? ' and microphone' : ''}
      </button>
      <Link to="/practice">Transcript practice</Link>
    </section>
  )
}
export function Recording({
  id,
  remove,
  locked = false,
}: {
  id: string
  remove?: () => Promise<void>
  locked?: boolean
}) {
  const row = useLiveQuery(() => db.audio.get(id).catch(() => undefined), [id])
  const [url, set] = useState('')
  const [failed, error] = useState(false)
  useEffect(() => {
    if (!row || row.id !== id) return
    const href = URL.createObjectURL(row.blob)
    error(false)
    set(href)
    return () => URL.revokeObjectURL(href)
  }, [row, id])
  if (!row || row.id !== id || !url) return <small>Recording unavailable on this device.</small>
  return (
    <div className="row">
      {failed ? (
        <small>Playback failed. Try exporting the audio from Settings.</small>
      ) : (
        <audio key={url} controls aria-label="Your response" src={url} onError={() => error(true)} />
      )}
      {!locked && (
        <button
          onClick={async () => {
            if (!confirm('Delete this recording from this device?')) return
            try {
              if (remove) await remove()
              else await db.audio.delete(id)
            } catch {
              warn(Error('Deletion failed. Check device storage and retry.'))
            }
          }}
        >
          Delete recording
        </button>
      )}
    </div>
  )
}
export function Media({
  run: r,
  act,
  onBusy,
  now,
}: {
  run: Run
  act: (a: Action, v?: string[], blob?: Blob) => Promise<void>
  onBusy: (busy: boolean) => void
  now: number
}) {
  const q = current(r),
    record = q.interaction.kind === 'record',
    exam = strict(r),
    clip = q.audio!,
    state = r.audio[clip.id],
    saved = r.answers[q.id]?.[0],
    checked = r.checked.includes(q.id)
  const stream = useRef<MediaStream | undefined>(undefined),
    rec = useRef<MediaRecorder | undefined>(undefined),
    lifecycle = useRef(new AbortController()),
    timer = useRef<number | undefined>(undefined),
    busy = useRef(false),
    [phase, setPhase] = useState<'idle' | 'opening' | 'playing' | 'recording' | 'saving'>('idle'),
    [problem, setProblem] = useState(''),
    [end, setEnd] = useState(0),
    [speed, setSpeed] = useState(1)
  const left = Math.ceil(((end || r.audioEnd) - now) / 1000)
  function close() {
    clearTimeout(timer.current)
    const recorder = rec.current
    rec.current = undefined
    if (recorder?.state === 'recording') recorder.stop()
    release(stream.current)
    stream.current = undefined
  }
  function idle() {
    busy.current = false
    setPhase('idle')
    setEnd(0)
  }
  function fail(error: unknown) {
    close()
    if (lifecycle.current.signal.aborted) return
    idle()
    const message =
      (error instanceof Error ? error.message : 'Recording interrupted.') + ' No academic penalty.'
    setProblem(message)
    if (exam) warn(Error(message))
    void act('failure', [q.id]).catch(warn)
  }
  async function advance() {
    if (r.pos === r.ids.length - 1) await act('submit')
    else await act('goto', [String(r.pos + 1)])
  }
  function stop() {
    const recorder = rec.current
    if (recorder?.state !== 'recording') return
    clearTimeout(timer.current)
    setPhase('saving')
    recorder.stop()
  }
  async function startRecording(signal: AbortSignal) {
    const input = stream.current ?? (await mic())
    if (signal.aborted) return release(input)
    stream.current = input
    const recorder = makeRecorder(input)
    rec.current = recorder
    const chunks: Blob[] = []
    let size = 0,
      stopped = false
    const interrupted = () => {
      if (rec.current === recorder) fail(Error('Recording interrupted. Check the microphone and retry.'))
    }
    for (const track of input.getAudioTracks()) {
      if (track.readyState !== 'live') return interrupted()
      track.onended = interrupted
    }
    recorder.ondataavailable = (e) => {
      if (rec.current !== recorder) return
      size += e.data.size
      if (size > 15e6) return fail(Error('Recording exceeds 15 MB. Try a shorter take.'))
      if (e.data.size) chunks.push(e.data)
    }
    recorder.onerror = interrupted
    recorder.onstop = async () => {
      if (signal.aborted || rec.current !== recorder) return
      if (!stopped || !size) return interrupted()
      const blob = new Blob(chunks, { type: recorder.mimeType || chunks[0].type })
      close()
      try {
        await act('recording', [q.id], blob)
        if (signal.aborted) return
        if (exam) await advance()
        else idle()
      } catch {
        fail(Error('Recording could not be saved. Check available storage and retry.'))
      }
    }
    const cutoff = Math.min(
      Date.now() +
        1000 * (exam && q.type === 'repeat' ? spec.estimates.repeatSeconds[r.pos % 7] : openTime(q)),
      r.deadline ? r.deadline - 1000 : Infinity,
    )
    if (cutoff <= Date.now()) return fail(Error('Too little time remains to save audio.'))
    recorder.start(500)
    setPhase('recording')
    setEnd(cutoff)
    finish.current = () => {
      stopped = true
      stop()
    }
    timer.current = window.setTimeout(finish.current, cutoff - Date.now())
  }
  const finish = useRef<() => void>(() => {})
  async function begin(play: boolean) {
    if (busy.current) return
    busy.current = true
    const signal = lifecycle.current.signal
    setProblem('')
    setPhase('opening')
    try {
      if (play) {
        if (exam && record) {
          const input = await mic()
          if (signal.aborted) return release(input)
          stream.current = input
        }
        await act('audio', [q.id])
        if (signal.aborted) return
        setPhase('playing')
        await speak(clip.turns, clip.rate * speed, signal)
        if (signal.aborted) return
        await act('played', [q.id])
        if (signal.aborted) return
        if (!exam || !record) return idle()
      }
      await startRecording(signal)
    } catch (error) {
      if (!signal.aborted) fail(error)
    }
  }
  useEffect(() => {
    const ctrl = new AbortController()
    lifecycle.current = ctrl
    if (exam && (state === 'playing' || (record && state === 'done' && !saved)))
      fail(Error('Media was interrupted.'))
    else if (exam && !state) void begin(true)
    else if (exam && record && saved) void advance().catch(warn)
    return () => {
      ctrl.abort()
      close()
      busy.current = false
    }
  }, [])
  useEffect(() => {
    if (left > 0) return
    if (phase === 'recording' && end) finish.current()
    else if (exam && !record && r.audioEnd && state === 'done' && !busy.current) void advance().catch(warn)
  }, [left, state, phase, end])
  useEffect(() => {
    onBusy(!exam && phase !== 'idle')
    return () => onBusy(false)
  }, [phase, exam, onBusy])
  const capturing = phase === 'recording'
  return (
    <div className="well stack">
      <p role="status">
        {capturing
          ? 'Recording…'
          : phase === 'playing'
            ? 'Playing clip…'
            : phase === 'opening'
              ? 'Opening media…'
              : phase === 'saving'
                ? 'Saving recording…'
                : state === 'done'
                  ? 'Playback complete'
                  : 'Audio prompt'}{' '}
        {(capturing || (exam && !record && state === 'done')) && Math.max(0, left) + 's'}
      </p>
      {problem && <p role="alert">{problem}</p>}
      {!exam && (
        <>
          <div className="row">
            <button disabled={phase !== 'idle'} onClick={() => begin(true)}>
              {state ? 'Replay' : 'Play audio'}
            </button>
            <label>
              Speed
              <select value={speed} onChange={(e) => setSpeed(+e.target.value)}>
                {[0.75, 1, 1.25].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </div>
          {r.mode !== 'quiz' && (
            <details
              onToggle={(e) => {
                if (e.currentTarget.open && !checked) void act('transcript', [q.id]).catch(warn)
              }}
            >
              <summary>Transcript · assisted</summary>
              {clip.turns.map((t, i) => (
                <p key={i}>
                  {clip.voices[i]} · {t}
                </p>
              ))}
            </details>
          )}
          {record && (
            <>
              {!checked && (
                <button
                  disabled={phase !== 'idle' && !capturing}
                  onClick={() => (capturing ? finish.current() : begin(false))}
                >
                  {capturing ? 'Stop recording' : 'Record response'}
                </button>
              )}
              {saved && phase === 'idle' && (
                <Recording id={saved} locked={checked} remove={() => act('deleteRecording', [q.id])} />
              )}
              <small>
                Recording stops after {openTime(q)} seconds. Wait for playback controls before leaving. If
                your microphone is unavailable, practise aloud and use the review rubric.
              </small>
            </>
          )}
        </>
      )}
    </div>
  )
}
export function openTime(q: Q) {
  return q.type === 'interview' ? spec.estimates.interviewSeconds : q.target
}
