import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { beforeEach, expect, it } from 'vitest'
import { db } from '../src/db'
import { type Q, type Run } from '../src/domain'
import { transcript } from '../src/engine/grading'
import { create, update } from '../src/engine/session'

const bank: Q[] = JSON.parse(readFileSync('public/bank/toefl.json', 'utf8'))
const item = (type: string) => bank.find((q) => q.type === type && !q.protected && !q.quality?.reserved)!
const listen = item('response'),
  interview = item('interview'),
  repeat = item('repeat')
beforeEach(async () => {
  await db.delete()
  await db.open()
})
async function session(items: Q[], mode: Run['mode'] = 'section', title = 'Listening I') {
  const r = create(items, mode, title, 120)
  await db.runs.add(r)
  return r
}
it('requires playback before strict advancement and closes answer input at the clip deadline', async () => {
  let r = await session([listen, item('conversation')])
  await expect(update(r.id, 0, 'goto', ['1'])).rejects.toThrow()
  await expect(update(r.id, 0, 'played')).rejects.toThrow()
  r = await update(r.id, 0, 'audio')
  await expect(update(r.id, 1, 'submit')).rejects.toThrow()
  r = await update(r.id, 1, 'played')
  await expect(update(r.id, 2, 'played')).rejects.toThrow()
  await expect(update(r.id, 2, 'audio')).rejects.toThrow()
  await expect(update(r.id, 2, 'answer', listen.answer, [], r.audioEnd)).rejects.toThrow()
  expect((await update(r.id, 2, 'goto', ['1'], [], r.audioEnd)).pos).toBe(1)
})
it('does not score technical failures even at deadline', async () => {
  const r = await session([listen])
  await update(r.id, 0, 'audio')
  expect((await update(r.id, 1, 'failure', [], [], r.deadline)).state).toBe('failure')
  expect(await db.attempts.count()).toBe(0)
  expect(await db.cards.count()).toBe(0)
})
it('skips failed practice audio while retaining completed work', async () => {
  const q = item('build_sentence')
  let r = await session([listen, q], 'practice')
  r = await update(r.id, 0, 'audio')
  r = await update(r.id, 1, 'failure')
  expect(r.state).toBe('active')
  r = await update(r.id, 2, 'goto', ['1'])
  r = await update(r.id, 3, 'answer', q.answer)
  await update(r.id, 4, 'submit')
  expect((await db.attempts.toArray()).map((a) => a.q.id)).toEqual([q.id])
  expect(await db.cards.count()).toBe(0)
})
it('allows practice playback recovery and counts transcript access as assistance', async () => {
  const r = await session([listen], 'practice')
  await update(r.id, 0, 'failure')
  await update(r.id, 1, 'audio')
  await update(r.id, 2, 'played')
  await update(r.id, 3, 'transcript')
  await update(r.id, 4, 'answer', listen.answer)
  await update(r.id, 5, 'submit')
  expect(await db.attempts.toArray()).toMatchObject([{ assisted: true, points: listen.slots }])
})
it.each([
  [interview, 'Interview', 45],
  [repeat, 'Repeat', 8],
] as const)('saves one timed take per strict prompt ($1)', async (q, title, seconds) => {
  const r = await session([q], 'section', title)
  const blob = new Blob(['voice'], { type: 'audio/webm' })
  await expect(update(r.id, 0, 'recording', [q.id], [], r.started, blob)).rejects.toThrow()
  await update(r.id, 0, 'audio')
  const played = await update(r.id, 1, 'played')
  expect(played.audioEnd - played.updated).toBe(seconds * 1000)
  await expect(update(r.id, 2, 'answer', ['made-up-id'])).rejects.toThrow()
  await expect(update(r.id, 2, 'recording', [q.id], [], played.audioEnd, new Blob())).rejects.toThrow()
  await update(r.id, 2, 'recording', [q.id], [], played.audioEnd, blob)
  await expect(update(r.id, 3, 'recording', [q.id], [], played.audioEnd, blob)).rejects.toThrow()
  await update(r.id, 3, 'submit')
  const a = (await db.attempts.toArray())[0]
  expect(a.total).toBe(0)
  expect(a.diagnosis.cause).toBe('unassessed')
  expect(await (await db.audio.get(a.value[0]))?.blob.text()).toBe('voice')
})
it('preserves a saved take when a replacement fails, then deletes its audio and answer together', async () => {
  const r = await session([repeat], 'practice')
  const blob = new Blob(['first'], { type: 'audio/webm' })
  const saved = await update(r.id, 0, 'recording', [repeat.id], [], r.started, blob)
  await expect(update(r.id, 1, 'recording', [repeat.id], [], r.started, new Blob())).rejects.toThrow()
  expect(await (await db.audio.get(saved.answers[repeat.id][0]))?.blob.text()).toBe('first')
  expect((await update(r.id, 1, 'deleteRecording', [repeat.id])).answers[repeat.id]).toBeUndefined()
  expect(await db.audio.count()).toBe(0)
})
it('separates word order, substitutions, insertions and omissions in manual transcripts', () => {
  expect(transcript('Take the red train today', 'Take the train red today')?.changes).toEqual([
    expect.stringMatching(/^Sequence/),
  ])
  expect(transcript('red green blue yellow', 'green blue yellow red')?.changes).toEqual([
    expect.stringMatching(/^Sequence/),
  ])
  expect(transcript('We’ll meet here.', "we'll meet here")).toEqual({ accuracy: 100, changes: [] })
  expect(transcript('we meet here', 'we sit here')?.changes).toEqual(['Substitution meet → sit'])
  expect(transcript('we meet here', 'we meet right here')?.changes).toEqual(['Insertion right'])
  expect(transcript('we meet here', 'we meet')?.changes).toEqual(['Omission here'])
  expect(transcript('meet here', '...')).toBeUndefined()
})
