import { display, label, type Q } from '../domain'

function solution(q: Q) {
  if (q.model) return [q.explanation, q.model].join('\n')
  if (q.interaction.kind === 'words' || q.interaction.kind === 'tokens') return q.explanation
  return [display(q, q.answer), q.explanation].join('\n')
}
const brief = (text: string, n = 8) => text.trim().split(/\s+/).slice(0, n).join(' ')
const actions: Record<string, string> = {
  main_idea:
    'Write a one-line summary of the opening problem. Add how the author resolves or qualifies it at the end.',
  inference:
    'Write down a fact you could quote. Remove any cause or generalization the writer did not supply.',
  argument: 'List the two explanations. Write a prediction that would fit one better than the other.',
  purpose:
    'Paraphrase the preceding claim. Decide whether the next sentence illustrates, challenges or justifies it.',
  evidence:
    'Draw two boxes for evidence. Put a different phrase from the passage in each before selecting both claims.',
  structure:
    'Turn the requested function into a verb. Match that verb to what each sentence does in the paragraph.',
  academic:
    'Give the study a two-column outline. Put the proposed explanation on the left and the evidence or limitation on the right.',
  daily:
    'Write the original instruction and any later change on separate lines. Mark which line applies to the person in the question.',
  talk: 'Sketch the main claim and one supporting example. Mark the point at which the speaker qualifies the claim.',
  announcement:
    'Write the change and its consequence on separate lines. Check which one the question asks for.',
  conversation:
    'Draw a column for each speaker. Record the final agreement separately from earlier suggestions.',
}

/** Only the final stage contains the solution. Build the earlier stages from
 * the stimulus and task, never from a correct option or a token permutation. */
export function hints(q: Q): string[] {
  if (q.section === 'Quant' && q.hints.length === 5) return [...q.hints]
  if (q.type === 'issue' && q.hints.length === 5) return [...q.hints.slice(0, 4), solution(q)]
  const task = q.interaction
  const audio = q.audio?.turns.join(' ') || ''
  const finish = (concept: string, clue: string, strategy: string, first: string) => [
    concept,
    clue,
    strategy,
    first,
    solution(q),
  ]
  if (q.type === 'equivalence' || q.type === 'completion') {
    const pair = q.type === 'equivalence'
    const clue = q.hints[1]?.match(/“([^”]+)”/)?.[1]
    const fragment = clue && q.stem.includes(clue) ? clue : brief(q.stem.split('___')[0])
    const pivot = q.stem.match(
      /\b(although|despite|but|rather than|however|yet|instead|because|since|given that|even though|whereas|for all)\b/i,
    )?.[0]
    return finish(
      pair
        ? 'Two words must leave the sentence with the same meaning.'
        : 'Each blank must fit both the grammar and the logic of the complete sentence.',
      'Look closely at “' + fragment + '”. Does it support or contradict the claim around the blank?',
      pair
        ? 'Predict a meaning before you compare pairs. Substitute the words separately.'
        : 'Start with the strongest constraint, then carry that meaning into any remaining gaps.',
      pivot
        ? 'Underline “' +
            pivot +
            '”. Paraphrase the ideas on each side and mark whether they agree or diverge.'
        : 'Restate “' +
            fragment +
            '” as a short description. Try a plain word of your own before inspecting the choices.',
    )
  }
  if (task.kind === 'words') {
    const left = q.stem.split('___')[0].trim().split(/\s+/).slice(-4).join(' ')
    return finish(
      'Use word formation and meaning together.',
      'Read the intact opening first. The first gap follows “' + left + '”.',
      'Determine the part of speech on each side of the gap. Then check the prefix, agreement and suffix length.',
      'Keep “' +
        task.prefixes[0] +
        '” fixed and count ' +
        q.answer[0].length +
        ' missing letters. Try a completion aloud in the whole clause.',
    )
  }
  if (task.kind === 'tokens') {
    const start = q.stem.match(/Begin with “([^”]+)”/)?.[1]
    return finish(
      'Build a complete clause from chunks without changing any words.',
      'The punctuation “' + task.end + '” tells you whether to form a question or a statement.',
      q.fast,
      (start ? 'Place “' + start + '” first. ' : 'Locate the subject. ') +
        'Find the finite verb and decide where the subject belongs relative to it.',
    )
  }
  if (q.type === 'response') {
    return finish(
      'Identify the speaker’s intention.',
      'Notice the opening “' + brief(audio, 3) + '”.',
      'Classify the utterance as a question, request, offer or comment. A repeated sound alone is weak evidence.',
      'Complete “The speaker wants me to …” in your own words. Eliminate a reply that addresses a different request.',
    )
  }
  if (q.type === 'repeat') {
    const size = audio.trim().split(/\s+/).length
    return finish(
      'Repeat the exact wording in short meaning groups.',
      'Listen for ' + size + ' words, including short articles and prepositions.',
      'Hold the verb and its complement together. Rehearse the ending before you speak.',
      'Anchor the first phrase with “' +
        brief(audio, 1) +
        '”. Recall the following words in their original order.',
    )
  }
  if (q.type === 'interview') {
    return finish(
      'Organize a spoken response around one direct answer.',
      'Listen for the request in “' + brief(audio) + '…”.',
      'Choose one reason and illustrate it with a specific incident.',
      'Say a one-sentence answer to yourself first. Then add who was involved and what happened.',
    )
  }
  if (task.kind === 'essay') {
    const email = q.type === 'email'
    return finish(
      email
        ? 'Write for a specific recipient and purpose.'
        : 'Develop an argument that adds something to the prompt.',
      'Read “' + brief(q.stem.split('\n')[0], 14) + '” and identify the decision or concern.',
      email
        ? 'Plan one sentence per requested action and check your tone.'
        : 'State your view and test it against a possible objection.',
      email
        ? 'Draft the opening in a courteous tone. Start with this goal — ' +
            (q.stem.split('•')[1]?.trim() || q.rubric?.[1] || 'Explain your situation.')
        : 'Complete “My view is … because …” and list one example that illustrates that reason.',
    )
  }
  const cue = q.explanation.match(/^“([^”]+)”/)?.[1]
  const source = q.passage || audio
  const pos = cue ? source.indexOf(cue) : -1
  const region = pos < source.length / 3 ? 'opening' : pos < (source.length * 2) / 3 ? 'middle' : 'closing'
  const clue =
    pos >= 0 && task.kind !== 'sentence'
      ? 'Revisit the ' + region + ' part of the ' + (audio ? 'recording' : 'passage') + '.'
      : 'Trace how the author moves from one idea to the next.'
  return finish(
    label(q.skill) + ' · distinguish the claim from the evidence.',
    clue + ' Focus on “' + brief(q.stem) + '”.',
    q.section === 'Quant' ? 'Write the given quantities with their units.' : q.fast,
    actions[q.skill] || 'Restate the task in your own words before comparing possible answers.',
  )
}
