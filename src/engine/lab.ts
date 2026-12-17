import { type Q } from '../domain'
const scenarios = [
  [
    'Professor Chen',
    'Your annotated bibliography is due tonight, but an archive closed unexpectedly.',
    'Explain the impact',
    'Request a specific extension',
    'Offer evidence of progress',
    'Dear Professor Chen,\n\nThe archive closed before I could check the date of a key letter for tonight’s bibliography. Could I submit the final two entries by noon on Friday, after it reopens? I can send my other six entries tonight so you can see my progress.\n\nThank you for considering my request.\nSam',
  ],
  [
    'your classmate Jo',
    'Your seminar pair received conflicting instructions about how to present a survey.',
    'Describe the conflict',
    'Ask for clarification',
    'Propose how to share the work',
    'Hi Jo,\n\nThe slides ask for a chart, but the handout asks for a table. Did the instructor say which one we should use? I can prepare the data in both formats this afternoon. Could you draft the paragraph explaining the results while I do that?\n\nThanks,\nSam',
  ],
  [
    'the accessibility coordinator',
    'Your exam room assignment includes stairs, and you need step-free access.',
    'Identify the room and date',
    'Request an appropriate accommodation',
    'Ask how to confirm the change',
    'Dear Accessibility Team,\n\nMy exam on May 10 is scheduled in Room 204 of West Hall. The only route indicated on my notice includes stairs. Could you arrange a room with step-free access or direct me to a lift? Please let me know whether a revised room assignment will appear in the student portal.\n\nKind regards,\nSam',
  ],
  [
    'the graduate administrator',
    'Your appointment overlaps a required laboratory class.',
    'State the conflict',
    'Offer two alternatives',
    'Ask what documents to bring',
    'Dear Graduate Office,\n\nA required lab now overlaps my registration appointment on Monday at two. Could we meet on Tuesday morning or Wednesday after three instead? Please let me know which documents I should bring so that we can complete registration in one visit.\n\nBest wishes,\nSam',
  ],
  [
    'the internship manager',
    'A shared report is missing an appendix, and a client meeting is tomorrow.',
    'Identify the problem',
    'Explain why it matters',
    'Request assistance with a deadline',
    'Dear Ms Patel,\n\nThe copy of the quarterly report in our shared folder is missing Appendix B. The client wants to discuss the figures in that appendix tomorrow morning. Could you send me the final version by four today so I can check the slides?\n\nThank you,\nSam',
  ],
]
export const workshop: Q[] = scenarios.map(([to, situation, a, b, c, model], i) => ({
  id: 'workshop-email-' + i,
  version: '1',
  exam: 'TOEFL',
  section: 'Writing',
  type: 'email',
  difficulty: 2,
  b: 0,
  topic: 'Email',
  skill: 'register',
  stem: 'To ' + to + '\n' + situation + '\nWrite an email.\n• ' + [a, b, c].join('.\n• ') + '.',
  interaction: { kind: 'essay' },
  answer: [],
  slots: 1,
  lesson: 'register',
  target: 420,
  explanation:
    'Address ' +
    to +
    ' directly. ' +
    a +
    '. ' +
    b +
    '. ' +
    c +
    '. Read once from the recipient’s perspective and check that the next action is clear.',
  fast: 'Plan three sentences, one for each goal. Adapt the greeting to your relationship.',
  hints: ['Identify your reader.', a, b, c, model],
  rubric: ['Match the recipient’s register', a, b, c, 'Check sentence boundaries'],
  model,
  fingerprint: 'pf-original-mail-' + i,
  source: 'Original PrepForge language workshop',
  status: 'skill',
}))
export const planning: Record<string, string[]> = {
  issue: [
    'Identify what the task asks you to evaluate. Restate the claim and specify how far you agree.',
    'Choose two distinct reasons. For each, describe a case, explain the mechanism and connect it to the thesis.',
    'Give the strongest objection a fair hearing. Test a boundary case, refine your conclusion and check transitions.',
  ],
  email: [
    'Choose a greeting for this reader. State the situation clearly in one sentence.',
    'Match one line to each bullet. Add a courteous request with a practical next step.',
    'Read it as the recipient. Cut repeated apologies and check dates, pronouns and the sign-off.',
  ],
  discussion: [
    'Read the professor’s exact question. Name one point from a student you can build on.',
    'Take a position and add a new consequence. For example, “I agree about access, though evening hours also raise staffing costs.”',
    'Give a specific case and explain how it supports your conclusion. Remove any sentence that only repeats a post.',
  ],
  interview: [
    'Answer the question directly.',
    'Give one reason and a specific incident.',
    'Finish the example and tie it back to your answer.',
  ],
  repeat: [
    'Listen for phrase boundaries.',
    'Reconstruct the complete sequence, including function words.',
    'Compare a manual transcript after submitting, then repeat the difficult phrase.',
  ],
}
