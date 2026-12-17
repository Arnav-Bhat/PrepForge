# PrepForge 1.1.0 · student acceptance

17 December 2026. Private Windows x64 and production Chrome builds. All data in these checks came from synthetic learners. Test names below refer to tests/e2e/*.spec.ts. A pass describes the listed interaction. It does not imply that a human reviewed every generated item or heard the test audio.

| Route or feature | Journey and outcome | Evidence | Status |
| --- | --- | --- | --- |
| /, /dashboard, navigation | Open home, skip setup, switch theme and scope, collapse and reopen navigation across reload, follow a study action. Dashboard kept the illustration and primary daily action. | core, workflows, student, docs/dashboard.png | Pass |
| /settings | Change name, targets and quota. Exercise tab guard, switch, rename, restore and restart. The second learner starts empty. Saved provider credentials stay out of JSON. | profiles, student | Pass |
| /daily, /planner | Start a 30-minute block, save, resume offline and see recap. Repeated misses lead to guided help, scheduled practice and a delayed independent quiz. | release, progression with controlled dates | Pass |
| /knowledge, /learn, /learn/:lessonId, /curriculum | Report confidence, follow a gap to a worked example and check persisted confidence. Legacy curriculum resolves to Playbook. | mastery, tutor, student | Pass |
| /tutor, /tutor/:lessonId | Diagnose percentages, correct the suspected cause, open a worked lesson, use graduated hints, reveal and submit follow-ups. Reopen a saved review date. | release, tutor | Pass |
| /practice, /quiz, /exam/:sessionId | Filter and start sets. Enter numbers, fractions and data answers, flag and change a response, answer comparison, single and multi-select, complete 1–3 blanks, select a pair and answer all three reading formats including passage selection. Delayed quiz hides check. | student, evidence, workflows | Pass |
| TOEFL reading and listening | Type and restore partial endings with Tab, review ten slots, answer daily and academic passages. Play response, conversation, announcement and talk. Replay is assisted. Strict listening disallows replay and back. | student, media, workflows with synthetic voices | Pass |
| /lab, /labs, /writing | Open lab from navigation and alias, compose Issue, email and discussion, arrange sentence tokens, score with rubric and revise. Disabled or failed optional feedback leaves offline work usable. | lab, progression, workflows | Pass |
| /speaking | Repeat and Interview with timed capture, denial, disconnect, retry, saved playback control, manual transcript, reload and deletion. Strict reference is deferred to review. | media, workflows with generated input | Pass |
| /sectional | Answer and reload strict Quant, check calculator and timer, prevent navigation escape. Submit Issue and rate to unlock only a module estimate. Exercise TOEFL reading, listening, speaking and failed preflight. | core, release, progression, workflows, media | Pass |
| /mocks and /results/:sessionId | Submit five GRE blocks and nine TOEFL blocks. Check lower branches, previous exposure, final review and strict controls. Two keyed GRE runs exercise upper branches, combined scores and history. A keyed TOEFL run reached both upper branches. Its overall estimate stayed withheld until the thirteenth open response had a rating. It then showed 5/6 with the 95–106 comparison interval. | workflows, media, evidence | Pass |
| /analytics | Check eligible series, unavailable partial evidence, module separation, last-two mean, and manually entered comparison stored separately. | evidence, progression, quality, scores unit tests | Pass |
| /review, /mistakes, /library | Filter GRE and TOEFL history, search a saved note, retry a missed question, inspect related work and saved revision date. | student, tutor | Pass |
| /vocabulary, /dictionary, /dictionary/:lemmaId | Study recognition to quota across exams. Use context, due recall and an empty selection. Filter by part of speech, open a sense, save it, install full index and look up photosynthesis offline. | student, layout, workflows | Pass |
| /content-packs, /studio | Import and reject invalid data, export, replace and roll back. Inspect a protected item with hidden key, hold a benchmark, reload and clear the hold. | packs, quality, workflows | Pass |
| Visual and keyboard | Inspect short and regular laptop layouts, passage, inline blanks, filters, device panels, labs, history and phone actions. Check both themes, Tab, Escape, calculator and navigation. | layout, core, docs/dark.png, docs/mobile.png, local captures | Pass |
| Windows x64 | Installed the NSIS package and checked registration and installed binary hash. Completed practice, lesson, timed Issue and full dictionary offline, then updated in place. Restart preserved goals, scores and dictionary. Native JSON transfer and Chrome import into separate learners preserved scores. TOEFL partial response opened ten-slot review. | WebView2, isolated local profiles | Pass |
| Physical device | Learner confirmed the installed application works and corrected microphone input selection. No further audio changes. Physical loopback was not independently assessed. | Learner report and real offline voice completion | Pass by user report |

## Screenshot audit and repairs

Compared the user’s 61-image set with production renders. Representative original timestamps below identify the affected groups. Inspected application pixels at laptop and mobile sizes. Full-size captures remain in the local .cache directory. The six tested viewports were 1366×650, 1366×768, 1440×900, 1280×720, 768×1024 and 390×844.

- 130422–130607, 131135, 131352, 132337–132551. Fixed oversized gaps and generic feedback through inline ending fields, partial status, completed text and slot review. Immutable results retain the session exam. Long explanations are available on demand.
- 130631, 132722, 132850, 132917–132959. Reproduced crowded controls, confusing empty queues and undifferentiated filters. Added quota reasons, search-first lookup, quick sets and compact advanced filters. Retested at 650px height after the primary action initially fell below the fold.
- 130859, 131020–131040, 132130–132216, 132707, 132711, 133325. Split profile, goals and devices. Grouped navigation and study recommendations. Analytics distinguishes the absence of full mocks from a scored module. Aliases redirect and shared screens have no misleading exam selector.
- 131425, 133017–133141, 133321–133333. Reproduced unavailable voices with controlled empty lists. Delayed discovery, device checks and assisted recovery were exercised. The persistent no-voice state did not recur in headed Chrome or Windows WebView2. Each exposed five installed English voices offline and reached the end of real speech synthesis. The confirmation dialog was dismissed.
- 133152–133308. Local history and notebook filters have explicit scope. Saved items support note search. Pack review tools sit under Advanced. First regression exposed a note input remount during bookmarking. The editor now keeps a stable identity and writes against the latest stored note. Updated selectors follow actual disclosure buttons and the new empty-score explanation.

Native preview revealed that a hash-only navigation on profile switch could keep the prior learner database open. Reloading the application on a learner change fixed the issue. Native transfer and browser import passed after the change. A saved bookmark and note survived a full close and relaunch of the installed app, remained absent in the other learner, and reappeared on switching back.

The final extracted archive passed cached offline restart, simulated sample playback and discard, timed editor word count and draft restoration, annotated model review, scoring, quiz, dictionary sense saving and JSON export. All 169 entries matched their production hashes.

## Limits

Practice estimates are provisional. Scripted keyed responses test scoring boundaries. Synthetic audio and rubric selections measure software behavior only. See [scoring assumptions](docs/SCORING_AND_DIAGNOSIS.md) and [release ledger](RELEASE_STATUS.md). No independent item-by-item editorial signoff, score calibration, live cloud-provider evaluation, second Windows host or accessibility certification.
