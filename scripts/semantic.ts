import fs from 'node:fs'
import { type Q, type Opt, shuffle, label, Question } from '../src/domain'
export const rows = (name: string) =>
  fs
    .readFileSync('content/' + name + '.txt', 'utf8')
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((x) => x.split('|'))
export const contexts = rows('contexts'),
  logic = rows('logic'),
  designs = rows('designs'),
  second = rows('second')
export const fill = (text: string, c: string[]) =>
  text.replaceAll('@', c[0]).replaceAll('#', c[1]).replaceAll('$', c[2])
export const compose = (
  id: string,
  type: string,
  section: string,
  skill: string,
  stem: string,
  explanation: string,
  level: number,
  extra: Partial<Q>,
): Q => {
  const exam = ['Verbal', 'Issue'].includes(section) ? 'GRE' : 'TOEFL'
  const fast = extra.fast || explanation.split('. ')[0]
  return Question.parse({
    id,
    version: '3.0.0',
    exam,
    section: section === 'Issue' ? 'Writing' : section,
    type,
    skill,
    topic: label(type),
    stem,
    explanation,
    fast,
    hints: [label(skill), fast, explanation],
    difficulty: level,
    b: level - 2,
    slots: 1,
    answer: [],
    target: exam === 'GRE' ? 85 : 48,
    lesson: skill,
    source: 'PrepForge composition 3',
    status: 'authored',
    fingerprint: id,
    ...extra,
  })
}
export function opts(
  texts: string[],
  clue: string,
  seed: number,
  trap = 'unsupported_claim',
  prefix = 'o',
): Opt[] {
  return shuffle(
    texts.map((text, i) => ({
      id: prefix + i,
      text,
      trap,
      why: '“' + text + '” conflicts with the evidence. ' + clue,
      tempting: 'Check the scope of “' + text + '” against this clue. ' + clue,
    })),
    seed,
  )
}
export const mc = (texts: string[], clue: string, seed: number, trap?: string) => ({
  interaction: { kind: 'single' as const, options: opts(texts, clue, seed, trap) },
  answer: ['o0'],
})
const reservedPairs = rows('verbal-pairs')
const completions = rows('verbal-tc')
const practice = rows('verbal-practice')
const reading = (name: string) =>
  fs
    .readFileSync('content/' + name + '.txt', 'utf8')
    .trim()
    .split(/\r?\n\s*\r?\n/)
    .map((block) => block.split(/\r?\n/).map((line) => line.split('|')))
const originals = reading('verbal-reading')
const studies = reading('verbal-studies')

// The first V2 records of each size receive the single-use material. Other records
// cycle across constructions before repeating any one construction in a new setting.
const tcIndex = [0, 0, 0, 0]
const tc = Array.from({ length: 900 }, (_, i) => {
  const n = i >= 700 ? 1 : 2 + (((i % 30) + Math.floor(i / 30)) % 2),
    index = tcIndex[n]++
  const fixed = completions.filter((row) => row.length === n + 2),
    variants = practice.filter((row) => row.length === n + 2)
  const k = index - fixed.length
  return {
    row: k < 0 ? fixed[index] : variants[k % variants.length],
    reserved: k < 0,
    context: contexts[Math.floor(k / variants.length)],
  }
})
function pair(i: number) {
  const k = i - reservedPairs.length
  return {
    row: k < 0 ? reservedPairs[i] : logic[k % logic.length],
    reserved: k < 0,
    context: contexts[Math.floor(k / logic.length)],
  }
}
function passageSource(i: number) {
  const k = i - originals.length
  return {
    rows: k < 0 ? originals[i] : studies[k % studies.length],
    reserved: k < 0,
    context: contexts[Math.floor(k / studies.length)],
  }
}
function source(q: Q) {
  const id = Number(q.id.match(/\d+/)?.[0])
  if (q.type === 'completion') return tc[id]
  if (q.type === 'equivalence') return pair(id)
  if (q.type === 'comprehension') {
    const p = passageSource(id)
    return { row: p.rows[0], reserved: p.reserved }
  }
  return { row: ['policy-' + Math.floor(id / 30)], reserved: false }
}
export function verbalFrame(q: Q): string {
  return q.type + ' / ' + source(q).row[0]
}
export function reservedVerbal(q: Q): boolean {
  return source(q).reserved
}

function wordOptions(
  words: string[],
  correct: number,
  clue: string,
  why: string,
  seed: number,
  prefix: string,
): Opt[] {
  const options = words.map((word, i): Opt => {
    const [text, sense] = word.split('=')
    const term = '“' + text + '”' + (sense ? ' (' + sense + ')' : '')
    return {
      id: prefix + i,
      text,
      trap: correct === 2 ? 'sentence_equivalence_mismatch' : 'logic_mismatch',
      why: term + (i < correct ? ' fits ' : ' lacks support from ') + '“' + clue + '”. ' + why,
      tempting:
        correct === 2
          ? 'A related word can form a pair even if both miss the point of “' + clue + '”.'
          : 'Read “' +
            text +
            '” in the whole sentence. The local phrasing alone can hide the constraint “' +
            clue +
            '”.',
    }
  })
  return shuffle(options, seed)
}
function wording(s: string, c?: string[]) {
  return c ? fill(s, c) : s
}
function equivalence(i: number) {
  const {
    row: [, level, text, why, entry],
    context,
  } = pair(i)
  const [clue, list] = entry.split('~'),
    words = list.split('/')
  const options = wordOptions(words, 2, clue, why, 971 * i + 17, 'o')
  const keys = words.slice(0, 2).map((w) => w.split('=')[0])
  const fast = 'Predict the missing idea, then substitute each candidate separately.'
  return compose(
    'se' + i,
    'equivalence',
    'Verbal',
    'pairing',
    wording(text, context),
    'Both “' + keys[0] + '” and “' + keys[1] + '” preserve the same claim. ' + why,
    Number(level),
    {
      interaction: { kind: 'multi', options },
      answer: ['o0', 'o1'],
      fast,
      hints: ['Look for a shared sentence meaning.', 'Focus on “' + clue + '”.', fast],
    },
  )
}
function completion(i: number) {
  const {
    row: [, text, ...entries],
    context,
  } = tc[i]
  const entriesByBlank = entries.map((entry) => {
    const [clue, list, why] = entry.split('~')
    return { clue, words: list.split('/'), why }
  })
  const groups = entriesByBlank.map(({ clue, words, why }, j) =>
    wordOptions(words, 1, clue, why, i * 977 + 1013 * j + 43, 'b' + j),
  )
  const n = groups.length,
    fast = 'Start with the clearest clue and reread the entire thought after each substitution.'
  return compose(
    'tc' + i,
    'completion',
    'Verbal',
    n === 1 ? 'contrast' : 'blank_logic',
    wording(text, context),
    entriesByBlank
      .map(({ clue, words, why }) => '“' + words[0] + '” follows from “' + clue + '”. ' + why)
      .join(' '),
    n,
    {
      interaction: { kind: 'blanks', groups },
      answer: groups.map((_, k) => 'b' + k + '0'),
      fast,
      hints: ['Locate the pivot or supporting detail.', 'Consider “' + entriesByBlank[0].clue + '”.', fast],
    },
  )
}
const skills = ['main_idea', 'inference', 'argument', 'purpose', 'evidence', 'structure']
function comprehension(i: number) {
  const {
    rows: [[, level, structure, purpose, test], sourceText, roles, main, infer, argument, evidence],
    context,
  } = passageSource(i)
  const sentences = sourceText.map((s) => wording(s, context)),
    passage = sentences.join(' '),
    group = 'rc' + i
  const p = Number(purpose) - 1,
    s = Number(structure) - 1
  const stems = [
    'Which statement best captures the author’s central point?',
    'Which inference is best supported by the passage?',
    test,
    'What is the function of sentence ' + purpose + '?',
    'Select both statements supported by the passage.',
    'Select the sentence that serves this purpose — ' + roles[s].toLowerCase() + '.',
  ]
  const prompts = [
    main,
    infer,
    argument,
    [purpose + '~' + roles[p] + '.', ...roles],
    evidence,
    [structure + '~' + roles[s] + '.', ...sentences],
  ]
  return prompts.map(([entry, ...choices], j) => {
    const [locations, reason] = entry.split('~'),
      citations = locations.split(',').map((v) => sentences[Number(v) - 1])
    const keys = j === 5 ? [s] : j === 3 ? [p] : j === 4 ? [0, 1] : [0]
    const explanation = citations.map((x) => '“' + x + '”').join(' ') + ' ' + reason
    const options = choices.map((text, k): Opt => {
      const matches = keys.includes(k),
        mapped = j === 3 || j === 5
      return {
        id: 'o' + k,
        text,
        trap: mapped ? 'evidence_missed' : j === 0 ? 'out_of_scope' : 'inference_overreach',
        why: mapped
          ? 'Sentence ' +
            (k + 1) +
            ' serves to ' +
            roles[k].toLowerCase() +
            '. ' +
            (matches
              ? 'This is the requested role.'
              : 'The requested match is sentence ' + (keys[0] + 1) + '.')
          : (matches ? 'Supported. ' : 'The evidence does not justify “' + text + '”. ') + explanation,
        tempting: mapped
          ? 'A related detail can perform a different job in the argument. Compare the roles before deciding.'
          : [
              'A detail may concern the right subject but misstate the author’s conclusion.',
              'Distinguish a plausible addition from a consequence of the evidence.',
              'A relevant observation can leave the competing explanations unresolved.',
              '',
              'Check the scope and direction of every detail separately.',
            ][j],
      }
    })
    const fast = [
      'Find the position supported by the evidence, allowing for qualifications.',
      'Choose the smallest inference that accounts for the evidence.',
      'Predict which observation could distinguish the competing accounts.',
      'Ask what the argument would lose without this sentence.',
      'Require a separate textual basis for each selection.',
      'Label each sentence by its role before selecting.',
    ][j]
    return compose(
      group + '-' + j,
      'comprehension',
      'Verbal',
      skills[j],
      stems[j],
      explanation,
      Number(level),
      {
        group,
        passage,
        interaction: {
          kind: j === 5 ? 'sentence' : j === 4 ? 'multi' : 'single',
          options: j === 5 ? options : shuffle(options, 991 * i + 751 * j + 11),
        },
        answer: keys.map((k) => 'o' + k),
        fast,
        hints: [
          'Separate observations from the interpretation offered.',
          fast,
          'Revisit sentence ' + locations.split(',')[0] + ' and its relation to the surrounding text.',
        ],
      },
    )
  })
}
export function verbalChecks(q: Q): string[] {
  const errors: string[] = [],
    ix = q.interaction
  const bad = (message: string) => errors.push(message)
  if (/[@#$~]|undefined| +[.,!?]/.test(q.stem + ' ' + (q.passage ?? '') + ' ' + q.explanation))
    bad('Malformed verbal prompt or explanation')
  const groups = ix.kind === 'blanks' ? ix.groups : 'options' in ix ? [ix.options] : []
  for (const g of groups) {
    if (
      new Set(g.map((o) => o.text.toLowerCase().trim())).size !== g.length ||
      g.some((o) => !o.why.trim() || !o.tempting.trim())
    )
      bad('Choice collision or missing teaching')
  }
  if (q.type === 'comprehension') {
    const j = skills.indexOf(q.skill),
      index = Number(q.group?.slice(2)),
      passage = q.passage ?? ''
    if (j < 0 || !Number.isInteger(index) || index < 0 || index >= 150 || q.id !== q.group + '-' + j)
      return [...errors, 'Invalid verbal testlet']
    const expected = comprehension(index)[j]
    if (
      ix.kind !== expected.interaction.kind ||
      groups[0]?.length !== (j === 4 ? 3 : 5) ||
      passage !== expected.passage
    )
      bad('Invalid passage or RC format')
    const quotes = Array.from(q.explanation.matchAll(/“([^”]+)”/g), (m) => m[1])
    if (!quotes.length || quotes.some((x) => !passage.includes(x))) bad('Unsupported reading evidence')
    if (ix.kind === 'sentence' && ix.options.map((o) => o.text).join(' ') !== passage)
      bad('Broken sentence selection')
    if ('options' in expected.interaction) {
      const originals = expected.interaction.options
      if (
        q.answer.join() !== expected.answer.join() ||
        groups[0]?.some((o) => !originals.some((a) => a.id === o.id && a.text === o.text))
      )
        bad('Reading answer or choice drift')
    }
  } else if (q.type === 'completion' || q.type === 'equivalence') {
    const se = q.type === 'equivalence',
      { row } = source(q)
    const entries = se ? [row[4]] : row.slice(2)
    if (
      ix.kind !== (se ? 'multi' : 'blanks') ||
      q.stem.split('___').length !== entries.length + 1 ||
      groups.length !== entries.length ||
      q.answer.length !== (se ? 2 : entries.length)
    )
      bad('Invalid blank count or type')
    entries.forEach((entry, j) => {
      const [clue, list] = entry.split('~'),
        words = list.split('/').map((x) => x.split('=')[0])
      const g = groups[j] || []
      if (!q.stem.includes(clue) || !g.every((o) => o.why.includes(clue))) bad('Missing contextual clue')
      if (
        g.length !== (se ? 6 : entries.length === 1 ? 5 : 3) ||
        !words.every((t) => g.some((o) => o.text === t))
      )
        bad('Incorrect verbal choices')
      const correct = g
        .filter((o) => (se ? q.answer.includes(o.id) : q.answer[j] === o.id))
        .map((o) => o.text)
      if (
        correct.length !== (se ? 2 : 1) ||
        correct.some((t) => !words.slice(0, se ? 2 : 1).includes(t) || !q.explanation.includes('“' + t + '”'))
      )
        bad('Verbal key differs from source')
    })
  }
  return errors
}
export function gre() {
  const bank: Q[] = []
  for (let i = 0; i < 900; i++) {
    if (i < 700) bank.push(equivalence(i))
    bank.push(completion(i))
  }
  for (let i = 0; i < 150; i++) bank.push(...comprehension(i))
  const positions = rows('positions')
  for (let i = 0; i < 100; i++) {
    const [program, benefit, cost, , people] = contexts[i % 30],
      policy = positions[Math.floor(i / 30)][0]
    bank.push(
      compose(
        'issue' + i,
        'issue',
        'Issue',
        'issue_writing',
        `A public program for ${program} ${policy}.\n\nDiscuss the extent to which you agree. Explain when this recommendation might succeed or fail.`,
        'State a conditional position. Explain a mechanism, test it with an example, then address a serious objection.',
        2,
        {
          interaction: { kind: 'essay' },
          target: 1800,
          rubric: [
            'Clear position and scope',
            'Developed example',
            'Counterargument addressed',
            'Coherent paragraphs and precise language',
          ],
          model: `Opening position • The proposal is strongest when the public can verify changes in ${benefit}. Consider a pilot run by ${people}. Contrast its benefits with ${cost}. Explain when that trade-off would reverse your recommendation.`,
        },
      ),
    )
  }
  return bank
}
