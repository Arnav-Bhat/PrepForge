import { rows, compose, mc, contexts, designs } from './semantic'
import { type Q, shuffle } from '../src/domain'
const campus = rows('campus'),
  events = rows('events'),
  science = rows('science'),
  grammar = rows('grammar')
const clip = (id: string, ...turns: string[]) => ({
  id,
  turns,
  rate: 1,
  voices: turns.map((_, i) => (i % 2 ? 'Student' : 'Staff')),
  seconds: Math.ceil(turns.join(' ').split(' ').length / 2.4),
})
const level = (i: number) => (i % 3) + 1
const take = (items: string[][], j: number, k: number) =>
  [1, 4, 8].map((n) => items[(j + n) % items.length][k])
export function toefl() {
  const out: Q[] = []
  function testlet(
    type: string,
    i: number,
    source: string[],
    questions: [string, string, string[], string][],
    listen = false,
  ) {
    const group = type + i,
      passage = source.join(' ')
    questions.forEach(([stem, correct, others, evidence], j) =>
      out.push(
        compose(
          group + '-' + j,
          type,
          listen ? 'Listening' : 'Reading',
          type,
          stem,
          evidence + ' This supports “' + correct + '”.',
          level(i),
          {
            ...mc(
              [correct, ...others],
              evidence,
              i * 7151 + j * 39,
              listen ? 'listening_lapse' : 'detail_missed',
            ),
            group,
            ...(listen ? { audio: clip(group, ...source) } : { passage }),
            target: listen ? 34 : 60,
            fast: 'Find the key noun in the question and match the relationship, including any qualification.',
          },
        ),
      ),
    )
  }
  for (let i = 0; i < 120; i++) {
    const k = i < 75 ? i % 25 : 25 + ((i - 75) % 15),
      cycle = i < 75 ? Math.floor(i / 25) : Math.floor((i - 75) / 15),
      [field, metric, idea, method, confound] = science[k],
      j = (k + cycle * 3) % 10,
      [design, threat, fix, signal] = designs[j]
    const passage = `In a project on ${field}, researchers focused on ${metric}. Their working hypothesis was that ${idea}. To test it, they planned to ${method}. An early discussion raised a complication. Differences in ${confound} might also affect the result. The team therefore recorded this factor separately.\n\nA second project collected reports from local districts. ${design} The team proposed to ${fix}. Without this additional step, the district evidence would be difficult to interpret.`
    if (i < 60 || (i >= 75 && i < 105))
      testlet(
        'academic',
        i,
        [passage],
        [
          [
            'Which outcome did the first project measure?',
            metric,
            take(science, k, 1),
            passage.split('.')[0],
          ],
          [
            'What hypothesis guided the research?',
            idea,
            take(science, k, 2),
            'The working hypothesis was that ' + idea + '.',
          ],
          [
            'Why was ' + confound + ' recorded?',
            'It might independently influence the outcome.',
            [
              'It was the only outcome.',
              'It had already been ruled out.',
              'It replaced the original hypothesis.',
            ],
            'The project identified a possible second influence.',
          ],
          ['What problem does the district evidence raise?', threat, take(designs, j, 1), design],
          [
            'How could the second project improve its evidence?',
            fix,
            take(designs, j, 2),
            'The problem is ' + signal + '.',
          ],
        ],
      )
    const approach = ['a pilot study', 'a proposed replication', 'a follow-up investigation'][cycle]
    const talk = `Today I want to use ${field} to illustrate the importance of a fair comparison. Imagine ${approach} designed to measure ${metric}. The reasoning is that ${idea}. How might we investigate that? One approach is to ${method}. But think about ${confound}. Unless that factor is accounted for, there may be more than one explanation for our findings. Now consider a different project, based on reports from several districts. ${design} A sensible next step would be to ${fix}. Both examples show why the design matters before we draw conclusions.`
    testlet(
      'talk',
      i,
      [talk],
      [
        [
          'Which example opens the talk?',
          field,
          take(science, k, 0),
          'The opening example is ' + field + '.',
        ],
        [
          'Which comparison does the lecturer propose first?',
          method,
          take(science, k, 3),
          'The lecturer proposes to ' + method + '.',
        ],
        [
          'Which possible influence complicates the first comparison?',
          confound,
          take(science, k, 4),
          'The lecturer explicitly cautions about ' + confound + '.',
        ],
        ['What lesson follows from the district example?', fix, take(designs, j, 2), design],
      ],
      true,
    )
    if (i < 50 || (i >= 75 && i < 105)) {
      const base =
        cycle === 0
          ? `Research on ${field} often begins with a simple question. Scientists believe that ${idea}. A team can investigate this claim by gathering evidence from different settings. In one proposed study researchers plan to ${method}. They must also consider ${confound} because this additional factor could influence the final result.`
          : `Before publishing a study of ${field}, investigators must explain how they measured ${metric}. Readers need enough information to repeat the procedure. For example, a researcher might ${method}. Any difference in ${confound} should be recorded carefully so that later groups can judge the strength of the evidence.`
      const candidates = [...base.matchAll(/\b[a-z]{5,}\b/g)].filter((m) => m.index > 26)
      const selected = new Set(
        shuffle(candidates, i * 9853)
          .slice(0, 10)
          .map((m) => m.index),
      )
      const prefixes: string[] = [],
        answer: string[] = [],
        words: string[] = []
      const stem = base.replace(/\b[a-z]{5,}\b/g, (w: string, p: number) => {
        if (!selected.has(p)) return w
        const n = Math.floor(w.length / 2)
        prefixes.push(w.slice(0, n))
        answer.push(w.slice(n))
        words.push(w)
        return w.slice(0, n) + '___'
      })
      out.push(
        compose(
          'words' + i,
          'words',
          'Reading',
          'word_formation',
          stem,
          base + ' Restore in order — ' + words.join(', ') + '.',
          level(i),
          {
            interaction: { kind: 'words', prefixes },
            answer,
            slots: 10,
            target: 145,
            fast: 'Read the clause for meaning and use agreement and suffixes to recover the endings.',
          },
        ),
      )
    }
  }
  for (let i = 0; i < 480; i++) {
    const k = i < 300 ? i % 25 : 25 + ((i - 300) % 15),
      cycle = i < 300 ? Math.floor(i / 25) : Math.floor((i - 300) / 15),
      j = (k + cycle) % 10,
      [event, role, action, reason, alternative, place] = campus[k],
      [cause, change, request, result, why] = events[j]
    const context = `The ${event} team has an update. Because of ${cause}, we will ${change}. Please ${request} before you arrive.`
    const notice = `To participants in the ${event}\nFrom the ${role}\n\n${context} Remember to ${action} because ${reason}. If that is difficult, you can ${alternative}. For help, visit the ${place}.`
    if (i < 40 || (i >= 300 && i < 320))
      testlet(
        'daily',
        i,
        [notice],
        [
          ['Who issued the notice?', role, take(campus, k, 1), 'The sender is the ' + role + '.'],
          ['Which change is being announced?', result, take(events, j, 3), context],
          ['What prompted the update?', cause, take(events, j, 0), context],
          [
            'Which alternative is offered?',
            alternative,
            take(campus, k, 4),
            'The conditional sentence offers this alternative.',
          ],
          [
            'Where should someone go for help?',
            place,
            take(campus, k, 5),
            'The last line names the ' + place + '.',
          ],
        ],
      )
    if (i < 75 || (i >= 300 && i < 345))
      testlet(
        'announcement',
        i,
        [
          context +
            ` You should still ${action}, since ${reason}. Contact the ${role} at the ${place} if you need help.`,
        ],
        [
          ['Why is the speaker making the announcement?', result, take(events, j, 3), context],
          ['What are participants newly asked to do?', request, take(events, j, 2), context],
        ],
        true,
      )
    if (i < 125 || (i >= 300 && i < 375))
      testlet(
        'conversation',
        i,
        [
          `How can I help you with the ${event}?`,
          `I saw that you plan to ${change}. Does that affect what I need to do?`,
          `Yes. Please ${request}, because ${why}. You should also ${action}.`,
          `I am not sure I can do that last part. Is there another option?`,
          `You could ${alternative}. Just let the ${role} know.`,
        ],
        [
          [
            'What change does the student mention?',
            result,
            take(events, j, 3),
            'The student asks about plans to ' + change + '.',
          ],
          [
            'What alternative does the staff member suggest?',
            alternative,
            take(campus, k, 4),
            'The final suggestion is to ' + alternative + '.',
          ],
        ],
        true,
      )
    const pairs = [
      [`Where can I ask about the ${event}?`, 'Try the ' + place + '.'],
      [`Who is handling questions about the ${event}?`, 'The ' + role + ' is.'],
      [`Why do I need to ${action} for the ${event}?`, 'Because ' + reason + '.'],
      [`I cannot ${action} for the ${event}. What else can I do?`, 'You could ' + alternative + '.'],
      [`Why did the ${event} team decide to ${change}?`, 'They mentioned ' + cause + '.'],
      [`How should I prepare for the change to the ${event}?`, 'Please ' + request + '.'],
      [`What changed about the ${event} after the notice about ${cause}?`, 'They decided to ' + change + '.'],
      [`Could you remind me what the ${role} originally asked us to do?`, 'We need to ' + action + '.'],
      [`Do you know why the ${role} wants everyone to ${request}?`, 'Yes, ' + why + '.'],
      [
        `I heard there was a change at the ${place}. What did they announce?`,
        'They announced ' + result + '.',
      ],
      [`Is there a way to contact the ${role} in person?`, 'You can try the ' + place + '.'],
      [
        `What should I do if I cannot follow the original instructions from the ${role}?`,
        'You can ' + alternative + '.',
      ],
    ]
    const [line, key] = pairs[cycle]
    const distractors = [
      'The seminar ended last spring.',
      'It costs about five dollars.',
      'Only on the second Tuesday.',
      'There were twelve applicants.',
      'The report is three pages long.',
      'It usually takes an hour.',
    ]
    out.push(
      compose(
        'response' + i,
        'response',
        'Listening',
        'intention',
        'Choose the best response.',
        line + ' The reply must address this specific request. ' + key,
        level(i),
        {
          audio: clip('short' + i, line),
          ...mc([key, ...shuffle(distractors, i).slice(0, 3)], line, i * 739, 'speaker_intention'),
          target: 20,
          fast: 'Identify whether the speaker wants a reason, person, place or action.',
        },
      ),
    )
  }
  for (let i = 0; i < 1000; i++) {
    const k = i % 25,
      [event, , action, , alternative] = campus[k],
      verb = i % 50 < 25 ? action : alternative,
      [context, pattern, end, rule] = grammar[Math.floor(i / 50)]
    const chunks = pattern.replace('@', verb).split('~'),
      tokens = chunks.map((text, j) => ({ text, id: 't' + j })),
      answer = tokens.map((t) => t.id),
      sentence = chunks.join(' ') + end
    const mix = shuffle(tokens, i * 881)
    if (mix.every((t, j) => t.id === answer[j])) mix.reverse()
    out.push(
      compose(
        'build' + i,
        'build_sentence',
        'Writing',
        'sentence_order',
        `At the ${event} — ${context} Begin with “${chunks[0]}”.`,
        rule + ' ' + sentence,
        level(i),
        {
          interaction: { kind: 'tokens', tokens: mix, orders: [answer], end },
          answer,
          target: 36,
          fast: rule,
          status: 'machine',
          seed: i,
        },
      ),
    )
    if (i < 500) {
      const [cause, change, request] = events[(k + Math.floor(i / 50)) % 10]
      const sentences = [
        `Please ${verb}.`,
        `You should ${verb} before the ${event}.`,
        `Could you ${verb} and then ${request}?`,
        `The organizer asked us to ${verb} because of ${cause}.`,
        `Before you ${verb}, remember to ${request}.`,
        `Anyone who cannot ${verb} should contact the organizer.`,
        `We had planned to ${verb}, but the schedule changed.`,
        `Despite ${cause}, participants in the ${event} can still ${verb}.`,
        `If you intend to ${verb}, ask whether we will ${change}.`,
        `The students who agreed to ${verb} have also decided to ${request}.`,
      ]
      const text = sentences[Math.floor(i / 50)]
      out.push(
        compose(
          'repeat' + i,
          'repeat',
          'Speaking',
          'retention',
          'Listen carefully, then repeat the sentence.',
          'Compare your transcript in short phrases. Check articles, endings and omitted words.',
          level(i),
          {
            interaction: { kind: 'record' },
            audio: clip('repeat' + i, text),
            target: 12,
            model: text,
            rubric: ['All content words retained', 'Function words and endings intact', 'Order preserved'],
            fast: 'Hold phrases together as units.',
          },
        ),
      )
    }
  }
  for (let i = 0; i < 150; i++) {
    const [event, role, action, reason, alternative, place] = campus[i % 25],
      [cause, change, request, result] = events[(Math.floor(i / 25) + (i % 25)) % 10]
    out.push(
      compose(
        'email' + i,
        'email',
        'Writing',
        'register',
        `To the ${role} · Subject — ${event}\nYou learned about ${result} because of ${cause}. Explain how this affects you, ask whether you can ${alternative}, and propose a way to confirm the arrangement.`,
        'Use a direct subject, courteous request and specific next step.',
        level(i),
        {
          interaction: { kind: 'essay' },
          target: 420,
          rubric: [
            'Address the recipient appropriately',
            'Explain the impact of ' + result,
            'Ask for an alternative',
            'Confirm a next step',
          ],
          model: `Dear Program Team,\nThank you for letting us know that you plan to ${change}. I had arranged my schedule around the original instructions and now need to adjust my plans. Would it be possible to ${alternative}? I understand that ${reason}. I can visit the ${place} tomorrow to confirm the details. Please let me know whether that would work.\nBest regards,\nA participant`,
          fast: 'Give the reason, request and next step in separate sentences.',
        },
      ),
    )
    const [program, metric, cost, , people] = contexts[i % 30],
      policy = rows('positions')[Math.floor(i / 30)][0]
    out.push(
      compose(
        'discussion' + i,
        'discussion',
        'Writing',
        'discussion',
        `Professor — Do you agree that a program for ${program} ${policy}?\nMira — I agree. The most important consideration is the potential improvement in ${metric}.\nLee — I am concerned that this approach overlooks ${cost}.\nContribute your own view with a reason and example. Aim for about 100 words or more.`,
        'Advance the discussion with a new example and a reasoned qualification.',
        level(i),
        {
          interaction: { kind: 'essay' },
          target: 600,
          rubric: [
            'State your position',
            'Engage with a viewpoint',
            'Explain a specific example',
            'Revise for clarity',
          ],
          model: `Acknowledge Lee’s concern about ${cost}. Describe how ${people} could test changes in ${metric} on a small scale. Explain when the evidence would change your view.`,
          fast: 'Claim, example, consequence.',
        },
      ),
    )
    if (i < 50) {
      const group = 'interview' + i
      const questions =
        i < 25
          ? [
              `What interests you about a ${event}?`,
              `How would you prepare to ${action}?`,
              `Would you prefer to ${alternative}? Why?`,
              `The ${event} organizers plan to ${change}. How might this affect your ability to ${action}?`,
            ]
          : [
              `Tell me about a time you helped organize an activity like a ${event}.`,
              `How would you explain to a newcomer why ${reason}?`,
              `For the ${event}, what difficulties might arise because of ${cause}?`,
              `Would asking everyone at the ${event} to ${request} be fair? Explain your view.`,
            ]
      questions.forEach((text, j) =>
        out.push(
          compose(
            group + '-' + j,
            'interview',
            'Speaking',
            'interview',
            'Respond to the interviewer.',
            'Give your answer immediately and support it with a specific situation.',
            level(i),
            {
              interaction: { kind: 'record' },
              audio: clip(group + '-' + j, text),
              group,
              target: 45,
              model: `State a view about the ${event}. Illustrate the effect on a participant at the ${place}. Close with the consequence.`,
              rubric: ['Direct response', 'Specific reason', 'Concrete detail', 'Clear conclusion'],
              fast: 'Answer, illustrate, conclude.',
            },
          ),
        ),
      )
    }
  }
  return out
}
