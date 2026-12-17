import { type Q, type Result, label, unique } from '../domain'
import { levelOf, ordinary, requires, related } from './skills'
export const help = [
  'Independent',
  'Concept cue',
  'Clue identified',
  'Strategy supplied',
  'First step shown',
  'Solution revealed',
]
export const causes = {
  spelling_error:
    'Read the whole sentence. Predict the word from its role, then join the printed prefix and your letters and check the spelling.',
  concept_gap: 'Rebuild the rule from a worked example. Explain why each operation or inference is allowed.',
  prerequisite_gap: 'Check the preceding skill before retrying the original task.',
  formula_recall: 'Write the relationship in symbols and label the units before substitution.',
  arithmetic_slip: 'Estimate a range, recompute in reverse order and check units.',
  wrong_percentage_base: 'Circle the old quantity for each change. Mark it as 100% before applying the rate.',
  misread: 'Restate what the question asks for, including any exception.',
  misread_constraint: 'List allowed values and test the boundary separately.',
  unsupported_claim: 'Underline the exact evidence for each part of the claim. Reject stronger wording.',
  vocabulary_gap: 'Predict the missing idea in familiar words before comparing senses.',
  wrong_sense: 'Substitute the definition into the original sentence and check register.',
  grammar_error: 'Find the subject and finite verb before moving modifiers.',
  distractor: 'State which single constraint the appealing alternative fails.',
  rushed: 'Check the task verb before submitting. Short time is a clue only.',
  time_sink: 'Practise one decision at a time. If no method emerges, move on where permitted.',
  second_guessing: 'Before changing an answer, name the evidence that contradicts your first choice.',
  low_confidence: 'Explain the solution from memory and try a new example tomorrow.',
  possible_misconception: 'Compare your rule with the worked solution and find where they first disagree.',
  assisted: 'Repeat the first step from memory, then attempt a fresh question without help.',
  omitted: 'Start by identifying one known fact and the unknown.',
  timed_out: 'Practise identifying a viable method before doing the full computation.',
  inefficient: 'Compare both solution paths and count the operations saved.',
}
export function intervention(cause: string, q: Q) {
  if (q.type === 'words' && ['spelling_error', 'grammar_error', 'misread'].includes(cause))
    return causes.spelling_error
  return causes[cause as keyof typeof causes] || q.quality?.misconception || q.fast
}
export function explainCause(
  d: Result['diagnosis'],
  q: Q,
  correct: boolean,
  certainty?: number,
  hintLevel = 0,
) {
  if (!correct && certainty === 3) d.factors.push('possible_misconception')
  if (!correct && certainty === 1 && !d.factors.includes('concept_gap')) d.factors.push('concept_gap')
  if (correct && certainty === 1) {
    d.factors.push('low_confidence')
    if (d.cause === 'independent') d.cause = 'low_confidence'
  }
  if (hintLevel && d.cause !== 'assisted') d.factors.push('assisted')
  if (certainty)
    d.evidence.push('Self-report · ' + ['', 'Guessed', 'Somewhat confident', 'Confident'][certainty])
  if (hintLevel) d.evidence.push(help[Math.min(5, hintLevel)])
  d.skills = unique([q.skill, ...(q.quality?.secondary || [])])
  d.alternatives = correct
    ? []
    : unique([
        ...(d.factors || []),
        ...((requires[q.skill] || []).length ? ['prerequisite_gap'] : []),
        q.section === 'Quant' ? 'misread_constraint' : 'wrong_sense',
        'misread',
      ])
        .filter((x) => x !== d.cause)
        .slice(0, 3)
  d.intervention = intervention(
    d.factors.includes('possible_misconception')
      ? 'possible_misconception'
      : !correct && certainty === 1
        ? 'concept_gap'
        : d.cause,
    q,
  )
  return d
}
export function drills(q: Q, bank: Q[], seen: Set<string>, reason = '') {
  const previous = requires[q.skill] || [],
    advanced = Object.keys(requires).filter((k) => requires[k].includes(q.skill))
  const similar = related[q.skill] || []
  const candidates = bank.filter(
    (x) =>
      x.exam === q.exam &&
      x.section === q.section &&
      ordinary(x) &&
      x.id !== q.id &&
      x.fingerprint !== q.fingerprint &&
      (!q.group || x.group !== q.group) &&
      !x.quality?.demonstration &&
      (x.skill === q.skill ||
        previous.includes(x.skill) ||
        advanced.includes(x.skill) ||
        similar.includes(x.skill)) &&
      !['record', 'essay'].includes(x.interaction.kind),
  )
  const out: Q[] = []
  for (const stage of [0, 1, 2]) {
    const target = stage === 0 ? Math.max(1, levelOf(q) - 1) : Math.min(5, levelOf(q) + stage - 1)
    let best: Q | undefined,
      minimum = Infinity
    for (const x of candidates) {
      if (out.some((y) => x.id === y.id || (x.group && x.group === y.group))) continue
      const own = x.skill === q.skill
      const fit =
        stage === 0
          ? reason === 'prerequisite_gap' && previous.includes(x.skill)
            ? -10
            : own
              ? 0
              : previous.includes(x.skill)
                ? 2
                : 12
          : stage === 1
            ? own
              ? 0
              : 18
            : advanced.includes(x.skill)
              ? 0
              : own
                ? 3
                : similar.includes(x.skill)
                  ? 4
                  : 15
      const sameFrame = [q, ...out].some(
        (y) => y.quality?.template === x.quality?.template && y.type === x.type,
      )
      const loss =
        fit +
        Math.abs(levelOf(x) - target) * 2 +
        Number(sameFrame) * (stage === 2 ? 6 : 2) +
        Number(seen.has(x.id)) * 25 +
        Number(!x.quality?.eligible) * 4
      if (loss < minimum) {
        minimum = loss
        best = x
      }
    }
    if (best) out.push(best)
  }
  return out.map((x) => x.id)
}
export const stepName = (index: number, q: Q) =>
  ['Recover the concept', 'Apply it again', 'Test transfer'][index] +
  ' · ' +
  label(q.skill) +
  ' · L' +
  levelOf(q)
