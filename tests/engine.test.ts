import 'fake-indexeddb/auto'
import { beforeEach, it, expect, describe } from 'vitest'
import { db } from '../src/db'
import { day, defaults, current, spec, type Q, type Result } from '../src/domain'
import { backup, restore } from '../src/backup'
import { create, update } from '../src/engine/session'
import { generate } from '../src/engine/quant'
import { diagnose, remaining, grade, route, transcript, followUps, schedule } from '../src/engine/grading'
import { daily, stage, plan, estimate, roundBand, patterns } from '../src/engine/study'
import { assemble, validateForm } from '../src/engine/forms'
import { lexical, near } from '../src/engine/lexical'
import { calculate } from '../src/features/Inputs'
import fs from 'node:fs'
const get = (name: string) => JSON.parse(fs.readFileSync('public/' + name + '.json', 'utf8'))
const quant: Q[] = get('bank/quant'),
  gre: Q[] = get('bank/gre'),
  toefl: Q[] = get('bank/toefl')
const bank = quant.concat(gre, toefl),
  q = generate(100, 'linear', 1),
  mc = generate(99, 'percentages', 2)
beforeEach(async () => {
  await db.delete()
  await db.open()
})
describe('grading and diagnosis', () => {
  it('grades order-independent sets and exact combinations', () => {
    for (const type of [
      'multiple',
      'equivalence',
      'completion',
      'words',
      'build_sentence',
      'comprehension',
    ]) {
      const item = bank.find((x) => x.type === type)!
      expect(grade(item, item.answer).points).toBe(item.slots)
      expect(grade(item, item.answer.slice(1)).points).toBeLessThan(item.slots)
      if (item.interaction.kind === 'multi') expect(grade(item, [...item.answer].reverse()).points).toBe(1)
      if (type === 'words') expect(grade(item, item.answer.slice(0, -1)).points).toBe(9)
      if (type === 'build_sentence') expect(grade(item, [...item.answer].reverse()).points).toBe(0)
    }
  })
  it('detects edits without acoustic judgments', () => {
    expect(transcript('red green and blue', 'red yellow and bright blue')?.changes).toHaveLength(2)
    expect(transcript('blue', '')).toBeUndefined()
  })
  it('orders evidence and handles omissions separately', () => {
    expect(diagnose(mc, ['o1'], 1, [], [mc.answer]).cause).toBe('unit_mismatch')
    expect(diagnose(q, ['3'], 1, [], [q.answer]).cause).toBe('rushed')
    expect(diagnose(q, ['3'], 200, [], [q.answer]).cause).toBe('time_sink')
    expect(diagnose(q, ['3'], 50, [], [q.answer]).cause).toBe('second_guessing')
    expect(diagnose(q, q.answer, 200, [], []).cause).toBe('inefficient')
    expect(diagnose(q, [], 1, [], [], true).cause).toBe('timed_out')
    expect(followUps(q, bank, new Set())).toHaveLength(3)
  })
  it('validates calculator without code execution', () => {
    expect(calculate('√(9)+5*2')).toBe(13 + '')
    expect(() => calculate('1/0')).toThrow()
    expect(() => calculate('alert(0)')).toThrow()
  })
  it('targets a specific sense and compatible part of speech', () => {
    const pool = get('dictionary/core'),
      w = pool[0],
      task = lexical(w, pool, 'Recognition', 12)!
    expect(task.sense).toBe(w.senses[0].id)
    expect(new Set(task.options).size).toBe(4)
    expect(near('evidnce', 'evidence')).toBe(true)
    expect(lexical(w, [w], 'Recognition', 1)).toBeUndefined()
  })
})
describe('test forms', () => {
  it('routes both exams at boundaries', () => {
    expect(route('GRE', 0)).toBe('lower')
    expect(route('GRE', 0.42)).toBe('standard')
    expect(route('GRE', 0.75)).toBe('upper')
    expect(route('TOEFL', 0.6)).toBe('upper')
    expect(route('TOEFL', 0.599)).toBe('lower')
  })
  it('enumerates every branch and protects reserved items', () => {
    for (const exam of ['GRE', 'TOEFL'] as const) {
      const f = assemble(exam, bank, 1234)
      expect(assemble(exam, bank, 1234)).toEqual(f)
      expect(validateForm(f, bank)).toBe(exam === 'GRE' ? 9 : 4)
      expect(() => assemble(exam, [], 1)).toThrow()
      const copied = structuredClone(f)
      copied.blocks[spec.order[exam][0]].base.pop()
      expect(() => validateForm(copied, bank)).toThrow()
    }
  })
  it('uses durable deadlines and pauses only practice', async () => {
    const r = create([q], 'practice', 'study', 90)
    await db.runs.add(r)
    let next = await update(r.id, 0, 'pause', [], [], r.started + 10000)
    expect(remaining(next, r.started + 20000)).toBe(80000)
    next = await update(r.id, 1, 'resume', [], [], r.started + 20000)
    expect(remaining(next, r.started + 99999)).toBe(1)
    await update(r.id, 2, 'answer', q.answer, bank, r.started + 100000)
    expect((await db.attempts.toArray())[0].timeout).toBe(true)
  })
  it('persists changed answers, transactional submission, review and backup', async () => {
    const r = create([q], 'practice', 'study')
    await db.runs.add(r)
    await update(r.id, 0, 'answer', q.answer, [], r.started + 40000)
    const checkpoint = await update(r.id, 1, 'answer', ['1'], [], r.started + 50000)
    expect(current(checkpoint).id).toBe(q.id)
    const submitted = await Promise.allSettled([
      update(r.id, 2, 'submit', [], bank, r.started + 51000),
      update(r.id, 2, 'submit', [], bank, r.started + 51000),
    ])
    expect(submitted.filter((s) => s.status === 'fulfilled')).toHaveLength(1)
    const item = (await db.attempts.toArray())[0]
    expect(item.diagnosis.cause).toBe('second_guessing')
    expect(item.diagnosis.follow.length).toBe(3)
    expect(await db.cards.count()).toBe(1)
    const b = await backup()
    await expect(restore({ ...b, cards: [{}] }, true)).rejects.toThrow()
    expect(await db.cards.count()).toBe(1)
    await db.cards.clear()
    await restore(b, true)
    expect(await db.cards.count()).toBe(1)
    expect(await restore(b, false)).toBe(3)
  })
  it('locks completed blocks and routes omissions', async () => {
    const f = assemble('GRE', bank, 5531),
      pool = bank.filter((q) => Object.values(f.blocks).some((v) => Object.values(v).flat().includes(q.id)))
    let r = create(pool, 'mock', 'mock', 0, f, spec.order.GRE)
    await db.runs.add(r)
    for (let i = 0; i < 3; i++) {
      r = await update(r.id, r.revision, 'start')
      await expect(update(r.id, r.revision, 'pause')).rejects.toThrow()
      r = await update(r.id, r.revision, 'submit', [], bank)
    }
    expect(r.block).toBe('Verbal II')
    expect(r.ids).toEqual(f.blocks[r.block].lower)
    expect(r.completed.length).toBe(3)
  })
})
describe('year of study', () => {
  it('bounds daily choices and uses due items first', () => {
    const item = quant.find((q) => !q.protected && !q.group)!,
      card = { ...schedule('mistake:' + item.id, 'mistake', 'ref'), due: day() }
    for (const minutes of [30, 60, 90, 120]) {
      const d = daily(minutes, 'GRE', quant, [], [card])
      expect(d.used).toBeLessThanOrEqual(minutes)
      expect(d.items[0].id).toBe(item.id)
      expect(d.items.every((x) => !x.protected)).toBe(true)
    }
    expect(stage(defaults, [], 'GRE', day())).toBe('Foundations')
    expect(roundBand([5, 5, 5.5, 5.5])).toBe(5.5)
  })
  it('requires spaced evidence for mastery', () => {
    let c = schedule('w', 'word', 'sense', undefined, 2)
    expect(c.due).toBe(day(1))
    c = schedule('w', 'word', 'sense', c, 2)
    expect(c.level).toBe(1)
    for (const n of [3, 7, 21]) {
      const date = c.due
      c = schedule('w', 'word', 'sense', c, 2, 'recall', date)
      expect(c.due).toBe(day(n, new Date(date + 'T12:00:00')))
    }
    expect(c.level).toBe(4)
    expect(schedule('w', 'word', 'sense', c, 0).level).toBe(0)
  })
  it('persists 50k synthetic exposures in isolated IndexedDB', async () => {
    const a: Result[] = Array.from({ length: 50000 }, (_, i) => ({
      id: 'test' + i,
      q: { ...q, id: 'item' + i, fingerprint: 'test' + i },
      session: 's' + i,
      at: new Date(day(-i % 365)).getTime(),
      value: ['1'],
      points: i % 2,
      total: 1,
      seconds: 60,
      assisted: false,
      first: true,
      flag: false,
      timeout: false,
      changed: 0,
      diagnosis: diagnose(q, i % 2 ? q.answer : ['1'], 60, [], []),
    }))
    for (let i = 0; i < a.length; i += 1000) await db.attempts.bulkAdd(a.slice(i, i + 1000))
    expect(await db.attempts.count()).toBe(a.length)
    expect(patterns(a)[0]).toMatchObject({ count: 25000, errors: 25000, total: 50000 })
    expect(estimate(a.slice(0, 7), 'GRE', 'Quant')).toBeUndefined()
    expect(estimate(a, 'GRE', 'Quant')!.high).toBeLessThanOrEqual(170)
    expect(plan(defaults, a, []).every((t) => t.minutes <= defaults.minutes)).toBe(true)
  }, 90000)
})

it('completes the protected TOEFL form and enforces the listening boundary', async () => {
  const form = get('bank/forms').find(
    (f: { exam: string; protected: boolean }) => f.exam === 'TOEFL' && f.protected,
  )
  let r = create(
    bank.filter((q) => q.protected === form.id),
    'mock',
    'TOEFL',
    0,
    form,
    spec.order.TOEFL,
  )
  await db.runs.add(r)
  for (const block of spec.order.TOEFL) {
    expect(r.block).toBe(block)
    r = await update(r.id, r.revision, 'start', [], [], r.updated + 1)
    if (block === 'Listening I') {
      r = await update(r.id, r.revision, 'audio', [], [], r.updated + 1)
      r = await update(r.id, r.revision, 'played', [], [], r.updated + 1)
      await expect(update(r.id, r.revision, 'audio', [], [], r.updated + 1)).rejects.toThrow()
      r = await update(r.id, r.revision, 'goto', ['1'], [], r.updated + 1)
      await expect(update(r.id, r.revision, 'goto', ['0'], [], r.updated + 1)).rejects.toThrow()
    }
    if (block === 'Reading I') {
      const question = current(r)
      r = await update(r.id, r.revision, 'answer', question.answer, [], r.updated + 1)
    }
    r = await update(r.id, r.revision, 'tick', [], bank, r.deadline)
  }
  expect(r.state).toBe('completed')
  const attempts = await db.attempts.toArray()
  expect(attempts.reduce((t, x) => t + x.q.slots, 0)).toBe(120)
  expect(attempts.reduce((t, x) => t + x.points, 0)).toBe(10)
  expect(attempts.filter((x) => x.total === 0 && x.self === undefined)).toHaveLength(13)
})
