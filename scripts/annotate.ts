import type { Q, Guide } from '../src/domain'
import { classify, violations } from '../src/engine/audit'
import { mathTeaching } from '../src/engine/mathTeaching'
import { verifyMath } from '../src/engine/mathCheck'
import { verbalFrame, verbalChecks, reservedVerbal } from './semantic'
import { toeflFrame } from './toefl'
export function annotate(bank: Q[], lessons: Guide[]) {
  const refs = new Set(lessons.map((l) => l.id)),
    byLesson = new Map(lessons.map((l) => [l.id, l]))
  for (const q of bank) {
    const math = q.section === 'Quant',
      verbal = q.section === 'Verbal'
    const frame =
      q.type === 'issue' && q.source.startsWith('PrepForge Issue 3')
        ? q.source
        : math
          ? q.skill
          : q.exam === 'GRE'
            ? verbalFrame(q)
            : toeflFrame(q)
    const errors = violations(q, refs)
    if (math && !verifyMath(q)) errors.push('Independent math verification failed')
    if (verbal) errors.push(...verbalChecks(q))
    q.quality = classify(q, frame, errors, math ? mathTeaching(q) : undefined, verbal && reservedVerbal(q))
    q.quality.misconception = byLesson.get(q.lesson)?.pitfall
    q.quality.strategy = q.fast
  }
  const held = bank.filter((q) => q.quality?.state === 'quarantined')
  if (held.length)
    throw Error(
      held.length +
        ' quarantined items. Resolve before assembly. ' +
        JSON.stringify(held.slice(0, 8).map((q) => [q.id, q.quality?.validation])),
    )
}
