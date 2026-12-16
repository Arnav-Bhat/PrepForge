import { type Opt, shuffle } from '../src/domain'
import { compose } from './semantic'

export const level = (i: number) => (i % 3) + 1
export const slot = (i: number, split: number) => ({
  index: i < split ? i % 25 : 25 + ((i - split) % 15),
  cycle: i < split ? Math.floor(i / 25) : Math.floor((i - split) / 15),
})
export const clip = (id: string, ...turns: string[]) => ({
  id,
  turns,
  rate: 1,
  voices: turns.map((_, i) => (i % 2 ? 'Student' : 'Staff')),
  seconds: Math.ceil(turns.join(' ').split(/\s+/).length / 2.4),
})
export const capital = (s: string) => s[0].toUpperCase() + s.slice(1)
type Foil = [text: string, rationale: string, trap?: Opt['trap']]
export type Check = [
  prompt: string,
  correct: string,
  cue: string,
  reasoning: string,
  foils: [Foil, Foil, Foil],
  strategy: string,
]

// Every key cites an actual span in the audio or passage. Keep rationales attached
// to options across shuffles, with no fixed correct ID visible in form controls.
export function testlet(
  type: 'daily' | 'academic' | 'conversation' | 'announcement' | 'talk' | 'response',
  i: number,
  source: string[],
  questions: Check[],
) {
  const group = type + i,
    passage = source.join(' '),
    listen = !['daily', 'academic'].includes(type),
    single = type === 'response'
  return questions.map(([stem, correct, cue, reasoning, foils, fast], j) => {
    if (!cue || !passage.includes(cue)) throw Error(group + '-' + j + ' lacks evidence: ' + cue)
    const evidence = '“' + cue + '”'
    const choices: Foil[] = [[correct, reasoning], ...foils]
    const options = shuffle(choices, 4327 + i * 7151 + j * 419 + type.length).map(
      ([text, rationale, trap], n) => ({
        id: 'o' + n,
        text,
        trap: trap ?? (listen ? ('listening_lapse' as const) : ('detail_missed' as const)),
        why: rationale + ' The cue is ' + evidence + '.',
        tempting: text === correct ? reasoning : 'Check “' + text + '” against ' + evidence + '. ' + fast,
      }),
    )
    return compose(
      single ? group : group + '-' + j,
      type,
      listen ? 'Listening' : 'Reading',
      single ? 'intention' : type,
      stem,
      evidence + ' ' + reasoning + ' Answer — ' + correct,
      level(i),
      {
        interaction: { kind: 'single', options },
        answer: [options.find((o) => o.text === correct)!.id],
        group: single ? undefined : group,
        ...(listen ? { audio: clip(single ? 'short' + i : group, ...source) } : { passage }),
        target: single ? 20 : listen ? 34 : 60,
        fast,
      },
    )
  })
}
