import { afterEach, vi, expect, test } from 'vitest'
import { provider } from '../src/providers/ai'
const sample = {
  assessmentStatus: 'AI-assessed',
  estimatedScore: null,
  rubricCriteria: ['Tone'],
  strengths: ['Direct'],
  weaknesses: ['Abrupt'],
  threeConcreteImprovements: ['Greet', 'Explain', 'Thank'],
  rewrittenExampleSentences: ['Could you help?'],
  evidenceFromResponse: ['I need'],
  limitations: ['Text only'],
}
const data = JSON.stringify({ response: 'I need an extension.' })
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
test('disabled by default and no network on invalid model', async () => {
  const send = vi.fn()
  vi.stubGlobal('fetch', send)
  await expect(provider('Disabled', '', '').validateConnection()).rejects.toThrow(/disabled/)
  await expect(provider('Gemini', 'bad?key', 'fixture').validateConnection()).rejects.toThrow(/identifier/)
  await expect(provider('Ollama', 'model:cloud', '').validateConnection()).rejects.toThrow(/local/)
  expect(send).not.toHaveBeenCalled()
})
for (const service of ['OpenAI', 'Anthropic', 'Ollama', 'Gemini'] as const)
  test(service + ' requests stay on fixed origins and require exact evidence', async () => {
    const send = vi.fn(async (url: string, options: RequestInit) => {
      expect(url).not.toContain('fixture')
      expect(options.body).not.toContain('fixture')
      expect(options.redirect).toBe('error')
      if (service === 'Ollama') {
        expect(url).toMatch(/^http:\/\/127.0.0.1:11434\//)
        expect(JSON.stringify(options.headers)).not.toContain('fixture')
      }
      const text = JSON.stringify(sample)
      return Response.json(
        {
          OpenAI: { output: [{ content: [{ text }] }] },
          Anthropic: { content: [{ text }] },
          Gemini: { candidates: [{ content: { parts: [{ text }] } }] },
          Ollama: { message: { content: text } },
        }[service],
      )
    })
    vi.stubGlobal('fetch', send)
    const p = provider(service, 'model', 'fixture')
    expect(await p.gradeWriting(data)).toEqual(sample)
    await expect(p.gradeSpeaking(JSON.stringify({ response: 'unrelated' }))).rejects.toThrow(/Invalid/)
  })
test('bad structure, rate limit and authentication problems do not disclose response body', async () => {
  for (const [status, re] of [
    [200, /Invalid/],
    [401, /Authorization/],
    [429, /Rate/],
    [503, /503/],
  ] as const) {
    vi.stubGlobal('fetch', async () => new Response('sensitive', { status }))
    await expect(provider('OpenAI', 'model', 'fixture').gradeWriting(data)).rejects.toThrow(re)
  }
})
test('timeouts cancel stalled requests', async () => {
  vi.useFakeTimers()
  vi.stubGlobal(
    'fetch',
    (_: string, init: RequestInit) =>
      new Promise((_, reject) => init.signal?.addEventListener('abort', () => reject(Error()))),
  )
  const result = expect(provider('Gemini', 'model', 'fixture').validateConnection()).rejects.toThrow(
    /timed out/,
  )
  await vi.advanceTimersByTimeAsync(30001)
  await result
})
