import { rows, compose } from './semantic'
import { shuffle, type Q } from '../src/domain'
import { type Check, capital, level, slot, testlet } from './toeflItem'

const science = rows('science')
export function academicFrame(type: string, i: number) {
  const { cycle, index } = slot(i, 75)
  const labels =
    type === 'academic'
      ? ['proposal', 'lost-records', 'replication']
      : type === 'talk'
        ? ['graph', 'peer-review', 'null-result']
        : ['mechanism', 'complication']
  return labels[(index + cycle) % labels.length]
}

export function academicContent() {
  const out: Q[] = []
  for (let i = 0; i < 120; i++) {
    const { index, cycle } = slot(i, 75)
    const [field, metric, idea, method, rival, hook, mechanism, complication] = science[index]
    const result: Check = [
      'Which outcome would the researchers measure?',
      capital(metric),
      metric,
      'This is the quantity the comparison is designed to explain.',
      [
        [capital(rival), 'This is a second influence the researchers need to account for.', 'logic_mismatch'],
        [
          'The number of observations collected',
          'The size of the sample describes the study, not its outcome.',
        ],
        ['The cost of repeating the study', 'No financial outcome is being investigated.', 'out_of_scope'],
      ],
      'Separate the outcome from other factors that might affect it.',
    ]
    const limitation: Check = [
      'Why might two otherwise similar cases yield different results?',
      'They may differ in ' + rival + '.',
      complication,
      'This example identifies a second way the outcome could change.',
      [
        [
          'The researchers changed their definition of ' + metric + '.',
          'The proposed outcome remains the same throughout.',
        ],
        [
          'The researchers discarded every unusual case.',
          'There is no report of removing unusual observations.',
          'extreme_distractor',
        ],
        [
          'One set of results was collected for a different hypothesis.',
          'Both sides of the comparison address the same question.',
        ],
      ],
      'Listen or look for a second explanation of the same observation.',
    ]
    const hypothesis: Check = [
      'Which claim is the proposed comparison intended to test?',
      capital(idea) + '.',
      idea,
      'The proposal gives this as a possible explanation, so its truth still needs testing.',
      [
        [
          'Changes in ' + metric + ' directly determine ' + rival + '.',
          'This reverses the direction of the alternative explanation.',
          'logic_mismatch',
        ],
        [
          'Only differences in ' + rival + ' can explain variation in ' + metric + '.',
          'A possible influence has been turned into the sole cause.',
          'extreme_distractor',
        ],
        [
          'The same result must occur in every setting.',
          'A single comparison cannot demonstrate such a general rule.',
          'inference_overreach',
        ],
      ],
      'Restate the proposed explanation separately from the objection to it.',
    ]
    const purpose: Check = [
      'What does the example involving ' + rival + ' help explain?',
      'Why a difference could have more than one cause',
      complication,
      'This describes how the outcome could change independently of the proposed mechanism.',
      [
        [
          'Why the original idea must be false',
          'Identifying another possibility leaves both explanations open.',
          'inference_overreach',
        ],
        [
          'Why the comparison requires a different outcome',
          'The example introduces another influence on the same outcome.',
        ],
        [
          'How the researchers eliminated all other influences',
          'The example raises an unresolved difficulty.',
          'missed_contrast',
        ],
      ],
      'Ask what the example adds to the preceding idea.',
    ]
    const methodCue: Check = [
      'Which research step is proposed?',
      'To ' + method,
      method,
      'This is the planned procedure for obtaining evidence about the claim.',
      [
        ['To rely on a survey of expert opinions', 'The plan calls for a comparison of observations.'],
        [
          'To estimate research costs from budgets for previous projects',
          'No cost figures enter the proposed test.',
          'out_of_scope',
        ],
        [
          'To use ' + rival + ' as the main outcome',
          'This factor is a possible influence on the outcome.',
          'logic_mismatch',
        ],
      ],
      'Distinguish what someone proposes to do from what they expect to learn.',
    ]
    if (i < 60 || (i >= 75 && i < 105)) {
      const frame = academicFrame('academic', i)
      let passage: string
      let checks: Check[]
      if (frame === 'proposal') {
        passage = `${hook} One explanation from the field of ${field} is that ${idea}. ${mechanism} A convincing account of this process requires more than an example in which events happen to fit the explanation. It must also account for cases in which the expected pattern is absent.

A proposed study would ${method}. The main outcome would be ${metric}. At first glance, the difference between two averages might seem to settle the question. Yet consider the role of ${rival}. ${complication}

One way to address this difficulty is to form pairs of cases as similar as possible in that respect. The researchers could then check whether the difference persists within the pairs. This approach has a cost. Cases without a suitable partner would have to be set aside, so the final comparison might describe only part of the original sample.`
        checks = [
          hypothesis,
          result,
          purpose,
          [
            'What does “in that respect” refer to?',
            capital(rival),
            'consider the role of ' + rival,
            'The pairs are matched on the additional influence introduced just before the reference.',
            [
              [capital(metric), 'Matching the outcome would remove the difference under investigation.'],
              ['The number of researchers', 'The discussion concerns features of the cases.'],
              [
                'The average for the entire sample',
                'The aim is to match individual cases on a particular feature.',
              ],
            ],
            'Trace the reference back to the issue the author is trying to address.',
          ],
          [
            'What is a drawback of the proposed matching procedure?',
            'Some cases may be left out.',
            'Cases without a suitable partner would have to be set aside',
            'The resulting pairs may represent only a subset of the cases originally available.',
            [
              [
                'It requires accepting the hypothesis first.',
                'The comparisons are intended to test the explanation.',
              ],
              [
                'It prevents researchers from comparing outcomes.',
                'A comparison remains possible within each pair.',
              ],
              [
                'It doubles the number of observations available.',
                'A pair uses two existing cases. It adds no new data.',
              ],
            ],
            'Read past the benefit to find the qualification that follows.',
          ],
        ]
      } else if (frame === 'lost-records') {
        passage = `An incomplete archive can be more misleading than an empty one. Consider a student of ${field} who finds an old research proposal. Its central claim is that ${idea}. ${mechanism} To examine this possibility, the authors planned to ${method}. They identified ${metric} as their main outcome.

The archive contains a table with one average for each group. The values are different. Missing from the archive, however, are the individual records. This omission matters because the groups may also have differed in ${rival}. ${complication} A note in the margin confirms that the authors recorded this information for each case, but the table leaves it out.

The student therefore asks a former researcher for the original notebooks. With those records it might be possible to compare similar cases across the groups. Even a perfectly accurate copy of the published table could never supply that missing detail.`
        checks = [
          [
            'Which problem does the passage illustrate?',
            'A summary can hide information needed to interpret it.',
            'the authors recorded this information for each case, but the table leaves it out',
            'The summary retains two averages while omitting details needed to evaluate a competing explanation.',
            [
              [
                'An inaccurate copy can reverse a finding.',
                'Even an accurate copy would lack the individual records.',
                'missed_contrast',
              ],
              [
                'An unpublished idea cannot be tested.',
                'The student is looking for evidence to test the idea.',
              ],
              [
                'A single unusual case always determines an average.',
                'There is no information about an extreme case.',
                'extreme_distractor',
              ],
            ],
            'Connect the opening claim to the problem that remains at the end.',
          ],
          result,
          limitation,
          [
            'What does “This omission” refer to?',
            'The absence of the individual records',
            'Missing from the archive, however, are the individual records.',
            'The noun summarizes the problem described in the preceding sentence.',
            [
              ['The absence of a research proposal', 'The student finds the proposal at the beginning.'],
              ['The lack of any group averages', 'A table supplies the two averages.'],
              ['The failure to choose an outcome', 'The proposal identifies an outcome explicitly.'],
            ],
            'Test each candidate by substituting it into the sentence.',
          ],
          [
            'Why does the student want the notebooks?',
            'To find comparable cases in the two groups',
            'compare similar cases across the groups',
            'The notebooks might connect each observation with the extra information mentioned in the margin.',
            [
              [
                'To show that the table contains a copying error',
                'Missing detail is the problem even if the copy is exact.',
              ],
              ['To identify the author of the proposal', 'The explanation concerns data, not authorship.'],
              [
                'To prove the groups had identical averages',
                'The table already shows that the averages differ.',
              ],
            ],
            'Identify the information a proposed source could supply.',
          ],
        ]
      } else {
        passage = `Two classes are preparing to study ${field}. Each plans to ${method}, recording ${metric} as its main outcome. The instructors agree on a working hypothesis, namely that ${idea}. ${mechanism} They disagree, however, about the best use of the second class.

The first instructor wants both classes to follow the same instructions in comparable settings. A similar result would indicate that the first finding was reproducible under those conditions. The second instructor favors a deliberate change of setting to see how far the explanation travels. In particular, the two settings might differ in ${rival}. ${complication}

These plans address distinct questions. Repeating a procedure can establish consistency within a setting. Changing the setting can reveal a boundary of an explanation, although a new difference would itself require investigation. The students decide to repeat the original procedure first and explore a new setting the following term.`
        checks = [
          [
            'What do the instructors disagree about?',
            'Whether to change the setting in the second study',
            'The second instructor favors a deliberate change of setting',
            'The first proposal keeps conditions similar. The second tests how widely the result applies.',
            [
              ['Which outcome to measure', 'Both groups begin with the same main outcome.'],
              [
                'Whether the first class needs a hypothesis',
                'Both instructors accept the same working hypothesis.',
              ],
              ['Which students should teach the class', 'The debate concerns study design.'],
            ],
            'List what the instructors share before identifying the point at issue.',
          ],
          hypothesis,
          purpose,
          [
            'What does “reproducible” mean here?',
            'Capable of being obtained again',
            'A similar result would indicate that the first finding was reproducible',
            'The word describes getting a similar finding by following the same procedure.',
            [
              [
                'Universally applicable',
                'The author restricts the claim to similar conditions.',
                'extreme_distractor',
              ],
              ['Ready for publication', 'Publication is not the subject of the comparison.'],
              ['Easy to explain', 'A pattern may recur while its cause remains uncertain.'],
            ],
            'Use the surrounding description to paraphrase the word.',
          ],
          [
            'How will the students address the disagreement?',
            'By trying both plans at different times',
            'repeat the original procedure first and explore a new setting the following term',
            'The final sentence places the two proposals in sequence.',
            [
              ['By combining both settings in one average', 'The students want separate comparisons.'],
              ['By changing the setting immediately', 'The change is scheduled for the following term.'],
              ['By abandoning the original procedure', 'Repeating it is the first step.'],
            ],
            'Use the time markers to distinguish the two stages.',
          ],
        ]
      }
      out.push(...testlet('academic', i, [passage], checks))
    }
    const mode = academicFrame('talk', i)
    if (mode === 'graph') {
      const talk = `${hook} Well, imagine that our class is going to ${method}. Our idea is that ${idea}. ${mechanism} So on the vertical axis of my imaginary graph, I put ${metric}. Across the bottom, I label the groups. Now, if I draw one tall bar and one short one, have I demonstrated the cause? Take a moment. What's missing here? Think about ${rival}. ${complication} I could draw exactly the same two bars if that were driving the difference. So before I show you the graph again, I'm going to divide each group into smaller categories based on that extra factor. Then we can look for the pattern within each category.`
      out.push(
        ...testlet(
          'talk',
          i,
          [talk],
          [
            [
              'What would the height of a bar represent?',
              capital(metric),
              'on the vertical axis of my imaginary graph, I put ' + metric,
              'Height corresponds to the outcome shown on the vertical axis.',
              [
                [capital(rival), 'This is the proposed basis for a later subdivision.'],
                ['The label assigned to each group', 'Group labels go across the bottom.'],
                [
                  'The number of categories',
                  'The speaker introduces categories after describing the first graph.',
                ],
              ],
              'Separate the quantity plotted from labels used for grouping.',
            ],
            methodCue,
            purpose,
            [
              'What will the lecturer do next?',
              'Compare groups within smaller categories',
              'divide each group into smaller categories',
              'The speaker plans to check whether the pattern survives a more precise comparison.',
              [
                ['Remove the shorter bar', 'The shorter bar is part of the comparison.'],
                [
                  'Treat the difference as proof of the cause',
                  'The lecturer gives another explanation for the same bars.',
                  'inference_overreach',
                ],
                [
                  'Combine the groups into a single total',
                  'Combining groups would hide the comparisons being proposed.',
                ],
              ],
              'Listen for a future action after the speaker questions the first result.',
            ],
          ],
        ),
      )
    } else if (mode === 'peer-review') {
      const talk = `Today you're reviewing a proposal in ${field}. Listen to the opening question. ${hook} The authors think that ${idea}. ${mechanism} Their plan is to ${method}. They'll measure ${metric}. So far, so good. But one reviewer has written just two words in the margin. What else? It sounds a little abrupt, doesn't it? Here's what I think the reviewer has in mind. We need information about ${rival}. ${complication} Now if you were on this team, would you throw the proposal away? I wouldn't. I'd send back a revised plan that explains how to record that extra information alongside each observation. That way, we could check the reviewer's concern later.`
      out.push(
        ...testlet(
          'talk',
          i,
          [talk],
          [
            hypothesis,
            result,
            [
              'What does the lecturer think the reviewer is asking for?',
              'Another possible explanation of the outcome',
              'We need information about ' + rival,
              'The comment prompts the lecturer to identify a factor missing from the plan.',
              [
                [
                  'A different title for the project',
                  'The lecturer discusses the evidence needed for the study.',
                ],
                [
                  'A list of additional reviewers',
                  'The marginal note prompts a question about an influence on the outcome.',
                ],
                [
                  'A request to withdraw the proposal',
                  'The speaker explicitly favors revision.',
                  'tone_mismatch',
                ],
              ],
              'Interpret a short comment in light of the example that follows it.',
            ],
            [
              'What is the lecturer’s attitude toward the proposal?',
              'It is worth pursuing with one addition.',
              'a revised plan that explains how to record that extra information',
              'The lecturer would keep the plan and add a measurement.',
              [
                ['It should be carried out unchanged.', 'The proposed revision would add information.'],
                ['It has already answered its main question.', 'The project is still a proposal.'],
                ['It should be replaced by a different project.', 'The lecturer declines to discard it.'],
              ],
              'Listen for what the speaker would keep and what they would change.',
            ],
          ],
        ),
      )
    } else {
      const talk = `Let me tell you about a puzzle from a seminar on ${field}. Our students wanted to know whether ${idea}. ${mechanism} They decided to ${method}. Now suppose they find almost no difference in ${metric}. One student is ready to cross out the hypothesis. I'd leave it on the board for a minute. Why? Well, what about ${rival}? ${complication} If that influence worked in the opposite direction, the two effects might cancel each other out. Of course, it's also possible that the original idea is simply wrong. To tell those possibilities apart, we'd need another comparison, this time with groups as similar as possible on that extra factor.`
      out.push(
        ...testlet(
          'talk',
          i,
          [talk],
          [
            [
              'What puzzle does the lecturer introduce?',
              'A comparison shows little change in the outcome.',
              'almost no difference in ' + metric,
              'The task is to interpret a small observed difference.',
              [
                ['Two classes disagree about their assignment.', 'One seminar is used as the setting.'],
                [
                  'Different methods produce contradictory results.',
                  'The speaker presents a single comparison.',
                ],
                [
                  'An unexpected increase is too large to measure.',
                  'The outcome is described as nearly unchanged.',
                  'missed_contrast',
                ],
              ],
              'Identify what was observed before deciding what it means.',
            ],
            methodCue,
            limitation,
            [
              'Why does the lecturer hesitate to reject the hypothesis?',
              'Two influences might offset each other.',
              'the two effects might cancel each other out',
              'The same small difference is compatible with opposing effects or with a mistaken hypothesis.',
              [
                [
                  'The study has already proved the idea.',
                  'The lecturer explicitly allows that the idea could be wrong.',
                  'inference_overreach',
                ],
                [
                  'One student has withdrawn from the class.',
                  'The student questions the hypothesis without leaving the class.',
                ],
                [
                  'All groups are known to be identical.',
                  'The lecturer proposes matching them more closely in the future.',
                ],
              ],
              'Listen for an alternative reason for a surprising outcome.',
            ],
          ],
        ),
      )
    }
    if (i < 50 || (i >= 75 && i < 105)) {
      const mechanismFirst = academicFrame('words', i) === 'mechanism'
      const base = mechanismFirst
        ? `${hook} ${mechanism} In a study of ${field}, researchers might ${method}. A useful comparison would also include information about ${rival}. ${complication} Recording this additional detail could help readers distinguish between competing explanations for the same observation.`
        : `A study of ${field} might focus on ${metric}. For example, investigators could ask whether ${idea}. They would need to consider the possible influence of ${rival}. ${complication} Without information about this second factor, even a carefully measured difference might be difficult to interpret.`
      const start = base.search(/[.?]/)
      const candidates = [...base.matchAll(/\b[a-z]{5,}\b/g)].filter((m) => m.index > start)
      const chosen = new Set(
        shuffle(candidates, i * 9853 + cycle)
          .slice(0, 10)
          .map((m) => m.index),
      )
      if (chosen.size !== 10) throw Error('Insufficient cloze candidates in words' + i)
      const prefixes: string[] = [],
        answer: string[] = [],
        words: string[] = []
      const stem = base.replace(/\b[a-z]{5,}\b/g, (w: string, p: number) => {
        if (!chosen.has(p)) return w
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
            fast: 'Use the complete opening sentence for context. Check each suffix against the syntax on both sides of the gap.',
          },
        ),
      )
    }
  }
  return out
}
