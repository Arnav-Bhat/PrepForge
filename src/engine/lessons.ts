import type { Exam, Guide, Q } from '../domain'
import { ordinary, requires, related, levelOf } from './skills'

type Strategy = {
  exam: Exam
  lesson: string
  title: string
  use: string
  method: string
  example: string
  misuse: string
  limit: string
}
function strategy(exam: Exam) {
  return (
    lesson: string,
    title: string,
    use: string,
    method: string,
    example: string,
    misuse: string,
    limit: string,
  ): Strategy => ({ exam, lesson, title, use, method, example, misuse, limit })
}
const gre = strategy('GRE'),
  toefl = strategy('TOEFL')
export const strategies = [
  gre(
    'linear',
    'Backsolve from the choices',
    'Choices give possible values for one unknown.',
    'Insert a middle choice and compare the output to the target.',
    'For 3x + 2 = 23, testing 6 gives 20. The output increases with x, so try 7. It gives 23.',
    'Testing the answer as a different variable changes the equation.',
    'Only discard a whole side of the list after proving the output changes in one direction.',
  ),
  gre(
    'ratio',
    'Pick valid numbers',
    'Only proportions matter and the starting amount is unspecified.',
    'Choose a convenient total that satisfies every condition.',
    'For a 2 to 3 split, choose 50. Shares are 20 and 30, so the smaller share is 40%.',
    'Choosing 12 indivisible objects would force fractional shares.',
    'A single example cannot prove a relationship that could depend on scale.',
  ),
  gre(
    'estimate',
    'Estimate with bounds',
    'Choices are widely spaced.',
    'Bracket the answer between two easy products.',
    '19.8 × 51 lies between 19 × 50 and 20 × 52. Of 800, 1010 and 1250 only 1010 fits.',
    'Rounding both factors up can bias an estimate.',
    'If two choices remain inside the bounds, refine or compute exactly.',
  ),
  gre(
    'inequalities',
    'Eliminate by constraints',
    'The prompt gives a sign, interval or integrality requirement.',
    'Remove each option that breaks a necessary condition.',
    'A positive odd integer below 8 cannot be −3, 4 or 9. Test any remaining odd candidates.',
    'A surviving candidate may still fail another constraint.',
    'Check the original equation if more than one value survives.',
  ),
  gre(
    'comparison',
    'Find a QC counterexample',
    'A comparison permits multiple values of a variable.',
    'Seek two allowed values giving different relations.',
    'For x > 0, compare x² and x. At 1/2 the square is smaller. At 2 it is larger. The relation varies.',
    'Testing only positive integers misses fractions.',
    'Agreement at a few points never proves a universal inequality.',
  ),
  gre(
    'coordinates',
    'Ignore irrelevant information',
    'A question asks for one coordinate or one component.',
    'Write only the inputs used by its formula.',
    'For endpoints (2, 9) and (8, −5), the horizontal midpoint is (2 + 8)/2 = 5.',
    'Dropping the second coordinates when finding distance would change the task.',
    'Check whether another constraint links the components.',
  ),
  gre(
    'systems',
    'Eliminate efficiently',
    'Two equations share a term.',
    'Subtract like terms before isolating either unknown.',
    'From 4x + y = 17 subtract x + y = 8. Thus 3x = 9 and x = 3.',
    'Subtracting only one side breaks equality.',
    'If every variable cancels, check whether there are zero or infinitely many solutions.',
  ),
  gre(
    'change',
    'Allocate section time',
    'Several questions share one running clock.',
    'Divide remaining time by remaining questions and leave room for checks.',
    'With nine minutes and six items, reserve one minute. The other eight minutes allow about 80 seconds per item.',
    'Spending exactly the average on every item wastes time on short tasks.',
    'Use this as a checkpoint and follow the actual section clock.',
  ),
  gre(
    'quadratic',
    'Decide when to skip',
    'A first approach stalls and return navigation is available.',
    'Mark the item, keep one useful intermediate line and move on.',
    'If factor pairs stall for x² − 8x + 11 = 0, jot down (x − 4)² = 5 and return for the roots.',
    'Continuing a fruitless search after two failed attempts costs time elsewhere.',
    'Return before leaving the section. In one-way tasks choose your best supported answer now.',
  ),
  gre(
    'contrast',
    'Read contrast indicators',
    'A sentence pivots on although, yet or despite.',
    'Predict the expected result, then identify what reverses it.',
    '“Although the route was longer, it was ___.” A reference to lighter traffic supports faster.',
    'Flipping a negative twice can erase the intended contrast.',
    'The pivot may contrast two ideas without requiring literal antonyms.',
  ),
  gre(
    'blank_logic',
    'Trace sentence logic',
    'Several blanks depend on one another.',
    'Anchor the most constrained blank and reread the entire claim.',
    '“The memo was ___, yet its conclusion was ___.” Two pages of hedges suggest tentative, while a firm order supports decisive.',
    'Choosing each word in isolation can reverse the connection.',
    'When several pairs cohere, look for a more precise clue before committing.',
  ),
  gre(
    'structure',
    'Map a passage',
    'The writer reports a claim, then evaluates it.',
    'Assign each paragraph a short role label.',
    'One paragraph describes an accepted theory. A second introduces a failed prediction. The second challenges the first.',
    'Copying names and dates can hide the logical link.',
    'A map locates evidence. Verify the exact sentence for detail questions.',
  ),
  gre(
    'evidence',
    'Eliminate by evidence',
    'Several answers sound plausible after reading.',
    'Underline the claim that needs the strongest support and locate its evidence.',
    '“Some sites improved” supports improvement at one or more sites. Reject “every site improved” without further evidence.',
    'Familiar wording can conceal a stronger quantifier.',
    'For an inference, support may span multiple sentences.',
  ),
  gre(
    'pairing',
    'Read vocabulary in context',
    'Two choices must produce equivalent meanings.',
    'Predict the intended sense before comparing the choices.',
    '“The remark was so ___ that half the audience missed its point.” Subtle and understated preserve the idea of restraint.',
    'Selecting synonyms without reading the sentence can give two equally poor fits.',
    'Both words must preserve the claim and tone in this sentence.',
  ),
  gre(
    'issue_writing',
    'Develop an essay argument',
    'A recommendation depends on circumstances.',
    'Connect a claim to a mechanism and then test a limiting case.',
    'Flexible deadlines can improve drafts by allowing feedback. A team handoff can still justify a firm deadline because others depend on it.',
    'Examples alone leave the mechanism unexplained.',
    'Qualify the position without losing a clear answer to the prompt.',
  ),
  toefl(
    'daily',
    'Read for purpose',
    'A message includes several logistical details.',
    'Identify who should do what and by when.',
    '“The studio is closing early. Move your equipment by noon.” The requested action is removing equipment.',
    'The reason for writing may differ from the action requested.',
    'Check the final lines for exceptions and revised arrangements.',
  ),
  toefl(
    'academic',
    'Follow academic structure',
    'A passage introduces a phenomenon and then explains it.',
    'Map each paragraph to a question it answers.',
    'A paragraph describes birds arriving earlier. The next describes warmer springs. The second offers a possible explanation.',
    'A sequence of events alone does not establish cause.',
    'Confirm whether the author presents the explanation as tentative or proven.',
  ),
  toefl(
    'word_formation',
    'Restore words from context',
    'A prefix and surrounding syntax constrain a gap.',
    'Predict the word class, then supply only missing letters.',
    '“The samples were stor___ safely.” A passive verb follows were. Add ed to form stored.',
    'Entering the whole word duplicates the visible prefix.',
    'Grammar can allow several endings. Check the meaning of the complete sentence.',
  ),
  toefl(
    'intention',
    'Listen for speaker intention',
    'A question seems to request information but may ask for help.',
    'Identify the action a useful reply should perform.',
    '“Could you pass the folder?” A natural response is “Here you go.”',
    'Answering only “I can” leaves the request unresolved.',
    'Use the surrounding exchange to distinguish a request from a genuine question about ability.',
  ),
  toefl(
    'conversation',
    'Take selective notes',
    'A conversation includes several proposals.',
    'Use three columns for problem, constraint and decision.',
    'The printer is broken. The library closes at five. The speakers agree to send a PDF. Circle PDF as the decision.',
    'Writing every word can make you miss the decision.',
    'Keep exact times and names when they affect the action.',
  ),
  toefl(
    'announcement',
    'Recognize transitions',
    'An announcement updates a previous plan.',
    'Listen for instead, however and except. Mark what each word changes.',
    '“Meet in Hall B instead of Hall A, except on Friday.” B is the new default. Friday needs a separate check.',
    'Recording the first room mentioned as universal misses the exception.',
    'A transition indicates a change, but only the following words establish its scope.',
  ),
  toefl(
    'talk',
    'Separate main ideas from details',
    'A talk gives several examples of one process.',
    'Ask what each example demonstrates and keep the common claim.',
    'A lecturer describes a cactus storing water and leaves reducing evaporation. Both illustrate adaptation to drought.',
    'The most memorable example may cover only one part of the talk.',
    'For a detail question return to the particular example in your notes.',
  ),
  toefl(
    'sentence_order',
    'Build a sentence',
    'A response must be assembled from word groups.',
    'Place the subject and finite verb first, then attach complements.',
    'After “Can you tell me”, arrange “where the class meets” in statement order.',
    '“Where does the class meet” incorrectly inverts an embedded question.',
    'Direct questions may require inversion. Identify the clause type first.',
  ),
  toefl(
    'register',
    'Match email tone and goals',
    'A prompt names a recipient and several requests.',
    'Give each requested action its own short sentence and use a courteous tone.',
    '“Dear Dr. Lee, my train was delayed. Could we move our meeting to three? I can confirm by phone.” This covers cause, request and follow-up.',
    'A polite greeting cannot replace a missing request.',
    'Adapt the formality to the recipient and include only facts supported by the prompt.',
  ),
  toefl(
    'discussion',
    'Contribute to a discussion',
    'A classmate has already given your preferred opinion.',
    'Extend the idea with a mechanism or exception of your own.',
    'A classmate favors evening classes. Add that recorded demonstrations help shift workers review missed steps before lab sessions.',
    'Repeating the earlier post adds little support.',
    'Keep the contribution tied to the instructor’s question.',
  ),
  toefl(
    'interview',
    'Organize a spoken answer',
    'A question asks for a preference or experience.',
    'Lead with an answer, give a reason and add one concrete detail.',
    '“I prefer morning study because the library is quiet. Yesterday I finished a chapter before the first bus arrived.”',
    'A long introduction crowds out support.',
    'For a factual question answer directly without forcing an opinion.',
  ),
  toefl(
    'retention',
    'Listen and repeat in phrases',
    'A sentence must be repeated exactly.',
    'Hold the meaning groups in order, then reconstruct the whole sentence.',
    'Hear “The books / are on the shelf / near the stairs.” Join those groups, retaining are and both instances of the after it.',
    'Substituting nearby for near changes the wording.',
    'Chunk silently so extra pauses do not interrupt delivery.',
  ),
  toefl(
    'interview',
    'Manage response time',
    'A short response has a visible countdown.',
    'Reserve the final few seconds for finishing the current thought.',
    'In a 45-second drill, spend five seconds answering, thirty explaining and ten finishing the example.',
    'Starting a second example at the last second can leave both ideas unfinished.',
    'Adapt this practice split to the displayed time and task. Exact repetition needs the original wording.',
  ),
]

export function pathway(l: Guide, bank: Q[]) {
  const topic = bank.filter((q) => q.lesson === l.id && ordinary(q))
  const ids = new Map(topic.map((q) => [q.id, q]))
  const examples = (l.exampleIds || []).flatMap((id, i) =>
    ids.has(id) ? [l.examples[i].replace(/(-?\d+(?:\.\d+)?(?:\/\d+)?)\. \1$/, '$1.')] : [],
  )
  const example = ids.get(l.exampleIds?.[0] || '') ?? topic[0]
  const links = new Set([
    ...(related[l.id] || []),
    ...Object.keys(requires).filter((k) => requires[k].includes(l.id)),
  ])
  const earlier = new Set([...(requires[l.id] || []), ...(l.prerequisite ? [l.prerequisite] : [])])
  const pool = topic.filter((q) => !q.quality?.demonstration).sort((a, b) => levelOf(a) - levelOf(b))
  return { examples, example, links, earlier, pool }
}
