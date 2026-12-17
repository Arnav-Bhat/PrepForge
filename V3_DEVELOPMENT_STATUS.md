# PrepForge V3 development record

## A • Recovery on 16 December 2026

The interrupted release command completed successfully. The original acceptance log and a separate fresh npm run verify each passed 17 Vitest tests and 12 Playwright tests, TypeScript, ESLint, content, dictionary and form validation and production packaging. No release-blocking execution failure reproduced. See VERIFICATION_REPORT.md. This is an engineering baseline only.

The V2 tree contains a local React PWA, Dexie sessions and history, generated banks, offline dictionary, lesson and review screens, adaptive mock routes, media tools and optional providers. 14,030 screens cover 14,750 slots. Of these, 7,000 are numerical variants across 49 generators. The 6,030 authored flags include recombinations. No independent review or calibration is documented. There are 71 lessons and 40 forms with 260 paths. OEWN provides 135,909 entries across 128,009 lemmas, 185,129 senses and 10,000 study lemmas. The 150,000-entry reference target remains short by 14,091. Repeated language structures, estimated timings and difficulty, subjective writing and speaking, physical audio and live provider behavior remain risks.

The repository was uncommitted. Inspected tracked candidates, secret patterns, licenses, generated assets, verification logs, feature code and architecture. Preserve deployable assets and exclude caches, recordings, local environment and test output. Keep the prepforge-v2 database and versions 1/2 intact. Add versioned tables, optional fields and backward-compatible imports. Preserve stored run snapshots, question versions, old marks, word cards and recording references. Protect reserved forms during content changes and isolate assistance in the runner.

## Work sequence

B • extend domain and generator checks, audit similarity and difficulty, verify ETS structure and provide an advanced review studio.
C • extend lessons, feedback, interventions, revision and the notebook around one runner.
D • connect evidence to a skill graph, confidence, selection, planning and readiness.
E • unify language practice, revision, media reliability and optional providers.
F • verify migration, full integration, performance and offline behavior. Inspect samples, reconcile reports and checkpoint locally.

## Continuation checkpoint

| Phase | State | Evidence and next check |
|---|---|---|
| A | Verified | 56c7113 on master, V2 verify exit 0. Both migration tests passed again. |
| B | Interrupted | Five quality checks passed, bank metadata check failed against V2 JSON. Incomplete math, verbal and TOEFL exports blocked tsc. Finish the generators, run npm run content:generate then npm run mocks:assemble and npm run validate. |
| C | Pending | Extend the existing review and recovery path. |
| D | Pending | Confidence, mastery, knowledge map and planner. |
| E | Pending | Language Lab and media and provider validation. |
| F | Pending | npm run verify, sample review, performance and local checkpoint before V4. |

### B verified locally

Recovered all three unfinished generators and compiled versioned snapshots, five demand levels and reserved eligibility. Added audit, exposure and Studio modules, staging rebuild, benchmark input, backup checks and review exports. The final npm run content:rebuild, typecheck, 41 Vitest and dictionary validation passed. Lint, build and both Studio and benchmark Chrome tests passed before the last wording and stricter Quant overlap filter. Recheck at F. The bank has 14,702 screens, 15,422 slots, 13,838 mechanically eligible, 75 withheld and 351 reserved. All 40 forms and 260 paths validated. The 154-item export and subject audit notes remain pending human review. See EDUCATIONAL_QUALITY_REPORT.md. npm audit reported zero vulnerabilities. Next implement C against the saved bank, without regenerating unchanged content.

## Release continuation

Recovered d9fcedc and the interrupted Tutor working tree. The existing engine and migration suite passed 16 tests. Reconnected lesson strategies and remediation, then added the browser gate. Checkpoints still required in sequence are C (Tutor), D (mastery, map and planner), E (language and providers), F (full regression), V4 (interface, isolation and packs, then packaging) and V5 (frozen audit). See the dated updates below for completed gates.

### 17 December 2026 · Phase C verified

Passed lint, production build including typecheck, both Tutor contract tests and the Chrome workflow in tests/e2e/tutor.spec.ts. The test submitted a wrong numeric answer, corrected the explanation, opened a worked example, used all five hints, submitted remediation, reopened the schedule and note after refresh and entered guided practice. See TUTOR_ENGINE.md. The initial browser locator was corrected to use the accessible combobox name. Next is the confidence and mastery gate.

### 17 December 2026 · Phase D

24 targeted tests passed including migrations, confidence and strict rejection, 50,000 attempts, delayed retrieval, repeated frames, restore and six planner tests. Production browser workflow passed with 15-minute budget selection, persistence, feedback lock, knowledge map, tutor navigation and strict isolation. Daily now checks complete groups against holds before including any item. The initial red planner fixtures and a slow fixture lookup were corrected. See MASTERY_MODEL.md and CONFIDENCE_ASSESSMENT.md. Next is the language lab and provider gate.

### 17 December 2026 · Phase E

25 targeted tests passed across writing, grammar, practice supplements, providers and media. Seven Chrome workflows passed across the targeted runs including offline timed GRE Issue, email, discussion, rubric persistence, draft comparison, constrained order, simulated provider refusal, microphone denial and disconnection, repeat timing and interview recovery. Fixed delayed rubric checkbox feedback. Added a navigation guard while saving media for integrated verification. No live paid request or physical microphone test. Next is the full Phase F regression.

### Phase F · 17 December 2026

Integrated verification passed on the final V3 software. See RELEASE_STATUS.md for the current ledger, evidence and pending external gates. Historical V2 and interrupted reports are retained for comparison.
