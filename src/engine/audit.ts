import { Question, allOptions, unique, spec, type Q } from '../domain'
import { grade } from './grading'
import { requires } from './skills'
export function violations(q: Q, lessons: Set<string>) {
  if (!Question.safeParse(q).success) return ['Invalid schema']
  const errors: string[] = [],
    i = q.interaction,
    keys = q.answer,
    opts = allOptions(q)
  if (
    !lessons.has(q.lesson) ||
    !spec.order[q.exam].some(
      (b) => spec.modules[b].section === q.section && spec.modules[b].types.includes(q.type),
    )
  )
    errors.push('Unresolved lesson or task')
  if (!q.explanation.trim() || !q.fast.trim() || q.hints.length < 3 || q.hints.some((h) => !h.trim()))
    errors.push('Incomplete teaching')
  if (q.target > 3600 || q.slots !== (i.kind === 'words' ? 10 : 1)) errors.push('Invalid budget')
  if (
    ['Speaking', 'Listening'].includes(q.section) &&
    (!q.audio?.turns.length ||
      q.audio.turns.some((t) => !t.trim()) ||
      q.audio.seconds <= 0 ||
      q.audio.rate <= 0)
  )
    errors.push('Missing media')
  if (['comprehension', 'daily', 'academic'].includes(q.type) && (!q.passage?.trim() || !q.group))
    errors.push('Missing passage')
  const validKinds: Record<string, string[]> = {
    comparison: ['qc'],
    single: ['single'],
    multiple: ['multi'],
    numeric: ['numeric'],
    fraction: ['fraction'],
    data: ['numeric', 'single', 'multi'],
    completion: ['blanks'],
    equivalence: ['multi'],
    comprehension: ['sentence', 'multi', 'single'],
    issue: ['essay'],
    words: ['words'],
    build_sentence: ['tokens'],
    email: ['essay'],
    discussion: ['essay'],
    repeat: ['record'],
    interview: ['record'],
  }
  if (!(validKinds[q.type] || ['single']).includes(i.kind)) errors.push('Interaction mismatch')
  const g = grade(q, keys)
  if (g.total ? !keys.length || g.points !== g.total : !q.rubric?.length || !q.model)
    errors.push('Grade contract')
  if (
    opts.length &&
    (unique(opts.map((o) => o.id)).length !== opts.length ||
      keys.some((k) => !opts.some((o) => o.id === k)) ||
      unique(keys).length !== keys.length ||
      opts.some((o) => !o.why.trim()))
  )
    errors.push('Key or rationale')
  if (
    'options' in i &&
    ((i.kind !== 'multi' && keys.length !== 1) ||
      unique(opts.map((o) => o.text.trim().toLowerCase())).length !== opts.length)
  )
    errors.push('Ambiguous choices')
  if (
    i.kind === 'blanks' &&
    (i.groups.length !== keys.length ||
      i.groups.some(
        (a, j) =>
          !a.some((o) => o.id === keys[j]) ||
          a.length < 2 ||
          unique(a.map((o) => o.text.toLowerCase().trim())).length !== a.length,
      ))
  )
    errors.push('Blank choices')
  if (
    i.kind === 'tokens' &&
    (!i.orders.some((o) => JSON.stringify(o) === JSON.stringify(keys)) ||
      !i.tokens.length ||
      unique(i.tokens.map((t) => t.id)).length !== i.tokens.length ||
      i.orders.some(
        (o) =>
          [...o].sort().join() !==
          i.tokens
            .map((t) => t.id)
            .sort()
            .join(),
      ))
  )
    errors.push('Malformed order')
  if (
    i.kind === 'words' &&
    (keys.length !== 10 || keys.some((v) => !v.trim()) || q.stem.split('___').length !== 11)
  )
    errors.push('Word count')
  if (q.type === 'equivalence' && (opts.length !== 6 || keys.length !== 2)) errors.push('Equivalence pair')
  return errors
}
export function semanticFlags(q: Q) {
  const flags: string[] = [],
    i = q.interaction
  if (q.section !== 'Quant') flags.push('Check meaning, register and plausible alternatives')
  if (i.kind === 'blanks') flags.push('Verify polarity and grammar across every blank')
  if (q.type === 'equivalence') flags.push('Substitute both choices and compare the complete claims')
  if (q.type === 'words') flags.push('Look for other plausible endings of the same length')
  for (const g of i.kind === 'blanks' ? i.groups : [allOptions(q)]) {
    if (!g.length) continue
    const sizes = g.map((o) => o.text.length).sort((a, b) => a - b)
    if (g.some((o) => q.answer.includes(o.id) && o.text.length > sizes[Math.floor(sizes.length / 2)] * 1.65))
      flags.push('Length cue')
    if (g.some((o) => /\b(a [aeiou]|an [bcdfgjklmnpqrstvwxyz])\w+/i.test(o.text)))
      flags.push('Check article and sound')
    if (g.some((o) => /(\b[a-z]{3,}) \1\b| +[.,?!]/i.test(o.text)))
      flags.push('Check punctuation or repetition')
    const stems = g.map((o) => o.text.toLowerCase().replace(/\W|(?:ing|ed|s)$/g, ''))
    if (unique(stems).length < g.length) flags.push('Check inflection and sense overlap')
  }
  return unique(flags)
}
const demands: Record<string, [number, string]> = {
  pairing: [3, 'Two substitutions must preserve the same claim'],
  contrast: [2, 'Predict the direction of the pivot'],
  blank_logic: [3, 'Integrate the constraints across clauses'],
  main_idea: [3, 'Separate the central claim from its illustration'],
  inference: [4, 'Bound the conclusion using only stated evidence'],
  argument: [4, 'Compare evidence against an alternative explanation'],
  purpose: [3, 'Connect a detail to the author’s aim'],
  structure: [3, 'Map a sentence to the argument'],
  evidence: [4, 'Verify each selection independently'],
  issue_writing: [5, 'Construct, support and qualify a position under time pressure'],
  academic: [2, 'Locate and paraphrase passage evidence'],
  daily: [1, 'Locate a practical instruction'],
  word_formation: [3, 'Combine ten local meaning and inflection constraints'],
  intention: [2, 'Identify the requested speech act'],
  conversation: [2, 'Resolve the action across turns'],
  announcement: [2, 'Distinguish the change from its cause'],
  talk: [3, 'Connect a claim with a spoken example'],
  sentence_order: [2, 'Reconstruct a finite clause'],
  retention: [1, 'Repeat a spoken unit exactly'],
  register: [3, 'Match recipient, tone and several requested actions'],
  discussion: [4, 'Develop a new contribution to a discussion'],
  interview: [3, 'Organize a supported oral answer in real time'],
}
export function classify(
  q: Q,
  template: string,
  errors: string[],
  math?: { level: number; steps: number; rule: string; alternative: string },
  reserved = false,
): NonNullable<Q['quality']> {
  let [base, why] = demands[q.skill] || [2, 'Recognize and apply the relevant relationship']
  const i = q.interaction,
    extra: string[] = []
  if (i.kind === 'blanks') {
    base = i.groups.length + 1
    extra.push(i.groups.length + ' linked decisions')
  }
  if (
    /imply|infer|weaken|strengthen|most likely|attitude|suggest|why does|function of/i.test(q.stem) &&
    q.section !== 'Quant'
  ) {
    base++
    extra.push('Indirect inference')
  }
  if (
    i.kind === 'tokens' &&
    /\b(if|whether|although|which|unless|because|who|that|when)\b/i.test(q.explanation)
  ) {
    base++
    extra.push('Dependent clause')
  }
  if (
    q.type === 'repeat' &&
    /\b(after|if|before|although|that|until|because|when|unless|which)\b/i.test(
      q.audio?.turns.join(' ') || '',
    )
  ) {
    base++
    extra.push('Clause boundary in memory')
  }
  if (
    q.type === 'completion' &&
    /\b(despite|although|however|yet|whereas|nevertheless|unless|scarcely)\b/i.test(q.stem)
  ) {
    base++
    extra.push('Concession or negative contrast')
  }
  const groups = i.kind === 'blanks' ? i.groups : 'options' in i ? [i.options] : []
  if (
    !math &&
    groups.some((g) =>
      g.some((o, j) =>
        g.slice(j + 1).some((p) => {
          const a = new Set(o.text.toLowerCase().match(/[a-z]{4,}/g) || []),
            b = new Set(p.text.toLowerCase().match(/[a-z]{4,}/g) || [])
          return (
            Math.min(a.size, b.size) >= 3 &&
            [...a].filter((w) => b.has(w)).length >= 0.65 * Math.max(a.size, b.size)
          )
        }),
      ),
    )
  ) {
    base++
    extra.push('Similar wording across alternatives requires scope checks')
  }
  if (math) {
    base = math.level
    why = math.rule
  }
  const level = Math.min(5, base),
    steps = math?.steps || Math.max(1, level - (q.skill === 'pairing' ? 1 : 0))
  const prerequisites = requires[q.skill] || []
  const secondary = unique([
    ...prerequisites.slice(-1),
    ...(q.skill === 'discussion' ? ['argument'] : []),
    ...(q.type === 'data' && q.skill !== 'table' ? ['table'] : []),
  ])
  const computationDrill =
    math &&
    (['pythagoras', 'gcd', 'lcm'].includes(q.skill)
      ? (q.stem.match(/\d+/g) || []).some((t) => Number(t) > 500)
      : /\d{6,}/.test(q.stem))
  const family =
    q.section === 'Quant'
      ? q.skill
      : q.type === 'build_sentence'
        ? template
        : q.skill + ' / ' + q.interaction.kind
  return {
    subtopic: q.skill,
    secondary,
    prerequisites,
    family,
    template,
    cluster: q.group || template,
    level,
    author: math?.level,
    steps,
    complexity: ['Recognition', 'Application', 'Integration', 'Analysis', 'Synthesis'][level - 1],
    evidence: [why, ...extra, steps + ' estimated operations', q.target + ' s instructional budget'],
    state: errors.length ? 'quarantined' : 'automatically checked',
    validation: errors.length
      ? errors
      : ['Contract', 'Key or rubric', ...(math ? ['Independent mathematical check'] : [])],
    eligible: !errors.length && !computationDrill && q.status !== 'skill',
    reserved,
    flags: computationDrill ? ['Arithmetic load · skill drill only'] : semanticFlags(q),
    license: 'Original PrepForge · all rights reserved',
    generator: q.version,
    alternative: math?.alternative,
  }
}
