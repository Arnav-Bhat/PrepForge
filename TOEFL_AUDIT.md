# TOEFL content review, version 3.0.0

This is an AI self-review of generated text and audio scripts. It carries no independent editorial sign-off or claim of calibrated difficulty. No audio playback or human listening study was part of this review.

## Coverage

The in-memory generator produced 4,430 screens and 5,150 response opportunities. These include 80 ten-gap paragraphs, 150 distinct reading passages, 1,620 distinct spoken scripts and 300 essay prompts. The generator assigns 74 construction labels across 12 tasks. Multiple items intentionally share a stimulus within a testlet. There are 500 pairs of sentence-building instructions with different tokens. The source uses 40 campus settings and 40 academic topics. A new construction label does not establish independent content.

The 36-screen sample was purposive. I selected one generated item per task at each legacy difficulty level, mixing main and secondary index ranges, and inspected the stimulus, choices and key or the response instructions and model. For example, the academic sample covers a proposed study, a missing archive and a replication plan. The sample does not estimate a defect rate. Other review samples may overlap these IDs.

| Task | Legacy 1 | Legacy 2 | Legacy 3 |
| --- | --- | --- | --- |
| Complete the Words | words0 | words1 | words77 |
| Academic Passage | academic0-3 | academic1-0 | academic2-1 |
| Daily Life | daily0-0 | daily1-0 | daily302-2 |
| Response | response0 | response1 | response5 |
| Announcement | announcement0-1 | announcement10-0 | announcement2-0 |
| Conversation | conversation0-1 | conversation7-0 | conversation308-1 |
| Academic Talk | talk0-0 | talk1-2 | talk2-2 |
| Build a Sentence | build600 | build451 | build701 |
| Listen and Repeat | repeat0 | repeat151 | repeat452 |
| Email | email0 | email76 | email149 |
| Academic Discussion | discussion0 | discussion64 | discussion149 |
| Interview | interview0-1 | interview25-2 | interview47-3 |

## Findings and fixes

- Earlier explanations supplied paraphrases as if they were direct evidence. The revised single-choice items quote a span of the actual passage or joined transcript. For example, the appointment question uses both a tentative offer and its acceptance. The response task cites the utterance and explains the speech act required of the listener.
- During revision the length heuristic flagged 73 screens. The changes shortened conspicuous keys and made distractors more specific. An intermediate scan also returned 13 groups of similar stimuli, particularly schedule conversations and funding discussions. The revised scenes tie the meeting to a personal obstacle, vary scheduling conflicts and connect funding arguments to the affected groups.
- Earlier sentence items accepted a single order. Three constructions now permit two readings with the same communicative intent, moving “please”, “still” or “for us”. This adds 150 accepted orders. The optional-action prompt explicitly distinguishes lack of obligation from prohibition.
- A feedback prompt about “how to bring safety glasses” sounded unnatural. The revised prompt asks about a briefing on why the equipment matters. Email tasks now include clarification, volunteering, feedback, apology and thanks as well as exception requests. Interview prompts ask speakers to anticipate obstacles and explain their decisions.
- Answer IDs for selected responses now follow the shuffled positions. Historical answers depend on their stored question snapshots. Stable screen IDs alone cannot identify the old answer, stimulus or grading rules.

## Verification and remaining queue

Run `npm test -- tests/toeflContent.test.ts` for five tests against the in-memory bank. They check stable IDs, groups and lesson keys, direct evidence, grading, paragraph reconstruction, alternative orders and duplicate signatures. All five passed. The TOEFL-only inventory found zero duplicate normalized stimuli, reordered duplicate choices, length cues or candidate near-stimulus groups at the bounded trigram search threshold of 0.76. Template and topic reuse remain. Cross-form exposure requires a separate check on the assembled forms.

All 4,430 items retain the general semantic review flag. Of these, 4,394 were outside this spot review. All 80 cloze items retain a reminder to check alternative endings of the same length, including the 77 outside this sample. The automated check proves the stored endings reconstruct the authored paragraph. It cannot establish that no other completion makes sense. No independent human decisions were added.
