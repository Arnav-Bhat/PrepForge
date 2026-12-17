import type { Q } from '../domain'

type Task = 'issue' | 'email' | 'discussion'
type Model = {
  prompt: string
  paragraphs: { text: string; note: string }[]
}

// These three prompts are public practice examples. Check their exposure state in writing.test.ts.
const models: Record<Task, Model> = {
  issue: {
    prompt: `Universities should give students credit for revising work after receiving detailed criticism, even if the final version is produced after the course ends.

Discuss the extent to which you agree. Explain how specific circumstances affect your position.`,
    paragraphs: [
      {
        text: 'A course grade makes a promise to its readers. Sometimes it says that a student can now do something difficult. Sometimes it says that the student was ready to do it by a particular date. I favor credit for revisions completed shortly after a course ends when the first promise is at stake. When another person has already had to rely on the second, a better paper in August cannot erase a failure in May.',
        note: 'The opening gives a decision rule. The next two examples test what the grade promises.',
      },
      {
        text: 'Consider a history seminar in which a student uses letters from three prosperous merchants to describe how an entire town experienced a famine. In her final comments the professor asks whose testimony is missing. The student returns to the archive, compares the letters with petitions for poor relief and rewrites her argument. She can now explain how a household might go hungry even while grain was available for sale. Finding the petitions and revising the claim demonstrate precisely the historical judgment the course set out to teach. If the comments arrive on the last day of class, denying credit for this discovery would make the timing of the professor’s feedback part of the student’s grade.',
        note: 'Notice what changed in the student’s reasoning. The last sentence connects that change to the deadline in the prompt.',
      },
      {
        text: 'Now imagine an engineering course in which each team must submit a load calculation before another team builds a footbridge model. An incorrect calculation forces the builders to spend their only workshop session checking the design. A corrected calculation a week later might demonstrate technical progress, but it does nothing to restore that session. Here the university has good reason to retain the original mark for delivering usable work on time, even if it awards separate credit for the corrected analysis.',
        note: 'The second case gives a real cost of delay and explains why some credit could still be fair.',
      },
      {
        text: 'Even in the history seminar, critics might object that an open invitation to revise favors students who can afford a summer without paid work. That objection changes how I would offer credit. I would release comments before the term ends, reserve class time for revision and allow everyone the same short extension. A student seeking extra credit would submit the original work alongside a brief explanation of each important change. This would also help the instructor distinguish independent judgment from a mechanical list of edits.',
        note: 'The objection applies even to the favorable case. Each proposed safeguard answers a specific concern.',
      },
      {
        text: 'Universities should therefore ask instructors to identify which deadlines are themselves part of the skill being assessed. For the rest, a limited opportunity to revise would make the final grade a more accurate account of what the student learned.',
        note: 'The conclusion turns the distinction into a policy an instructor could apply.',
      },
    ],
  },
  email: {
    prompt: `To the archivist · Subject — archive visit
You were asked to present a reader card. Unfortunately, your reader card expired last week.
Write an email to the archivist.
• Explain the difficulty.
• Ask if you may request a digital copy.
• Suggest how to confirm the arrangement.`,
    paragraphs: [
      {
        text: 'Dear Archivist,\n\nI am scheduled to visit the archive on Thursday to consult the 1920 town register. I just noticed that my reader card expired last week, so I cannot present a valid card at the desk.',
        note: 'The greeting suits the recipient. The date and document help the archivist identify the booking before reading about the problem.',
      },
      {
        text: 'May I request a digital copy of the register instead? I can send the catalogue number and my renewal receipt today if that would help.',
        note: '“May I” asks permission without assuming that access is guaranteed. The offer makes the request easier to process.',
      },
      {
        text: 'Could you confirm by email whether a copy is available and whether I should cancel my visit? Thank you for your help.\n\nBest regards,\nSam',
        note: 'A specific channel and two short questions make the next step clear. A classmate might prefer a less formal closing.',
      },
    ],
  },
  discussion: {
    prompt: `Professor — What evidence should we require before making a program for library fine amnesty permanent?
Mira — I would track changes in late books returned for a year.
Lee — I would first investigate the impact on lost revenue.
Recommend a test and explain how you would interpret its result. Build on one of the posts. Aim for at least 100 words.`,
    paragraphs: [
      {
        text: 'Mira’s year of observation would capture seasonal changes, but I would add a comparison group. A publicity campaign alone might bring overdue books back. I would randomly assign half the branches to waive fines for a year and give all branches the same publicity about returning books.',
        note: 'Identify the value of a peer’s idea before introducing a competing explanation. The comparison is the writer’s own contribution.',
      },
      {
        text: 'Suppose the share of overdue books returned within a month rose by ten percentage points at branches with amnesty and by nine at the other branches. I would hesitate to make amnesty permanent on that evidence. The extra point might be chance. If the gap were large and consistent across branches, I would compare the cost of replacing the extra books recovered with the fine revenue Lee worries about losing. Savings above that loss would make a persuasive case for keeping the policy.',
        note: 'The numbers illustrate a hypothetical result. The writer interprets both a small difference and a larger one, then answers Lee’s concern.',
      },
    ],
  },
}

type Cue = [criterion: string, pattern: RegExp, strength: string, action: string]
const opinion: Cue = [
  'Position',
  /\b(?:I (?:would|favor|support|oppose|agree|disagree|think|believe|recommend)|should|ought to)\b/i,
  'A reader can look here for your position.',
  'State your answer to the question in one sentence and specify when it holds.',
]
const reason: Cue = [
  'Reasoning',
  /\b(?:because|therefore|as a result|this means|consequently|which means|so that)\b/i,
  'This signals a link between ideas. Check that the cause explains the outcome.',
  'After your claim, explain how one choice leads to a specific consequence.',
]
const example: Cue = [
  'Development',
  /\b(?:for (?:example|instance)|suppose|imagine|consider|such as)\b/i,
  'This introduces a possible illustration. Check what it proves.',
  'Describe one concrete case and explain how its outcome supports your position.',
]
const contrast: Cue = [
  'Qualification',
  /\b(?:although|even if|unless|however|but|yet|whereas|on the other hand)\b/i,
  'A contrast here can help define the limits of your claim.',
  'Give the strongest objection and explain whether it changes your conclusion.',
]

const guidance = {
  issue: {
    cues: [opinion, reason, example, contrast],
    review: [
      'Match the scope of your thesis to the exact claim and the directions.',
      'Give each paragraph one job. Check the link between its final sentence and the thesis.',
      'Replace a broad noun with the specific group or outcome you mean.',
    ],
    follow:
      'Rewrite your argument for the strongest opposing reader. Keep one example and explain why that reader might interpret it differently.',
  },
  discussion: {
    cues: [
      opinion,
      [
        'Engagement',
        /\b(?:Mira|Lee|classmate|building on|as .{1,25} (?:argues|suggests|points out))\b/i,
        'This may connect your contribution to a classmate’s. Verify that you represent the idea fairly.',
        'Paraphrase a classmate’s point, then add a reason or consequence the classmate did not mention.',
      ],
      example,
      reason,
      contrast,
    ],
    review: [
      'Check that your contribution answers the professor’s specific question.',
      'Underline the new idea you add. Cut any repetition of a classmate’s post.',
      'Check that a reader can follow the link from your example to your conclusion.',
    ],
    follow:
      'Answer the same professor from another angle. Acknowledge a strength of the other post, then respectfully challenge one assumption with a new example.',
  },
  email: {
    cues: [
      [
        'Recipient',
        /^\s*(?:Dear|Hello|Hi|Good (?:morning|afternoon|evening))\b/i,
        'A greeting addresses your reader. Check the title against the recipient’s role.',
        'Choose a greeting suitable for this recipient. Use a title when a formal relationship calls for one.',
      ],
      [
        'Courtesy',
        /\b(?:please|could you|would you|may I|would it|thank you|thanks|appreciate|I[’']m sorry|I apologize)\b/i,
        'This is a courtesy cue. Read the rest of the sentence for tone.',
        'Choose a courteous request, apology or expression of thanks that fits the purpose.',
      ],
      [
        'Closing',
        /^(?:best(?: wishes| regards)?|regards|sincerely|kind regards|many thanks|thank you|thanks)[,.!]?\s*$/im,
        'A sign-off helps mark the end of the message.',
        'Finish with a short closing suited to the relationship and sign your name.',
      ],
    ],
    review: [
      'Match each requested goal to a sentence in your email. Add any missing detail.',
      'Put the reason for writing near the start. Cut background the recipient already knows.',
      'Read the message as the recipient. Check what you need to do or reply to next.',
    ],
    follow:
      'A classmate agreed to help with a group presentation but can no longer meet in person. Acknowledge the change, propose a fair way to divide the work and ask when you can check progress. Adapt the greeting and closing to a peer.',
  },
} satisfies Record<Task, { cues: Cue[]; review: string[]; follow: string }>

type Observation = { criterion: string; excerpt: string; explanation: string }
type Edit = Observation & { alternative: string }

function suggestEdits(text: string, task: Task) {
  const edits: Edit[] = []
  function suggest(
    criterion: string,
    pattern: RegExp,
    replacement: string | ((s: string) => string),
    explanation: string,
  ) {
    const excerpt = text.match(pattern)?.[0]
    if (!excerpt) return
    let alternative =
      typeof replacement === 'function' ? replacement(excerpt) : excerpt.replace(pattern, replacement)
    if (/^[A-Z]/.test(excerpt)) alternative = alternative[0].toUpperCase() + alternative.slice(1)
    edits.push({ criterion, excerpt, explanation, alternative })
  }
  if (task === 'email') {
    suggest(
      'Register',
      /(?:^|(?<=[.!?]\s))(?:Give|Send|Tell) me\b[^.!?\n]{0,140}[.!]/im,
      (s) => 'Could you please ' + s[0].toLowerCase() + s.slice(1, -1) + '?',
      'A direct command can sound abrupt to a busy recipient. Use a question to give them room to respond.',
    )
    suggest(
      'Tone',
      /(?:^|(?<=[.!?]\s))you (?:must|need to) (?!not\b)[^.!?\n]{1,140}[.!]/im,
      (s) => s.slice(0, -1).replace(/^you (?:must|need to)/i, 'Would you be able to') + '?',
      'If this is a request, phrasing it as an obligation can sound demanding. Keep the original if you are explaining a real requirement.',
    )
  }
  suggest(
    'Agreement',
    /\b(he|she|it) (?:do not|don[’']t)\b/i,
    '$1 does not',
    'In standard written English a singular third-person subject takes “does” before “not”.',
  )
  suggest(
    'Verb form',
    /\b(would|could|should|might) of (been|done|made|gone|seen|taken|given|helped|worked)\b/i,
    '$1 have $2',
    'A modal takes “have” before a past participle. “Of” can sound similar in speech.',
  )
  suggest(
    'Repetition',
    /\b(the|a|an|of|to|and|in|for)\s+\1\b/i,
    '$1',
    'This short word occurs twice in a row. Remove one copy if the repetition was accidental.',
  )
  suggest(
    'Conciseness',
    /\b(?:in order to|due to the fact that)\b/i,
    (s) => (/^in/i.test(s) ? 'to' : 'because'),
    'A shorter connector often makes the relationship easier to follow.',
  )
  suggest(
    'Punctuation',
    /[!?]{2,}/,
    (s) => (s.includes('?') ? '?' : '.'),
    'Repeated punctuation can suggest impatience or exaggeration. Choose a single mark that fits your meaning.',
  )
  return edits
}

export function evaluateWriting(q: Q, response: string) {
  const task = q.type
  if (q.interaction.kind !== 'essay' || (task !== 'issue' && task !== 'discussion' && task !== 'email'))
    return
  const text = response.trim()
  const { cues, review, follow } = guidance[task]
  const strengths: Observation[] = []
  const checks: string[] = []
  const words = text.match(/\S+/g)?.length ?? 0
  const sentences = Array.from(new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text), (s) =>
    s.segment.trim(),
  ).filter((s) => /[\p{L}\p{N}]/u.test(s))
  const paragraphs = text.split(/\r?\n\s*\r?\n/).filter(Boolean).length
  const edits = suggestEdits(text, task)
  for (const [criterion, pattern, explanation, action] of cues) {
    const match = pattern.exec(text)
    if (!match) {
      checks.push(action)
      continue
    }
    const excerpt = text.slice(Math.max(0, match.index - 35), match.index + match[0].length + 55).trim()
    strengths.push({ criterion, excerpt, explanation })
  }
  const long = sentences.find((s) => (s.match(/\S+/g)?.length ?? 0) > 35)
  const concerns: Observation[] = []
  if (long)
    concerns.push({
      criterion: 'Clarity',
      excerpt: long.slice(0, 160),
      explanation:
        'This sentence exceeds 35 words. If it contains two different claims, split it where the second begins.',
    })
  if (task === 'issue' && paragraphs === 1 && sentences.length >= 4)
    concerns.push({
      criterion: 'Organization',
      excerpt: sentences[0].slice(0, 120),
      explanation:
        'No blank line separates the opening from the rest. Check whether a new paragraph would help readers find the first supporting example.',
    })
  const priorities = [
    ...(task === 'email' ? [review[0]] : []),
    ...checks.slice(0, 1),
    ...edits.map(
      (e) =>
        'Review “' +
        e.excerpt +
        '” for ' +
        e.criterion.toLowerCase() +
        '. Try the alternative and check that it preserves your meaning.',
    ),
    ...concerns.map((c) => c.explanation),
    ...checks.slice(1),
    ...review,
  ]
  const model = models[task]
  return {
    method: 'Offline writing review',
    measurements: { words, sentences: sentences.length, paragraphs },
    strengths,
    checks,
    concerns,
    edits,
    actions: [...new Set(priorities)].slice(0, 3),
    follow,
    model,
    samePrompt: model.prompt === q.stem.trim().replaceAll('\r\n', '\n'),
    limits:
      'These rules can miss paraphrases or flag valid English. Check relevance, reasoning, vocabulary and tone with the manual rubric. Counts and wording cues cannot establish quality or predict an exam score. Optional AI feedback is separate.',
  }
}
