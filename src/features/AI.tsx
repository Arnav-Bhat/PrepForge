import { useState, useRef } from 'react'
import { type LLMProvider, type Service, provider } from '../providers/ai'
import { type Result } from '../domain'
import { warn } from '../store'
import { providerKey as storage } from '../profiles'
function prefs() {
  return JSON.parse(sessionStorage.getItem(storage) || localStorage.getItem(storage) || '{}') as {
    service?: Service
    key?: string
    model?: string
  }
}
export function AISettings() {
  const [service, select] = useState<Service>(prefs().service ?? 'Disabled'),
    [key, set] = useState(prefs().key || ''),
    [model, choose] = useState(prefs().model || ''),
    [persist, remember] = useState(false),
    [msg, status] = useState(''),
    pending = useRef<LLMProvider | null>(null)
  if (location.hostname === 'tauri.localhost')
    return <p>Desktop feedback uses local rubrics. External AI requests are disabled in the desktop build.</p>
  function clear() {
    localStorage.removeItem(storage)
    sessionStorage.removeItem(storage)
    pending.current?.cancel()
  }
  return (
    <section className="panel stack">
      <h2>Optional AI feedback</h2>
      <p>
        Disabled by default. Direct browser requests can fail under provider policies. A browser key can be
        read by scripts in this origin. Use a private device and a restricted personal key. Each request can
        incur charges.
      </p>
      <div className="grid3">
        <label>
          Provider
          <select
            value={service}
            onChange={(e) => {
              clear()
              set('')
              select(e.target.value as Service)
            }}
          >
            {['Disabled', 'OpenAI', 'Anthropic', 'Gemini', 'Ollama'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {service !== 'Disabled' && (
          <>
            <label>
              Model
              <input value={model} onChange={(e) => choose(e.target.value)} />
            </label>
            {service === 'Ollama' ? (
              <p>
                Only use an installed, offline model at 127.0.0.1:11434. Check that your server has cloud
                features disabled.
              </p>
            ) : (
              <label>
                API key
                <input autoComplete="off" type="password" value={key} onChange={(e) => set(e.target.value)} />
              </label>
            )}
          </>
        )}
      </div>
      {service !== 'Disabled' && (
        <>
          <label className="row">
            <input type="checkbox" checked={persist} onChange={() => remember(!persist)} /> Remember on this
            device until cleared
          </label>
          <div className="row">
            <button
              onClick={() => {
                clear()
                ;(persist ? localStorage : sessionStorage).setItem(
                  storage,
                  JSON.stringify({ service, key, model }),
                )
                status('Settings saved. No request sent.')
              }}
            >
              Enable AI
            </button>
            <button
              onClick={async () => {
                if (!confirm('Send a short connection test to ' + service + '? Charges may apply.')) return
                pending.current = provider(service, model, key)
                try {
                  status('Testing…')
                  await pending.current.validateConnection()
                  status('Provider returned a validated reply.')
                } catch (e) {
                  status('Unavailable')
                  warn(e)
                }
              }}
            >
              Test connection
            </button>
            <button onClick={() => pending.current?.cancel()}>Cancel request</button>
          </div>
        </>
      )}
      <button
        onClick={() => {
          clear()
          set('')
          select('Disabled')
          status('Credentials removed.')
        }}
      >
        Clear API key and disable
      </button>
      <p role="status">{msg}</p>
    </section>
  )
}
export function AIReview({ a }: { a: Result }) {
  const p = prefs(),
    [reply, show] = useState(''),
    [busy, set] = useState(false),
    api = useRef<LLMProvider | null>(null)
  if (
    location.hostname === 'tauri.localhost' ||
    !p.service ||
    p.service === 'Disabled' ||
    a.q.protected ||
    a.q.quality?.reserved ||
    a.q.quality?.neighbor ||
    a.total
  )
    return null
  const spoken = a.q.interaction.kind === 'record',
    text = spoken ? a.transcript : a.value.join(' ')
  return (
    <div className="stack">
      <button
        disabled={busy || !text}
        onClick={async () => {
          if (
            !confirm(
              'Send this task, rubric and response text to ' +
                p.service +
                '? Your provider may retain data or charge fees.',
            )
          )
            return
          const model = provider(p.service!, p.model || '', p.key || '')
          api.current = model
          set(true)
          try {
            const data = JSON.stringify({
              prompt: a.q.audio?.turns.join(' ') || a.q.stem,
              response: text,
              rubric: a.q.rubric,
            })
            const feedback = a.total
              ? await model.explainQuestion(data)
              : spoken
                ? await model.gradeSpeaking(data)
                : await model.gradeWriting(data)
            show(
              'explanation' in feedback
                ? feedback.explanation
                : [
                    'Provisional AI feedback',
                    ...feedback.rubricCriteria,
                    ...feedback.evidenceFromResponse,
                    ...feedback.strengths,
                    ...feedback.weaknesses,
                    ...feedback.threeConcreteImprovements,
                    ...feedback.rewrittenExampleSentences,
                    ...feedback.limitations,
                  ].join('\n'),
            )
          } catch (e) {
            show('AI unavailable. Continue with offline feedback and the rubric.')
            warn(e)
          } finally {
            set(false)
          }
        }}
      >
        Request AI feedback
      </button>
      {busy && <button onClick={() => api.current?.cancel()}>Cancel</button>}
      <p className="prose" role="status">
        {reply}
      </p>
    </div>
  )
}
