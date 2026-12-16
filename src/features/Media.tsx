import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { db } from '../db'
import { type Run, type Q, current, spec, strict } from '../domain'
import { type Action } from '../engine/session'
import { warn } from '../store'
function voices() {
  return window.speechSynthesis?.getVoices().filter((v) => v.localService && /^en/i.test(v.lang)) || []
}
export async function speak(turns: string[], speed = 1) {
  const available = voices()
  if (!available.length)
    throw Error('No local English voice. Install an English voice or use transcript practice.')
  for (const [i, text] of turns.entries())
    await new Promise<void>((resolve, reject) => {
      const u = new SpeechSynthesisUtterance(text)
      u.voice = available[i % available.length]
      u.rate = speed
      u.onend = () => resolve()
      u.onerror = () => reject(Error('Speech interrupted. Check voice settings.'))
      speechSynthesis.speak(u)
    })
}
async function mic() {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
    throw Error('Recording unavailable. Use HTTPS or localhost in a compatible browser.')
  return navigator.mediaDevices.getUserMedia({ audio: true })
}
const release = (stream?: MediaStream) => stream?.getTracks().forEach((t) => t.stop())
export function Preflight({ speaking, ready }: { speaking: boolean; ready: (v: boolean) => void }) {
  const [message, set] = useState(
    'Test an installed English voice' + (speaking ? ' and microphone' : '') + ' before starting.',
  )
  return (
    <section className="well stack">
      <h3>Audio preflight</h3>
      <p role="status">{message}</p>
      <button
        onClick={async () => {
          try {
            await speak(['Your study session is ready.'])
            if (speaking) {
              const stream = await mic()
              release(stream)
            }
            set(
              'Playback completed' +
                (speaking ? ' and microphone opened.' : '.') +
                ' Confirm you heard the voice.',
            )
            ready(confirm('Did you hear the test sentence clearly?'))
          } catch {
            ready(false)
            set(
              'Media unavailable. Check local English voices and microphone permission. You can use transcript practice in Practice.',
            )
          }
        }}
      >
        Test voice{speaking ? ' and microphone' : ''}
      </button>
      <Link to="/practice">Transcript practice</Link>
    </section>
  )
}
export function Recording({ id }: { id: string }) {
  const [url, set] = useState('')
  useEffect(() => {
    let active = true,
      href = ''
    db.audio.get(id).then((row) => {
      if (row && active) {
        href = URL.createObjectURL(row.blob)
        set(href)
      }
    })
    return () => {
      active = false
      if (href) URL.revokeObjectURL(href)
    }
  }, [id])
  return url ? <audio controls src={url} /> : <small>Recording unavailable on this device.</small>
}
export function Media({
  run: r,
  act,
  now,
}: {
  run: Run
  act: (a: Action, v?: string[]) => Promise<void>
  now: number
}) {
  const q = current(r),
    record = q.interaction.kind === 'record',
    exam = strict(r),
    clip = q.audio!,
    state = r.audio[clip.id],
    saved = r.answers[q.id]?.[0]
  const stream = useRef<MediaStream | undefined>(undefined),
    rec = useRef<MediaRecorder | undefined>(undefined),
    alive = useRef(true),
    busy = useRef(false),
    [capturing, capture] = useState(false),
    [speed, set] = useState(1),
    [playing, play] = useState(false)
  const left = Math.ceil((r.audioEnd - now) / 1000)
  function fail() {
    release(stream.current)
    if (alive.current) {
      warn(
        Error(
          'Media was interrupted or permission denied. No academic penalty. Use practice with a transcript if needed.',
        ),
      )
      if (exam) void act('failure')
    }
  }
  async function begin() {
    try {
      stream.current ??= await mic()
      if (!alive.current) {
        release(stream.current)
        return
      }
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) =>
        MediaRecorder.isTypeSupported(t),
      )
      const recorder = new MediaRecorder(stream.current, mimeType ? { mimeType } : undefined)
      rec.current = recorder
      const chunks: Blob[] = []
      let size = 0,
        broken = false
      recorder.ondataavailable = (e) => {
        size += e.data.size
        if (size > 15e6) {
          broken = true
          if (recorder.state === 'recording') recorder.stop()
        } else chunks.push(e.data)
      }
      recorder.onerror = () => {
        broken = true
        fail()
      }
      recorder.onstop = async () => {
        release(stream.current)
        stream.current = undefined
        if (!alive.current) return
        capture(false)
        if (!size || broken) return fail()
        const id = r.id + '/' + q.id
        try {
          await db.audio.put({ id, blob: new Blob(chunks, { type: recorder.mimeType }) })
          await act('answer', [id])
          if (exam) await advance()
        } catch {
          fail()
        }
      }
      recorder.start(500)
      capture(true)
    } catch {
      fail()
    }
  }
  async function advance() {
    if (r.pos === r.ids.length - 1) await act('submit')
    else await act('goto', [String(r.pos + 1)])
  }
  async function listen() {
    if (busy.current) return
    busy.current = true
    play(true)
    try {
      if (exam && record) stream.current = await mic()
      if (!alive.current) {
        release(stream.current)
        return
      }
      await act('audio')
      await speak(clip.turns, speed)
      if (!alive.current) return
      await act('played')
      if (exam && record) await begin()
    } catch {
      fail()
    } finally {
      busy.current = false
      play(false)
    }
  }
  useEffect(() => {
    if (exam && (state === 'playing' || (record && state === 'done' && !saved))) fail()
    else if (exam && !state) void listen()
    return () => {
      alive.current = false
      window.speechSynthesis?.cancel()
      if (rec.current?.state === 'recording') rec.current.stop()
      release(stream.current)
    }
  }, [])
  useEffect(() => {
    if (!exam || !r.audioEnd || left > 0 || state !== 'done' || busy.current) return
    if (record) {
      if (rec.current?.state === 'recording') rec.current.stop()
    } else void advance()
  }, [left, state])
  return (
    <div className="well stack">
      <p role="status">
        {capturing
          ? 'Recording…'
          : playing
            ? 'Playing clip…'
            : state === 'done'
              ? 'Playback complete'
              : 'Audio prompt'}{' '}
        {exam && state === 'done' && Math.max(0, left) + 's'}
      </p>
      {!exam && (
        <>
          <div className="row">
            <button disabled={playing || capturing} onClick={listen}>
              {state ? 'Replay' : 'Play audio'}
            </button>
            <label>
              Speed
              <select value={speed} onChange={(e) => set(+e.target.value)}>
                {[0.75, 1, 1.25].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </div>
          <details
            onToggle={(e) => {
              if (e.currentTarget.open) void act('hint')
            }}
          >
            <summary>Transcript · assisted</summary>
            {clip.turns.map((t, i) => (
              <p key={i}>
                {clip.voices[i]} · {t}
              </p>
            ))}
          </details>
          {record && (
            <>
              <button disabled={playing} onClick={() => (capturing ? rec.current?.stop() : begin())}>
                {capturing ? 'Stop recording' : 'Record response'}
              </button>
              {saved && <Recording id={saved} />}
              <small>If your microphone is unavailable, practise aloud and use the review rubric.</small>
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
