import { rows } from './semantic'
import { type Q } from '../src/domain'
import { capital, type Check, slot, testlet } from './toeflItem'

export const campus = rows('campus')
const events = rows('events')
const frames: Record<string, string[]> = {
  daily: ['message-thread', 'bulletin', 'reminder'],
  announcement: ['arrival', 'correction', 'deadline'],
  conversation: ['obstacle', 'clarification', 'schedule', 'delegation', 'missed-message'],
  response: [
    'directions',
    'referral',
    'reason',
    'obstacle',
    'cause',
    'offer',
    'check-time',
    'indirect-request',
    'confirmation',
    'deadline',
    'gratitude',
    'correction',
  ],
}
export function campusFrame(type: string, i: number) {
  const { index, cycle } = slot(i, 300)
  const labels = frames[type]
  return labels[(cycle + index) % labels.length]
}
export function campusContent() {
  const out: Q[] = []
  for (let i = 0; i < 480; i++) {
    const { index, cycle } = slot(i, 300)
    const [event, role, action, reason, alternative, place, problem] = campus[index]
    const [cause, change, request, result, why] = events[(index + 3 * cycle) % events.length]
    const decision = 'we will ' + change
    const changeCheck: Check = [
      'What has changed for participants?',
      capital(result),
      change,
      'This is the new arrangement, which the speaker distinguishes from the preparations for it.',
      [
        ['A change of organizer', 'No replacement for the organizer is mentioned.'],
        ['A higher registration fee', 'The update gives no new price.'],
        [
          'A cancellation of the entire event',
          'The instructions describe how the event will proceed.',
          'extreme_distractor',
        ],
      ],
      'Separate the change itself from its cause and any action it requires.',
    ]
    const requestCheck: Check = [
      'What should participants do in response to the change?',
      capital(request),
      request,
      'This is the action linked directly to the revised arrangement.',
      [
        [
          capital(action),
          'This is an existing instruction that applies separately from the change.',
          'half_right',
        ],
        ['Submit another registration', 'The instructions do not require registering a second time.'],
        ['Ask a friend to check in for them', 'There is no instruction to send someone else.'],
      ],
      'Listen for the instruction connected to the new arrangement.',
    ]
    const optionCheck: Check = [
      'Which alternative does the organizer offer?',
      capital(alternative),
      alternative,
      'The organizer gives this option for someone unable to follow the usual instruction.',
      [
        [
          capital(action),
          'This is the original expectation, which the participant has difficulty meeting.',
          'missed_contrast',
        ],
        ['Pay a fee to obtain an exception', 'The alternative carries no stated fee.'],
        ['Apply again next term', 'The alternative is offered for the current event.'],
      ],
      'Distinguish the standard requirement from the fallback.',
    ]
    const whyCheck: Check = [
      'Why are participants normally asked to ' + action + '?',
      capital(reason) + '.',
      reason,
      'This is the reason given for the usual instruction.',
      [
        [
          capital(why) + '.',
          'This concerns the change to logistics. The usual instruction has a separate purpose.',
          'logic_mismatch',
        ],
        ['The organizer is recruiting volunteers.', 'The instruction is directed at participants.'],
        ['The event is being offered for the first time.', 'No information is given about earlier events.'],
      ],
      'Find the reason attached to the specific action in the question.',
    ]
    const where: Check = [
      'Where can someone get help in person?',
      'The ' + place,
      place,
      'The organizer directs visitors to this location for assistance.',
      [
        ['The central admissions office', 'Admissions is not identified as a source of help.'],
        ['The student bookstore', 'No staff member there is identified as a contact.'],
        ['The transportation office', 'The instructions give a different location for questions.'],
      ],
      'Match the location to the purpose of the visit.',
    ]
    if (i < 40 || (i >= 300 && i < 320)) {
      const format = campusFrame('daily', i)
      const text =
        format === 'message-thread'
          ? `Subject — ${capital(event)} preparations
Sam, Tuesday at 9 a.m.
An older message says to ${action}, but ${problem}. What should I do?

${capital(role)}, Tuesday at 11 a.m.
Thanks for checking. We normally ask you to ${action} because ${reason}. In your case, you can ${alternative}. Visit the ${place} if you need help.

One other thing. Because of ${cause}, ${decision}. Please ${request}. That change applies to everyone.`
          : format === 'bulletin'
            ? `${capital(event)} · Participant bulletin
Updated Wednesday by the ${role}

Before you come
Please ${request}. Due to ${cause}, ${decision}.

Regular preparations
Remember to ${action} because ${reason}. If you cannot do this, you may ${alternative}.

Need assistance?
Visit the ${place} on weekdays between eleven and two. The counter closes at noon on Fridays.`
            : `From the ${role}
To everyone registered for the ${event}

You're already on our list, so there's no need to register again. As a result of ${cause}, ${decision}. To prepare for the change, please ${request}.

Our earlier advice still applies. You should ${action} because ${reason}. If that is difficult, you can ${alternative}. Questions are welcome at the ${place}. Please keep this message until the event is over.`
      const inference: Check =
        format === 'message-thread'
          ? [
              'Why did Sam write to the organizer?',
              'To ask for a different arrangement',
              problem,
              'Sam mentions an obstacle and asks what to do next.',
              [
                ['To explain a new policy', 'The organizer supplies the new information in the reply.'],
                ['To offer help to another participant', 'Sam is seeking assistance.'],
                ['To cancel a place', 'Sam asks how to proceed with the event.'],
              ],
              'Use the sender and time of each message to track who needs help.',
            ]
          : format === 'bulletin'
            ? [
                'When could someone visit the counter for help?',
                'Friday at eleven thirty in the morning',
                'The counter closes at noon on Fridays.',
                'The usual opening time is eleven. On Friday the shorter window ends at noon.',
                [
                  [
                    'Friday at one in the afternoon',
                    'This is after the earlier Friday closing time.',
                    'missed_contrast',
                  ],
                  ['Wednesday at ten in the morning', 'Weekday hours start at eleven.'],
                  ['Saturday at noon', 'The listed service hours are on weekdays.'],
                ],
                'Apply the exception to the general opening hours.',
              ]
            : [
                'What can readers infer about their registration?',
                'It remains valid after the change.',
                "You're already on our list, so there's no need to register again.",
                'The message confirms their names remain on file.',
                [
                  ['It expires before the event.', 'Existing registrations are still recognized.'],
                  ['It requires an extra payment.', 'No additional payment is mentioned.'],
                  ['It must be renewed in person.', 'The in-person location is for questions.'],
                ],
                'Look for what the writer says readers can skip.',
              ]
      out.push(...testlet('daily', i, [text], [inference, changeCheck, whyCheck, optionCheck, where]))
    }
    if (i < 75 || (i >= 300 && i < 345)) {
      const format = campusFrame('announcement', i)
      let audio: string
      let focus: Check
      if (format === 'arrival') {
        audio = `A quick word for anyone coming to the ${event}. Because of ${cause}, ${decision}. Before you come, please ${request}. We've had a few questions about the earlier instructions. You should still ${action}, since ${reason}. If that's a problem, the ${role} can help you at the ${place}.`
        focus = changeCheck
      } else if (format === 'correction') {
        audio = `If you've heard that the ${event} is off, let me clear that up. It's going ahead. We do have to ${change} because of ${cause}. So make sure you ${request}. The earlier message asking you to ${action} still applies. If you need a hand, see the ${role} at the ${place}.`
        focus = [
          'What misunderstanding is the speaker addressing?',
          'That the event has been canceled',
          "It's going ahead.",
          'The speaker corrects a rumor that the event is off before explaining a smaller change.',
          [
            ['That the event has sold out', 'The correction is about whether the event will take place.'],
            ['That a new organizer is needed', 'The speaker identifies an existing contact.'],
            ['That a second event has been added', 'The speaker is discussing the original event.'],
          ],
          'Listen for a rumor followed by a correction.',
        ]
      } else {
        audio = `Thanks for signing up for the ${event}. You already know you should ${action}. There's one more thing. Because of ${cause}, ${decision}. Please ${request}. For help, drop by the ${place} before noon tomorrow. After that, you can still reach the ${role} by email, but the counter will be closed.`
        focus = [
          'What can participants do tomorrow afternoon if they need help?',
          'Email the ' + role,
          'After that, you can still reach the ' + role + ' by email',
          'Afternoon is past the noon deadline for in-person help, but email remains available.',
          [
            ['Visit the ' + place, 'The counter closes at noon.', 'missed_contrast'],
            ['Call a new telephone number', 'The speaker gives no telephone number.'],
            ['Attend a second briefing', 'No additional briefing is scheduled.'],
          ],
          'Notice which service continues after the stated time.',
        ]
      }
      out.push(...testlet('announcement', i, [audio], [focus, requestCheck]))
    }
    if (i < 125 || (i >= 300 && i < 375)) {
      const format = campusFrame('conversation', i)
      let turns: string[], checks: Check[]
      if (format === 'obstacle') {
        turns = [
          `Hi! Are you here about the ${event}?`,
          `Yes. I saw the reminder to ${action}. The thing is, ${problem}.`,
          `I see. We ask because ${reason}. Tell you what, you can ${alternative} instead.`,
          `Oh, that's a relief. Do I need permission first?`,
          `No, just let the ${role} know what you've decided.`,
        ]
        checks = [
          [
            'What is the student implying by describing the problem?',
            'The usual plan will be difficult.',
            problem,
            'The student mentions this obstacle immediately after the reminder, inviting the other speaker to offer help.',
            [
              ['The event should be canceled.', 'The student is explaining a personal difficulty.'],
              ['The reminder arrived too late.', 'The obstacle concerns the instruction itself.'],
              ['No reminder was received.', 'The student explicitly mentions reading it.'],
            ],
            'Ask what help the speaker is indirectly seeking.',
          ],
          optionCheck,
        ]
      } else if (format === 'clarification') {
        turns = [
          `Have you seen the update for the ${event}? Because of ${cause}, ${decision}.`,
          `I have. So I don't need to ${action} anymore, right?`,
          `Actually, that part hasn't changed. It's important because ${reason}.`,
          `Oh, I read that wrong. What's the new part for me, then?`,
          `Just remember to ${request}. That's because ${why}.`,
        ]
        checks = [whyCheck, requestCheck]
      } else if (format === 'schedule') {
        const [original, revised] = [
          ['nine', 'ten'],
          ['two', 'four'],
          ['one', 'three'],
          ['ten', 'eleven'],
        ][index % 4]
        turns = [
          `You wanted to meet the ${role} about the ${event}?`,
          `Right. I need to ${action}, but ${problem}. I was told to stop by the ${place} at ${original}, and that's right in the middle of my lab.`,
          `What about ${revised}? Actually, wait. There's a staff meeting then. How about half past ${revised}?`,
          `That would work. I'll come straight from the lab. What should I ask about?`,
          `Ask if you can ${alternative}. And please ${request}. Because of ${cause}, ${decision}.`,
        ]
        checks = [
          [
            'What time have the speakers agreed on?',
            capital(revised) + ' thirty',
            `How about half past ${revised}? That would work.`,
            'The student accepts the revised suggestion after the staff meeting rules out ' + revised + '.',
            [
              [capital(original), 'The student has a lab at that time.'],
              [capital(revised), 'The first suggestion conflicts with a meeting.', 'missed_contrast'],
              [capital(original) + ' thirty', 'The half hour is added to ' + revised + '.'],
            ],
            'Wait for acceptance before recording the final time.',
          ],
          changeCheck,
        ]
      } else if (format === 'delegation') {
        turns = [
          `Thanks for helping with the ${event}. Can you send a reminder to everyone?`,
          `Sure. Should I tell them to ${action}?`,
          `Yes, and explain that ${reason}. I'll handle individual questions at the ${place}.`,
          `What if someone can't follow the usual instructions?`,
          `They can ${alternative}. Could you include that, too?`,
          `Of course. I'll send it as soon as I get back to my desk.`,
        ]
        checks = [
          [
            'What will the second speaker most likely do next?',
            'Send a message to participants',
            "I'll send it as soon as I get back to my desk.",
            'The final promise refers to the reminder requested at the beginning.',
            [
              [
                'Answer questions at the ' + place,
                'The first speaker takes responsibility for questions.',
                'speaker_intention',
              ],
              [
                'Ask another person to write the reminder',
                'The second speaker agrees to send it personally.',
              ],
              [
                'Make a list of people who cannot attend',
                'The conversation concerns what to include in a message.',
              ],
            ],
            'Track which speaker accepts each responsibility.',
          ],
          optionCheck,
        ]
      } else {
        turns = [
          `Did you get my message about the ${event}?`,
          `I got the one asking us to ${action}. Was there another one?`,
          `Yes. Because of ${cause}, ${decision}. Could you ${request}?`,
          `Sure. I'd better check my old account. I switched addresses last week.`,
          `That would explain it. I'll update the list. Stop by the ${place} if you need help.`,
        ]
        checks = [
          [
            'Why does the student mention switching addresses?',
            'To suggest why a message may have been missed',
            'I switched addresses last week.',
            'The student links the old account to the missing second message.',
            [
              ['To request a different meeting place', 'The student refers to an account used for messages.'],
              ['To offer to update the mailing list', 'The other speaker offers to update it.'],
              ['To explain a change in the event', 'The event change has a separate cause.'],
            ],
            'Connect the student’s comment to the question that started the exchange.',
          ],
          requestCheck,
        ]
      }
      out.push(...testlet('conversation', i, turns, checks))
    }
    type Reply = [line: string, key: string, reason: string, foils: Check[4]]
    const possibilities: Record<string, Reply> = {
      directions: [
        `Where should I go with questions about the ${event}?`,
        `Try the ${place}.`,
        'A location answers the request for directions.',
        [
          [`The ${role} was very helpful.`, 'This reports an impression without saying where to go.'],
          ['Only until five on Fridays.', 'This gives hours instead of a location.'],
          ['I asked the same question last term.', 'A shared experience does not supply directions.'],
        ],
      ],
      referral: [
        `Who should I ask about the ${event}?`,
        `I'd start with the ${role}.`,
        'The reply identifies a person to approach.',
        [
          ['Only after you register.', 'This addresses when to ask.'],
          ['It was a question about parking.', 'This describes a different question.'],
          ['Yes, I asked yesterday.', 'The reply reports an action without identifying a contact.'],
        ],
      ],
      reason: [
        `Why do they want us to ${action} for the ${event}?`,
        `Because ${reason}.`,
        'The reply explains the purpose of the requested action.',
        [
          ['I already did it yesterday.', 'This tells when the listener acted.'],
          [`The ${role} sent the reminder.`, 'A sender is identified without a reason.'],
          [
            'Only the first group was there for the briefing.',
            'This identifies attendees without explaining the request.',
          ],
        ],
      ],
      obstacle: [
        `I'm signed up for the ${event}, but ${problem}. Any suggestions?`,
        `You could ${alternative}.`,
        'The suggestion addresses the stated obstacle.',
        [
          ['Yes, I registered last week.', 'The speaker already has a place and needs help.'],
          ['It was a very short form.', 'The length of the form does not address the problem.'],
          [
            'There were twice as many people last year.',
            'Previous attendance does not solve the difficulty.',
          ],
        ],
      ],
      cause: [
        `What made the ${event} team decide to ${change}?`,
        `They mentioned ${cause}.`,
        'The question seeks the reason behind a decision.',
        [
          ['I read about it yesterday.', 'This tells when someone learned of the change.'],
          ['They announced it by email.', 'This gives the channel used to communicate it.'],
          ['Everyone heard about the decision.', 'This concerns who was informed.'],
        ],
      ],
      offer: [
        `Would you like me to ask the ${role} about the ${event} for you?`,
        'Thanks, that would save me a trip.',
        'The speaker offers to make an inquiry on the listener’s behalf.',
        [
          ['The trip takes about ten minutes.', 'This estimates a journey without responding to the offer.'],
          ['The question has three parts.', 'This describes a question without responding to the offer.'],
          ['I like the new building.', 'A preference about the building misses the offer.'],
        ],
      ],
      'check-time': [
        `Is the ${place} still open this late?`,
        'We have about ten minutes before it closes.',
        'The reply gives the time remaining, implying that it is open.',
        [
          ['It opened three years ago.', 'The opening year says nothing about today’s hours.'],
          ['It took ten minutes to get there.', 'Travel time does not establish opening hours.'],
          ['The doors were painted last month.', 'A reference to doors alone is irrelevant to the schedule.'],
        ],
      ],
      'indirect-request': [
        `I can't find the email about the ${event}. Could you forward it?`,
        'Sure, which address should I use?',
        'The listener agrees and asks for the detail needed to send it.',
        [
          ['The speaker faced forward.', 'This takes a verb about email as a direction.'],
          ['The address was very moving.', 'This treats a message as a speech.'],
          ['I prefer the front row.', 'A seating preference does not address the email.'],
        ],
      ],
      confirmation: [
        `Just to check, are we supposed to ${action} for the ${event}?`,
        "That's what the latest message says.",
        'The speaker wants confirmation of an instruction.',
        [
          ['It was a very long message.', 'Length does not confirm what the message said.'],
          ['The check came in the mail.', 'Here “check” means verify.'],
          ['Everyone was surprised by the price.', 'No price is being queried.'],
        ],
      ],
      deadline: [
        `When do I need to reply to the ${role} about the ${event}?`,
        'By the end of the day tomorrow.',
        'The speaker asks for a deadline.',
        [
          ['Just send a short email.', 'This suggests a method of replying.'],
          ['It takes a minute to write.', 'Duration is different from a deadline.'],
          ['The reply was very friendly.', 'This evaluates a reply that was already sent.'],
        ],
      ],
      gratitude: [
        `Thanks for covering my shift at the ${place} yesterday.`,
        'Of course. You did the same for me last week.',
        'The listener acknowledges thanks for a favor.',
        [
          ['The cover is blue.', '“Covering” refers to taking a shift.'],
          ['I usually work the late shift.', 'A general schedule fails to acknowledge the thanks.'],
          ['The clock is on the wall.', 'No one asked where to find the time.'],
        ],
      ],
      correction: [
        `Is the ${event} on Friday or Saturday?`,
        "Actually, it's been moved to Sunday.",
        'The reply corrects both suggested dates and supplies the new one.',
        [
          ['I can stay for two hours.', 'This gives an available duration.'],
          ['Friday is my favorite day.', 'A preference gives no information about the event.'],
          ['We went there by bus.', 'This reports travel arrangements.'],
        ],
      ],
    }
    const [line, key, rationale, foils] = possibilities[campusFrame('response', i)]
    out.push(
      ...testlet(
        'response',
        i,
        [line],
        [
          [
            'Choose the best response.',
            key,
            line,
            rationale,
            foils,
            'Identify the purpose of the utterance. Check that the reply would move this exchange forward.',
          ],
        ],
      ),
    )
  }
  return out
}
