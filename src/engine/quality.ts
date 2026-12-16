import { allOptions, unique, type Q, type Guide } from '../domain'
import { protectedIndex } from './exposure'
import { violations } from './audit'
import { grade } from './grading'
import { canonical } from './canonical'
export { canonical }
export function validateImports(questions: Q[], bank: Q[], lessons: Guide[]) {
  const keys = new Set(bank.flatMap((q) => [q.id, q.fingerprint, canonical(q)]))
  const match = protectedIndex(bank)
  const refs = new Set(lessons.map((l) => l.id))
  for (const q of questions) {
    delete q.quality
    if (match(q) || violations(q, refs).length || ['__proto__', 'constructor', 'prototype'].includes(q.id))
      throw Error('Invalid item')
    const itemKeys = [q.id, q.fingerprint, canonical(q)]
    if (
      itemKeys.some((k) => keys.has(k)) ||
      q.protected ||
      (q.group && bank.some((b) => b.group === q.group)) ||
      !lessons.some((l) => l.id === q.lesson && l.exam === q.exam && l.section === q.section)
    )
      throw Error('Duplicate or missing reference')
    const i = q.interaction,
      g = grade(q, q.answer),
      opts = allOptions(q)
    if (
      (g.total && g.points !== g.total) ||
      (!g.total && !q.rubric?.length) ||
      q.slots !== (i.kind === 'words' ? 10 : 1) ||
      !q.hints.length
    )
      throw Error('Invalid grade contract')
    if (
      opts.length &&
      (unique(opts.map((o) => o.id)).length !== opts.length ||
        q.answer.some((id) => !opts.some((o) => o.id === id)))
    )
      throw Error('Missing option')
    if (
      'options' in i &&
      (!q.answer.length ||
        (i.kind !== 'multi' && q.answer.length !== 1) ||
        unique(i.options.map((o) => o.text)).length !== opts.length)
    )
      throw Error('Invalid selection')
    if (
      i.kind === 'blanks' &&
      (i.groups.length !== q.answer.length ||
        i.groups.some((choices, j) => !choices.some((o) => o.id === q.answer[j])))
    )
      throw Error('Invalid blank')
    if (
      i.kind === 'tokens' &&
      i.orders.some(
        (o) =>
          [...o].sort().join() !==
          i.tokens
            .map((t) => t.id)
            .sort()
            .join(),
      )
    )
      throw Error('Invalid word order')
    if (i.kind === 'words' && q.answer.length !== 10) throw Error('Missing endings')
    if (['Speaking', 'Listening'].includes(q.section) && !q.audio?.turns.length) throw Error('Missing audio')
    itemKeys.forEach((k) => keys.add(k))
    q.status = 'skill'
  }
}
