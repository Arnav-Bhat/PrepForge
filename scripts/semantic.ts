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
    version: '2.0.0',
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
    source: 'PrepForge composition 2',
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
export function gre() {
  const bank: Q[] = []
  for (let i = 0; i < 900; i++) {
    const ci = i % 30,
      li = Math.floor(i / 30),
      c = contexts[ci],
      [text, key, pair, a, b, d, e, why] = logic[li],
      stem = fill(text, c)
    if (i < 700)
      bank.push(
        compose(
          'se' + i,
          'equivalence',
          'Verbal',
          'pairing',
          stem,
          why + ' Both “' + key + '” and “' + pair + '” express that meaning.',
          1 + ((li + ci) % 3),
          {
            interaction: {
              kind: 'multi',
              options: opts([key, pair, a, b, d, e], why, i * 971, 'sentence_equivalence_mismatch'),
            },
            answer: ['o0', 'o1'],
            fast: 'Predict the missing idea before comparing pairs.',
          },
        ),
      )
    const n = i >= 700 ? 1 : 2 + ((ci + li) % 2),
      groups = [opts(n === 1 ? [key, a, b, d, e] : [key, a, b], why, i * 777, 'missed_contrast', 'b0')],
      answers = ['b00']
    let prompt = stem,
      reason = why
    for (let k = 1; k < n; k++) {
      const [sentence, ...choices] = second[(ci * 3 + li + k * 3) % second.length]
      prompt += ' ' + sentence
      reason += ' ' + sentence.replace('___', choices[0])
      groups.push(opts(choices, sentence, i * 977 + k, 'logic_mismatch', 'b' + k))
      answers.push('b' + k + '0')
    }
    bank.push(
      compose('tc' + i, 'completion', 'Verbal', n === 1 ? 'contrast' : 'blank_logic', prompt, reason, n, {
        interaction: { kind: 'blanks', groups },
        answer: answers,
        fast: 'Locate each result or contrast and predict its polarity.',
      }),
    )
  }
  for (let i = 0; i < 150; i++) {
    const [program, metric] = contexts[i % 30],
      [details, issue, control, clue] = designs[(Math.floor(i / 30) + i) % 10],
      group = 'rc' + i
    const sentences = [
      `A regional commission credits ${program} with a rise in ${metric}.`,
      `Its report compares figures from before the launch with those recorded afterward.`,
      ...details.split(/(?<=\.) /),
      `A gain in the published indicator is therefore easier to establish than the commission’s explanation of it.`,
    ]
    const passage = sentences.join(' '),
      why = details + ' This introduces ' + issue + '.'
    const items: [string, string[], string, string][] = [
      [
        'Which statement best captures the central point?',
        [
          'A reported improvement need not be caused by ' + program,
          'The program necessarily reduced ' + metric,
          'The commission never collected any observations',
          'The program must be expanded immediately',
          'The findings establish a universal law',
        ],
        'main_idea',
        'The final sentence distinguishes an observed increase from its explanation.',
      ],
      [
        'Which competing explanation matters most here?',
        [
          issue,
          'a sudden loss of all funding',
          'a deliberate reduction of local services',
          'an international regulatory change',
          'the complete absence of baseline records',
        ],
        'inference',
        why,
      ],
      [
        'Which step would most directly test the objection?',
        [
          control,
          'publish only the largest gain',
          'eliminate all comparisons',
          'repeat the commission’s conclusion',
          'assume every change is permanent',
        ],
        'argument',
        'To address ' + clue + ', ' + control + '.',
      ],
      [
        'Why does the author mention ' + clue + '?',
        [
          'To question causal attribution',
          'To prove that no gain occurred',
          'To advocate eliminating the program',
          'To dismiss all records as invented',
          'To assign legal responsibility',
        ],
        'purpose',
        why,
      ],
      [
        'Select both statements supported by the passage.',
        [
          'The report compares two periods.',
          'The author questions what caused the gain.',
          'Every participating district improved.',
        ],
        'evidence',
        'The second sentence gives the comparison. The last qualifies the attribution.',
      ],
      [
        'Select the sentence that states the author’s final judgment.',
        sentences,
        'structure',
        'The closing contrast separates measurement from causal explanation.',
      ],
    ]
    items.forEach(([stem, texts, skill, explanation], j) =>
      bank.push(
        compose(group + '-' + j, 'comprehension', 'Verbal', skill, stem, explanation, 1 + (i % 3), {
          passage,
          group,
          interaction: {
            kind: j === 5 ? 'sentence' : j === 4 ? 'multi' : 'single',
            options:
              j === 5
                ? texts.map((text, k) => ({
                    id: 's' + k,
                    text,
                    why: explanation,
                    tempting: 'Distinguish background evidence from the final synthesis.',
                    trap: 'evidence_missed',
                  }))
                : opts(texts, explanation, i * 99 + j * 751, 'inference_overreach'),
          },
          answer: j === 5 ? ['s' + (texts.length - 1)] : j === 4 ? ['o0', 'o1'] : ['o0'],
          fast: 'Identify the claim, the evidence and the final qualification.',
        }),
      ),
    )
  }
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
