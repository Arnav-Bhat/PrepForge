import { rows, compose, contexts } from './semantic'
import { type Q, shuffle } from '../src/domain'
import { academicContent, academicFrame } from './toeflAcademic'
import { campus, campusContent, campusFrame } from './toeflCampus'
import { clip, level } from './toeflItem'
const events = rows('events'),
  grammar = rows('grammar')

const frames: Record<string, string[]> = {
  email: ['exception', 'clarification', 'volunteer', 'feedback', 'apology', 'thank-you'],
  discussion: ['pilot', 'decision', 'funding', 'access', 'expansion'],
  interview: ['participant', 'organizer'],
  repeat: [
    'request',
    'instruction',
    'question',
    'report',
    'sequence',
    'relative',
    'contrast',
    'concession',
    'condition',
    'reminder',
  ],
  build_sentence: grammar.map((row) => row[1].replaceAll('~', ' ').replace('@', '…')),
}

export function toeflFrame(q: Q): string {
  const i = Number(q.id.match(/\d+/)![0])
  const stride: Record<string, number> = {
    email: 25,
    discussion: 30,
    interview: 25,
    repeat: 50,
    build_sentence: 50,
  }
  const frame = frames[q.type]
    ? frames[q.type][Math.floor(i / stride[q.type])]
    : ['words', 'talk', 'academic'].includes(q.type)
      ? academicFrame(q.type, i)
      : campusFrame(q.type, i)
  return q.type + ' / ' + frame
}

export function toefl(): Q[] {
  const out = [...academicContent(), ...campusContent()]
  for (let i = 0; i < 1000; i++) {
    const k = i % 25,
      [event, , action, , alternative] = campus[k],
      verb = i % 50 < 25 ? action : alternative,
      [context, pattern, end, rule, ...alternates] = grammar[Math.floor(i / 50)]
    const chunks = pattern.replace('@', verb).split('~'),
      tokens = chunks.map((text, j) => ({ text, id: 't' + j })),
      answer = tokens.map((t) => t.id),
      orders = [answer, ...alternates.map((order) => order.split(',').map((n) => 't' + n))],
      sentences = orders.map((order) => order.map((id) => chunks[Number(id.slice(1))]).join(' ') + end)
    const mix = shuffle(tokens, i * 881)
    if (orders.some((order) => mix.every((t, j) => t.id === order[j]))) mix.reverse()
    out.push(
      compose(
        'build' + i,
        'build_sentence',
        'Writing',
        'sentence_order',
        `At the ${event} — ${context} Begin with “${chunks[0]}”.`,
        rule + ' ' + sentences.join(' Also valid — '),
        level(i),
        {
          interaction: { kind: 'tokens', tokens: mix, orders, end },
          answer,
          target: 36,
          fast: rule,
          status: 'machine',
          seed: i,
        },
      ),
    )
    if (i < 500) {
      const sentences = [
        `Please ${verb}.`,
        `For the ${event}, you should ${verb}.`,
        `Could you remind me to ${verb}?`,
        `The organizer asked everyone in our group to ${verb}.`,
        `Before you ${verb}, read the instructions carefully.`,
        `Anyone who cannot ${verb} should contact the organizer.`,
        `We had planned to ${verb}, but the schedule changed.`,
        `Although the date has changed, we still need to ${verb}.`,
        `If you're unsure whether to ${verb}, ask someone at the ${campus[k][5]}.`,
        `Please remind the students who missed the meeting that they need to ${verb}.`,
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
    const [event, role, action, reason, alternative, place, problem] = campus[i % 25],
      [cause, change, request] = events[(Math.floor(i / 25) + (i % 25)) % events.length]
    const obstacle = problem
      .replaceAll("I'm", "you're")
      .replace(/\bI\b/g, 'you')
      .replace(/\bmy\b/g, 'your')
      .replace(/\bour\b/g, 'your')
    const messages: [string, string[], string][] = [
      [
        `You were asked to ${action}. Unfortunately, ${obstacle}.`,
        ['Explain the difficulty', `Ask if you may ${alternative}`, 'Suggest how to confirm the arrangement'],
        `I understand that I should ${action} because ${reason}. Unfortunately, ${problem}. Would it be possible to ${alternative} instead? I could stop by the ${place} tomorrow to confirm the details. Would that work for you?`,
      ],
      [
        `A message says the organizers will ${change} because of ${cause}. The website still has the old instructions.`,
        [
          'Describe the conflicting information',
          'Ask which instructions to follow',
          'Suggest a way to inform everyone',
        ],
        `Your message says you plan to ${change}, but the website still shows the original plan. Should I follow the email and ${request}? A dated notice at the top of the website would help other participants who missed the message.`,
      ],
      [
        `Several participants are unsure whether they need to ${action}. You have time to help before the event.`,
        ['Describe the problem', 'Offer a specific form of help', 'Ask for the information you need'],
        `Three people in my group asked me whether they need to ${action}. I could write a short guide for the group this afternoon. Could you send me the latest instructions and tell me whom to contact if a question comes up?`,
      ],
      [
        `At a briefing, you learned why participants should ${action}. The organizer has requested feedback.`,
        ['Identify a useful feature', 'Describe something confusing', 'Recommend one improvement'],
        `It helped to learn why we need to ${action}. I now understand that ${reason}. However, I left without knowing what to do if I had a problem. Could you add a slide with contact details to the next briefing?`,
      ],
      [
        `You missed a meeting at the ${place} about preparations for the event.`,
        ['Apologize for missing the meeting', 'Explain what happened', 'Propose a way to catch up'],
        `I'm sorry I missed our meeting at the ${place}. My lab ran late and I couldn't get there in time. Could we talk for ten minutes tomorrow afternoon? I'd like to check whether I still need to ${action}.`,
      ],
      [
        `The organizer helped you find another option when you were unable to ${action}.`,
        ['Thank the organizer', 'Explain how the advice helped', 'Offer to share your experience'],
        `Thank you for suggesting that I ${alternative}. I was worried I would have to withdraw because ${problem}. Your advice gave me a way to stay involved. I'd be happy to share my experience with the next group if you think that would help.`,
      ],
    ]
    const [scenario, goals, body] = messages[Math.floor(i / 25)]
    out.push(
      compose(
        'email' + i,
        'email',
        'Writing',
        'register',
        `To the ${role} · Subject — ${event}\n${scenario}\nWrite an email to the ${role}.\n• ${goals.join('.\n• ')}.`,
        'Use a courteous greeting and cover all three goals. ' + goals.join('. ') + '.',
        level(i),
        {
          interaction: { kind: 'essay' },
          target: 420,
          rubric: ['Address the recipient appropriately', ...goals],
          model: `Hello,\n\n${body}\n\nBest regards,\nSam`,
          fast: 'Plan one sentence per goal and finish with a clear next step.',
        },
      ),
    )
    const [program, metric, cost, , people] = contexts[i % 30]
    const [question, mira, lee, task] = [
      [
        `What evidence should we require before making a program for ${program} permanent?`,
        `I would track changes in ${metric} for a year.`,
        `I would first investigate the impact on ${cost}.`,
        'Recommend a test and explain how you would interpret its result.',
      ],
      [
        `Who should decide whether a proposal for ${program} goes ahead?`,
        `Ask ${people} to vote. They have firsthand experience.`,
        `We need specialists who can assess the effects on ${cost}.`,
        'Defend a decision process with an example.',
      ],
      [
        `How should we pay for a new initiative focused on ${program}?`,
        `The public could benefit from improvements in ${metric}. I favor public funding.`,
        `I'd ask ${people} to help cover the expense. We should also consider the impact on ${cost}.`,
        'Propose a funding arrangement and address a potential objection.',
      ],
      [
        `Should a project for ${program} focus on reaching everyone or on the greatest overall gain?`,
        `I'd choose the plan with the best results for ${metric}.`,
        `Some ${people} might be left out. I would make access the first priority.`,
        'Illustrate the trade-off and explain which priority you would choose.',
      ],
      [
        `A local project for ${program} was successful. Should it be expanded nationwide?`,
        `We could see improvements in ${metric} in many more places.`,
        `The effects on ${cost} could vary by region.`,
        'Describe a condition that would influence your decision about expansion.',
      ],
    ][Math.floor(i / 30)]
    out.push(
      compose(
        'discussion' + i,
        'discussion',
        'Writing',
        'discussion',
        `Professor — ${question}\nMira — ${mira}\nLee — ${lee}\n${task} Build on one of the posts. Aim for at least 100 words.`,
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
          model: `${task} Consider Lee’s point — “${lee}” Describe a concrete consequence for ${people} and explain whether it supports your position.`,
          fast: 'Claim, example, consequence.',
        },
      ),
    )
    if (i < 50) {
      const group = 'interview' + i
      const questions =
        i < 25
          ? [
              `Imagine you have signed up for the ${event}. What interests you about it?`,
              `You've been asked to ${action}. What might make that difficult, and how would you handle it?`,
              `Would you prefer to ${action} or to ${alternative}? Why?`,
              `The ${event} organizers plan to ${change}. How might this affect participants?`,
            ]
          : [
              `Imagine you're helping organize the ${event}. Which responsibility would you choose and why?`,
              `How would you explain to a newcomer why we ask everyone to ${action}?`,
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
              model: `Answer the question about the ${event} in your opening sentence. Give a reason and illustrate it with one specific detail from a participant’s experience.`,
              rubric: ['Direct response', 'Specific reason', 'Concrete detail', 'Clear conclusion'],
              fast: 'Answer, illustrate, conclude.',
            },
          ),
        ),
      )
    }
  }
  return out.map((q) => ({ ...q, version: '3.0.0', source: 'PrepForge composition 3' }))
}
