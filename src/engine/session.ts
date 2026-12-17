import { explainCause } from './coaching'
import { ordinary, usable } from './skills'
import { db } from '../db'
import { day, current, spec, strict, uid, type Run, type Q, type Result, type Form } from '../domain'
import { canBack, diagnose, followUps, grade, hasAnswer, remaining, route, schedule } from './grading'
export function create(
  pool: Q[],
  mode: Run['mode'],
  title: string,
  seconds = 0,
  form?: Form,
  order: string[] = [],
  branch = 'standard',
): Run {
  if (!pool.length) throw Error('No matching items. Change the filters or allow repeats.')
  if (
    pool.some(
      (q) => !usable(q) || (!ordinary(q) && !(mode === 'mock' && form?.protected && q.protected === form.id)),
    )
  )
    throw Error('This item is reserved or on hold.')
  const block = order[0] || title
  const ids = form ? (form.blocks[block][branch] ?? form.blocks[block].base) : pool.map((q) => q.id)
  if (!ids?.length || new Set(ids).size !== ids.length) throw Error('Incomplete or duplicate item selection')
  const now = Date.now()
  return {
    id: uid(),
    exam: pool[0].exam,
    mode,
    title,
    pool,
    form,
    order,
    block,
    ids,
    pos: 0,
    started: now,
    updated: now,
    revision: 0,
    seconds: form ? spec.modules[block].seconds : seconds,
    deadline: 0,
    paused: 0,
    pauseTotal: 0,
    entered: now,
    time: {},
    answers: {},
    flags: [],
    hints: {},
    events: [],
    audio: {},
    audioEnd: 0,
    notes: {},
    completed: [],
    route: {},
    checked: [],
    hidden: false,
    state: form ? 'instructions' : 'active',
    ...(!form
      ? { deadline: seconds ? now + seconds * 1000 : 0, events: [{ at: now, q: ids[0], kind: 'presented' }] }
      : {}),
  }
}
export type Action =
  | 'start'
  | 'answer'
  | 'mark'
  | 'goto'
  | 'certainty'
  | 'hint'
  | 'lookup'
  | 'check'
  | 'hide'
  | 'pause'
  | 'resume'
  | 'submit'
  | 'abandon'
  | 'note'
  | 'audio'
  | 'played'
  | 'transcript'
  | 'recording'
  | 'deleteRecording'
  | 'failure'
  | 'tick'
  | 'skip'
export async function update(
  id: string,
  revision: number,
  action: Action,
  value: string[] = [],
  bank: Q[] = [],
  now = Date.now(),
  blob?: Blob,
) {
  return db.transaction('rw', db.runs, db.attempts, db.cards, db.notes, db.audio, async () => {
    const r = await db.runs.get(id)
    if (!r || r.revision !== revision) throw Error('Another tab changed this session. Reload to continue.')
    if (['completed', 'abandoned'].includes(r.state)) throw Error('This session is locked.')
    const q = current(r),
      key = q.id
    if (now < r.updated - 1000 && strict(r) && r.deadline) now = r.deadline
    now = Math.max(r.updated, now)
    const record = (kind: string, v?: string[]) => r.events.push({ at: now, kind, q: r.ids[r.pos], value: v })
    const expired = r.state === 'active' && remaining(r, now) === 0
    const media = q.audio && r.audio[q.audio.id]
    const speaking = q.interaction.kind === 'record'
    const incomplete = media === 'playing' || (speaking && media === 'done' && !hasAnswer(r.answers[key]))
    if (expired) action = action === 'failure' || incomplete || action === 'recording' ? 'failure' : 'submit'
    if (r.state === 'active') {
      r.time[key] = (r.time[key] || 0) + Math.max(0, Math.min(now, r.deadline || now) - r.entered)
    }
    const invalid = () => {
      throw Error('This action is locked in the current section.')
    }
    if (value.length && ['audio', 'played', 'transcript', 'failure'].includes(action) && value[0] !== key)
      invalid()
    if (
      q.audio &&
      strict(r) &&
      !expired &&
      ['goto', 'submit'].includes(action) &&
      (media !== 'done' || incomplete || (action === 'submit' && r.pos !== r.ids.length - 1))
    )
      invalid()
    const assessable =
      action === 'submit'
        ? r.pool.filter(
            (item) =>
              r.ids.includes(item.id) &&
              !(
                item.audio &&
                item.interaction.kind !== 'record' &&
                !hasAnswer(r.answers[item.id]) &&
                ['failed', 'playing'].includes(r.audio[item.audio.id])
              ),
          )
        : []
    if (action === 'abandon') r.state = 'abandoned'
    else if (action === 'start' && r.state === 'instructions') {
      r.state = 'active'
      r.deadline = now + r.seconds * 1000
      record('presented')
    } else if (action === 'resume' && r.state === 'paused' && !strict(r)) {
      const gap = now - r.paused
      r.pauseTotal += gap
      if (r.deadline) r.deadline += gap
      r.paused = 0
      r.state = 'active'
    } else if (r.state !== 'active') invalid()
    else if (action === 'certainty') {
      if (
        strict(r) ||
        r.checked.includes(key) ||
        r.hints[key] >= 5 ||
        !['', '1', '2', '3'].includes(value[0]) ||
        !grade(q, []).total
      )
        invalid()
      r.certainty ??= {}
      if (value[0]) r.certainty[key] = Number(value[0]) as 1 | 2 | 3
      else delete r.certainty[key]
    } else if (action === 'recording' || action === 'deleteRecording') {
      if (!speaking || value[0] !== key || r.checked.includes(key)) invalid()
      const id = r.id + '/' + key
      if (action === 'deleteRecording') {
        if (strict(r) || r.answers[key]?.[0] !== id) invalid()
        await db.audio.delete(id)
        delete r.answers[key]
        record('cleared')
      } else {
        if (strict(r) && (media !== 'done' || hasAnswer(r.answers[key]))) invalid()
        if (!blob?.size || blob.size > 15e6 || !blob.type.startsWith('audio/'))
          throw Error('Invalid recording.')
        await db.audio.put({ id, blob })
        record(hasAnswer(r.answers[key]) ? 'changed' : 'selected', [id])
        r.answers[key] = [id]
      }
    } else if (action === 'answer') {
      if (
        speaking ||
        r.checked.includes(key) ||
        (strict(r) && q.audio && (media !== 'done' || now >= r.audioEnd))
      )
        invalid()
      if (q.interaction.kind !== 'essay')
        record(hasAnswer(value) ? (hasAnswer(r.answers[key]) ? 'changed' : 'selected') : 'cleared', value)
      else if (!r.answers[key]) record('started draft')
      r.answers[key] = value
    } else if (action === 'note' && !strict(r)) r.notes[key] = value[0]
    else if (action === 'pause' && !strict(r)) {
      r.state = 'paused'
      r.paused = now
    } else if (action === 'mark' && canBack(r)) {
      const marked = r.flags.includes(key)
      record(marked ? 'unmarked' : 'marked')
      r.flags = marked ? r.flags.filter((x) => x !== key) : [...r.flags, key]
    } else if (action === 'lookup' && !strict(r) && !r.checked.includes(key)) {
      record('lookup')
    } else if ((action === 'hint' || action === 'check') && ['daily', 'practice'].includes(r.mode)) {
      if (r.checked.includes(key) || (action === 'hint' && (r.hints[key] || 0) >= 5)) invalid()
      record(action)
      if (action === 'hint') r.hints[key] = (r.hints[key] || 0) + 1
      else r.checked.push(key)
    } else if (action === 'hide') r.hidden = !r.hidden
    else if ((action === 'failure' && q.audio) || (action === 'submit' && !assessable.length)) {
      if (strict(r) || expired || action === 'submit') r.state = 'failure'
      else if (q.audio) r.audio[q.audio.id] = 'failed'
      record('media failure')
    } else if (action === 'transcript' && q.audio && !strict(r) && r.mode !== 'quiz') {
      for (const item of r.pool)
        if (item.audio?.id === q.audio.id) r.hints[item.id] = Math.max(1, r.hints[item.id] || 0)
      record('transcript')
    } else if (action === 'audio' && q.audio) {
      if (strict(r) && r.audio[q.audio.id]) invalid()
      if (media === 'done' && !strict(r))
        for (const item of r.pool)
          if (item.audio?.id === q.audio.id) r.hints[item.id] = Math.max(1, r.hints[item.id] || 0)
      r.audio[q.audio.id] = 'playing'
      record('audio started')
    } else if (action === 'played' && q.audio) {
      if (media !== 'playing') invalid()
      r.audio[q.audio.id] = 'done'
      record('audio completed')
      r.audioEnd =
        now +
        1000 *
          (q.type === 'repeat'
            ? spec.estimates.repeatSeconds[r.pos % 7]
            : q.type === 'interview'
              ? spec.estimates.interviewSeconds
              : spec.estimates.listenSeconds)
    } else if (action === 'goto') {
      const pos = Number(value[0])
      if (!r.ids[pos] || (!canBack(r) && pos !== r.pos + 1)) invalid()
      record('navigation', value)
      r.pos = pos
      r.audioEnd = 0
      record('presented')
      if (strict(r) && current(r).audio && r.audio[current(r).audio!.id] === 'done')
        r.audioEnd = now + 1000 * spec.estimates.listenSeconds
    } else if (action === 'submit') {
      record(expired ? 'timed out' : 'submitted')
      const history = (await db.attempts.orderBy('at').reverse().limit(500).toArray()).reverse(),
        seen = new Set((await db.attempts.orderBy('q.id').uniqueKeys()).map(String)),
        prior = new Set(await db.attempts.orderBy('q.fingerprint').uniqueKeys())
      const viewed = new Set(await db.notes.where('id').startsWith('view:').primaryKeys())
      let points = 0,
        total = 0
      for (const item of assessable) {
        const k = item.id,
          v = r.answers[k] || [],
          seconds = (r.time[k] || 0) / 1000,
          hintLevel = Math.max(
            r.hints[k] || 0,
            r.events.some((e) => e.kind === 'lookup' && e.q === k) ? 2 : 0,
          ),
          assisted = !!hintLevel,
          certainty = r.certainty?.[k]
        const g = grade(item, v),
          changes = r.events
            .filter((e) => e.q === k && e.value && ['selected', 'changed'].includes(e.kind))
            .map((e) => e.value!)
        const diagnosis = explainCause(
          diagnose(item, v, seconds, history, changes.slice(0, -1), expired, assisted),
          item,
          g.points === g.total,
          certainty,
          hintLevel,
        )
        const review =
          !!g.total && (g.points < g.total || seconds > item.target || assisted || certainty === 1)
        if (review) diagnosis.follow = followUps(item, bank, new Set([...seen, ...r.ids]), diagnosis.cause)
        const result: Result = {
          id: id + '/' + k,
          session: id,
          q: item,
          at: now,
          seconds,
          assisted,
          hintLevel,
          certainty,
          coaching: r.coaching,
          first:
            !(item.quality?.demonstration && viewed.has('view:' + item.lesson)) &&
            !seen.has(k) &&
            !prior.has(item.fingerprint),
          value: v,
          ...g,
          flag: r.flags.includes(k),
          diagnosis,
          changed: changes.length > 1 ? g.points - grade(item, changes[0]).points : 0,
          timeout: expired && !hasAnswer(v),
        }
        await db.attempts.add(result)
        points += g.points
        total += g.total
        const cardId = 'mistake:' + k,
          old = await db.cards.get(cardId)
        if (g.total && (review || old || r.coaching?.kind === 'checkpoint'))
          await db.cards.put(
            schedule(
              cardId,
              'mistake',
              result.id,
              old,
              g.points < g.total ? 0 : assisted || certainty === 1 ? 1 : 2,
            ),
          )
      }
      if (r.coaching?.origin && assessable.length === r.ids.length && total) {
        const origin = await db.attempts.get(r.coaching.origin)
        if (origin) {
          const source = 'mistake:' + origin.q.id
          const old = await db.cards.get(source)
          const independent =
            points === total &&
            total > 0 &&
            r.ids.every(
              (k) =>
                !r.hints[k] &&
                r.certainty?.[k] !== 1 &&
                !r.events.some((e) => e.kind === 'lookup' && e.q === k),
            )
          const card = schedule(source, 'mistake', origin.id, old, independent ? 2 : 0, 'transfer')
          card.due = day(independent ? 3 : 1, new Date(now))
          await db.cards.put(card)
        }
      }
      r.completed.push(r.block)
      const next = r.order[r.completed.length]
      if (next && r.form) {
        if (r.block.endsWith(' I'))
          r.route[spec.modules[r.block].section] = route(r.exam, points / Math.max(1, total))
        r.block = next
        const choices = r.form.blocks[next]
        r.ids = choices.base ?? choices[r.route[spec.modules[next].section]]
        if (!r.ids?.length) invalid()
        r.pos = 0
        r.seconds = spec.modules[next].seconds
        r.deadline = 0
        r.audioEnd = 0
        r.state = 'instructions'
      } else r.state = 'completed'
    } else if (action !== 'tick') invalid()
    r.entered = r.updated = now
    r.revision++
    await db.runs.put(r)
    return r
  })
}
