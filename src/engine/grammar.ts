import { display, shuffle, type Q } from '../domain'
import { classify, violations } from './audit'
import { canonical } from './canonical'

type Exercise = {
  prompt: string
  chunks: string[]
  why: string
  end?: '?'
  alternatives?: number[][]
}

type GrammarLesson = {
  topic: string
  rule: string
  error: string
  repair: string
  check: string
  cue?: RegExp
  exercises: Exercise[]
}

// Separate worked examples from the practice material. Each prompt fixes the
// intended meaning and opening. Alternatives index the same unsplit chunks.
export const grammarLessons: GrammarLesson[] = [
  {
    topic: 'Sentence order',
    rule: 'In a statement, put the subject before its verb. In a yes/no question, move the first auxiliary before the subject.',
    error: 'Did the editor approved it?',
    repair: 'Did the editor approve it?',
    check: 'If did carries the past tense, use the base form for the main verb.',
    exercises: [
      {
        prompt: 'Report who lent the telescope to Ravi. Put the recipient last.',
        chunks: ['The curator', 'lent', 'the telescope', 'to Ravi'],
        why: 'The curator is the subject, and the telescope is the direct object of “lent”. The phrase beginning with “to” names the recipient.',
      },
      {
        prompt: 'Ask whether the clerk mailed the permit.',
        chunks: ['Did', 'the clerk', 'mail', 'the permit'],
        end: '?',
        why: 'Did goes before the clerk, and mail takes no past ending.',
      },
    ],
  },
  {
    topic: 'Embedded questions',
    cue: /embedded|indirect question|whether|wonder|explained why|confirm that/i,
    rule: 'Inside a larger sentence, an indirect question normally keeps the subject before its verb or modal.',
    error: 'I wonder when will the doors open.',
    repair: 'I wonder when the doors will open.',
    check: 'Separate the introductory words from the inner question. Look for the inner subject.',
    exercises: [
      {
        prompt: 'Say you know where the key is.',
        chunks: ['I know', 'where', 'the spare key', 'is'],
        why: 'The key is the inner subject, so the verb “is” comes last.',
      },
      {
        prompt: 'Ask politely about when the shuttle will leave. Keep the departure time inside the request.',
        chunks: ['Can', 'you', 'tell me', 'when', 'the shuttle', 'will leave'],
        end: '?',
        why: 'Can comes first in the main question. Only the outer question uses inversion.',
      },
    ],
  },
  {
    topic: 'Tense',
    cue: /past perfect|past participle|present perfect|tense|had been|have recommended/i,
    rule: 'Use the past perfect for an earlier completed action viewed from a later past event. Use the present perfect to link past activity to now.',
    error: 'By the time I arrived, the train had leave.',
    repair: 'By the time I arrived, the train had left.',
    check: 'Mark the reference time, then pair have, has or had with a past participle.',
    exercises: [
      {
        prompt: 'Report a discovery made before the inspection. End with the inspection time.',
        chunks: ['The crew', 'had', 'found', 'the leak', 'before the inspection'],
        why: 'Had found marks the discovery as complete at that later past point.',
      },
      {
        prompt:
          'Report what the team has completed up to now. Keep the object directly after the participle.',
        chunks: ['The researchers', 'have', 'already', 'published', 'two maps'],
        alternatives: [
          [0, 2, 1, 3, 4],
          [0, 1, 3, 4, 2],
        ],
        why: 'Have published connects the work to now. Already can follow have, precede it for emphasis or come at the end.',
      },
    ],
  },
  {
    topic: 'Agreement',
    cue: /agreement|singular|plural/i,
    rule: 'The head of the subject controls verb number. A noun inside an of phrase can be closer to the verb and have a different number.',
    error: 'The list of changes are short.',
    repair: 'The list of changes is short.',
    check: 'Hide the of phrase and read the subject with the verb.',
    exercises: [
      {
        prompt: 'State that one box is missing. Identify its contents directly after box.',
        chunks: ['The box', 'of slides', 'is', 'missing'],
        why: 'One box is missing. The phrase “of slides” tells us what was inside it.',
      },
      {
        prompt:
          'Contrast the intact pages of an atlas with its loose binding. Place “of the atlas” immediately after “The pages”.',
        chunks: ['The pages', 'of the atlas', 'are', 'intact, but the binding', 'is', 'loose'],
        why: 'Pages takes are. The second subject, binding, takes is.',
      },
    ],
  },
  {
    topic: 'Articles',
    cue: /article|determiner|made a plan/i,
    rule: 'Choose a or an by the sound that follows. Use the when the reader can identify the specific person or thing.',
    error: 'She gave an useful example.',
    repair: 'She gave a useful example.',
    check: 'Say the next word aloud. Useful starts with the consonant sound in yes.',
    exercises: [
      {
        prompt: 'Introduce one unusual map and then one useful guide, both for the first time.',
        chunks: ['We found', 'an', 'unusual map', 'and', 'a', 'useful guide'],
        why: 'Unusual starts with a vowel sound. Useful starts with a consonant sound.',
      },
      {
        prompt: 'Introduce a device, then refer back to that same device.',
        chunks: ['Mina borrowed', 'a', 'recorder and returned', 'the', 'recorder'],
        why: 'A introduces an unspecified recorder. The identifies that same recorder on second mention.',
      },
    ],
  },
  {
    topic: 'Prepositions',
    cue: /preposition/i,
    rule: 'Learn prepositions with the expressions they complete. In time phrases, at often introduces a clock time and on introduces a day.',
    error: 'The talk starts on noon.',
    repair: 'The talk starts at noon.',
    check: 'Identify what each phrase adds, such as a clock time, a day or the object of a verb.',
    exercises: [
      {
        prompt: 'Give the start time and day after the verb, in either order.',
        chunks: ['The lecture', 'starts', 'at', 'nine', 'on', 'Tuesday'],
        alternatives: [[0, 1, 4, 5, 2, 3]],
        why: 'At pairs with nine and on pairs with Tuesday. Either complete time phrase can come first after starts.',
      },
      {
        prompt: 'Describe the funding source that our project depends on. Keep the source last.',
        chunks: ['Our project', 'depends', 'on', 'a grant', 'from the museum'],
        why: 'Depends on names a requirement. From the museum identifies where the grant comes from.',
      },
    ],
  },
  {
    topic: 'Relative clauses',
    cue: /relative clause|antecedent|who received/i,
    rule: 'Put an identifying relative clause beside its noun. If who or which is the subject of that clause, it can lead straight into a verb.',
    error: 'The artist who she won teaches here.',
    repair: 'The artist who won teaches here.',
    check:
      'Read the main sentence without the relative clause. Then check who performs the action inside the clause.',
    exercises: [
      {
        prompt: 'Use a relative clause to identify the guide by her knowledge of the route.',
        chunks: ['The guide', 'who', 'knew the route', 'led the group'],
        why: 'Who knew the route identifies the guide. Led the group completes the main statement.',
      },
      {
        prompt: 'Identify the samples by what the lab froze. State that those samples survived.',
        chunks: ['The samples', 'that', 'the lab', 'froze', 'survived'],
        why: 'The lab performs the freezing. That represents its object. Survived is the main verb.',
      },
    ],
  },
  {
    topic: 'Conditionals',
    cue: /condition|if we get permission|unless/i,
    rule: 'For a real future possibility, pair a present-tense if clause with a future result. For an imagined past, use if plus past perfect and would have plus a participle.',
    error: 'If the road will reopen, we will leave.',
    repair: 'If the road reopens, we will leave.',
    check:
      'Decide whether the outcome is still possible or whether the speaker is imagining a different past.',
    exercises: [
      {
        prompt: 'Give a possible future result of improved weather.',
        chunks: ['If the fog', 'lifts,', 'the ferry', 'will', 'depart'],
        why: 'Lifts describes the future condition in the present tense. Will depart gives the possible result.',
      },
      {
        prompt: 'Imagine a different past. The alarm failed, so we missed the train.',
        chunks: ['If the alarm', 'had', 'rung,', 'we', 'would have', 'caught the train'],
        why: 'Had rung imagines an earlier change. Would have caught describes the unrealized result.',
      },
    ],
  },
  {
    topic: 'Modifiers',
    cue: /modifier|still|please|place not|for us/i,
    rule: 'Place a modifier where its target is clear. Some adverbs can move while preserving the basic claim.',
    error: 'Walking home, the rain soaked Jo.',
    repair: 'Walking home, Jo got soaked by the rain.',
    check: 'Ask who is doing the introductory action, or which action the adverb describes.',
    exercises: [
      {
        prompt: 'Make the hikers the people who are climbing and who see the lake.',
        chunks: ['Climbing', 'the ridge,', 'the hikers', 'saw', 'the lake'],
        why: 'The hikers immediately follow the opening phrase, so they are the ones climbing.',
      },
      {
        prompt: 'Describe how the archivist handled the seal. Keep the action and its short object together.',
        chunks: ['The archivist', 'carefully', 'removed', 'the seal'],
        alternatives: [[0, 2, 3, 1]],
        why: 'Carefully describes removed. It can precede the verb or follow the whole verb phrase.',
      },
    ],
  },
  {
    topic: 'Conjunctions',
    cue: /conjunction|although|because|whereas/i,
    rule: 'Conjunctions express relationships. Because gives a reason, although signals a contrast, and and can join parallel actions.',
    error: 'Although the room was small, but we stayed.',
    repair: 'Although the room was small, we stayed.',
    check: 'Decide which clause gives the contrast or cause. One contrast marker is enough here.',
    exercises: [
      {
        prompt: 'Make the low cost the surprising contrast and the accuracy the main claim.',
        chunks: ['Although', 'the sensor', 'was inexpensive,', 'it', 'was accurate'],
        why: 'Although introduces the concession. The main clause can stand alone as “It was accurate.”',
      },
      {
        prompt: 'Describe two independent tasks the team performed, in either order.',
        chunks: ['The team', 'checked the labels', 'and', 'weighed the parcels'],
        alternatives: [[0, 3, 2, 1]],
        why: 'And links two past-tense actions with one shared subject. The prompt gives no time sequence.',
      },
    ],
  },
  {
    topic: 'Academic sentence structure',
    cue: /anticipatory|linking verb|content clause|confirmed that|important that|seems likely/i,
    rule: 'A reporting clause can introduce a claim with that. Keep parallel elements in the same grammatical form and preserve any limits on the claim.',
    error: 'The survey measured cost and how accessible it was.',
    repair: 'The survey measured cost and accessibility.',
    check:
      'Match noun with noun or clause with clause. A grammatical sentence can still have uneven structure.',
    exercises: [
      {
        prompt: 'Report two dimensions measured by the study. Either dimension may come first.',
        chunks: ['The study', 'measured', 'accuracy', 'and', 'speed'],
        alternatives: [[0, 1, 4, 3, 2]],
        why: 'Accuracy and speed are parallel nouns. Both are objects of measured.',
      },
      {
        prompt:
          'Qualify the possible effect of shade on temperature. Keep the modal inside the reported claim.',
        chunks: ['The results', 'suggest', 'that', 'shade', 'may', 'reduce heat'],
        why: 'The reporting verb suggests a cautious interpretation. May limits the strength of the reported claim.',
      },
    ],
  },
  {
    topic: 'Commonly confused words',
    cue: /confused words|affect and effect/i,
    rule: 'Use the role and meaning of a word together. Affect usually means influence, while an effect is a result. Advice is a noun and advise is a verb.',
    error: 'The tutor gave me useful advise.',
    repair: 'The tutor gave me useful advice.',
    check: 'Look for a modal that needs a verb or an article that introduces a noun phrase.',
    exercises: [
      {
        prompt: 'Describe how light can influence sleep, then mention a lasting result for mood.',
        chunks: ['Light can', 'affect', 'sleep and have', 'a lasting', 'effect', 'on mood'],
        why: 'The modal “can” needs the verb “affect”, meaning influence. “A lasting” introduces the noun “effect”, meaning result.',
      },
      {
        prompt: 'Ask someone to recommend where you can get guidance.',
        chunks: ['Please', 'advise', 'me', 'where to find', 'reliable', 'advice'],
        why: 'Please introduces a request with the verb advise. Reliable describes the noun advice.',
      },
    ],
  },
]

export function grammarTopic(q?: Q) {
  const normalize = (s: string) => s.toLowerCase().replaceAll('_', ' ')
  const match = grammarLessons.find((l) =>
    [q?.topic, q?.quality?.template].some((t) => t && normalize(t) === normalize(l.topic)),
  )
  if (match) return match
  // An item may discuss more than one construction. Prefer the first explicit
  // cue in the teaching rule, then fall back to its template.
  const cues = [q?.fast, q?.quality?.template].join(' ')
  let first = Infinity
  let suggested = grammarLessons[0]
  for (const lesson of grammarLessons) {
    const index = lesson.cue ? cues.search(lesson.cue) : -1
    if (index >= 0 && index < first) {
      first = index
      suggested = lesson
    }
  }
  return suggested
}

export function grammarPractice(lesson: GrammarLesson) {
  return lesson.exercises.map(({ prompt, chunks, why, end = '.', alternatives = [] }, i) => {
    const id = 'grammar-' + lesson.topic.toLowerCase().replaceAll(' ', '-') + '-' + (i + 1)
    const tokens = chunks.map((text, j) => ({ id: 't' + j, text }))
    const answer = tokens.map((t) => t.id)
    const orders = [answer, ...alternatives.map((order) => order.map((j) => answer[j]))]
    const mix = shuffle(
      tokens,
      id.split('').reduce((s, c) => (s * 31 + c.charCodeAt(0)) | 0, 0),
    )
    if (mix[0].id === answer[0]) mix.reverse()
    const q: Q = {
      id,
      version: '1.0.0',
      exam: 'TOEFL',
      section: 'Writing',
      type: 'build_sentence',
      topic: lesson.topic,
      skill: 'sentence_order',
      lesson: 'sentence_order',
      stem: prompt + ' Use every chunk once. Begin with “' + chunks[0] + '”.',
      interaction: { kind: 'tokens', tokens: mix, orders, end },
      answer,
      target: 36,
      difficulty: i + 1,
      b: i - 1,
      slots: 1,
      fast: lesson.check,
      hints: [lesson.rule, lesson.check, why],
      explanation: lesson.rule + ' ' + why,
      source: 'Original PrepForge grammar practice',
      status: 'skill',
      fingerprint: id,
    }
    q.explanation += ' ' + orders.map((order) => display(q, order) + end).join(' Also valid — ')
    q.fingerprint = canonical(q)
    q.quality = classify(q, lesson.topic, violations(q, new Set(['sentence_order'])))
    q.quality.misconception = lesson.check
    return q
  })
}

// Only describe a mismatch shared by every remaining valid order.
export function orderFeedback(q: Q, value: string[]) {
  if (q.interaction.kind !== 'tokens') return
  let candidates = q.interaction.orders
  for (const [i, id] of value.entries()) {
    const matching = candidates.filter((order) => order[i] === id)
    if (!matching.length) {
      const next = [...new Set(candidates.map((order) => order[i]).filter(Boolean))]
      if (!next.length) return 'The sentence is complete before the extra chunk.'
      return (
        'Check position ' +
        (i + 1) +
        '. After the choices so far, try ' +
        next.map((x) => '“' + display(q, [x]) + '”').join(' or ') +
        '.'
      )
    }
    candidates = matching
  }
  if (!candidates.some((order) => order.length === value.length))
    return 'Use the remaining chunks to finish the sentence.'
}
