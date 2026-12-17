# PrepForge 2 release audit

Historical baseline. See the [current release ledger](../RELEASE_STATUS.md) and [verification report](../VERIFICATION_REPORT.md).

16 December 2026 · seed 20261216 · local release candidate

**Release decision — partial.** Engineering checks demonstrate a working local application. The complete flagship acceptance gate remains open. In particular, recombining original material creates many usable tasks but does not establish the editorial independence, realism or validity of a full commercial assessment bank.

## Inventory reconciliation

[All floors, targets and gaps](../CONTENT_COVERAGE.md) · [Validation warnings](../CONTENT_REPORT.md) · [Mechanical verification](../VERIFICATION_REPORT.md)

| Section | Materialized screens | Distinct stem strings | Objective slots | Open or spoken | Groups | Protected screens |
|---|---:|---:|---:|---:|---:|---:|
| GRE Quant | 7,000 | 6,716 | 7,000 | 0 | 143 | 114 |
| GRE Verbal | 2,500 | 1,615 | 2,500 | 0 | 150 | 114 |
| GRE Issue | 100 | 100 | 0 | 100 | 0 | 2 |
| TOEFL Reading | 830 | 129 | 1,550 | 0 | 150 | 34 |
| TOEFL Listening | 1,600 | 9 | 1,600 | 0 | 440 | 64 |
| TOEFL Writing | 1,300 | 800 | 1,000 | 300 | 0 | 12 |
| TOEFL Speaking | 700 | 2 | 0 | 700 | 50 | 11 |
| Total | 14,030 | 9,371 | 13,650 | 1,100 | 933 | 351 |

Stem counts use literal question text. Shared instructions such as a request to repeat the clip recur. Passage, clip, token and chart context contribute to item identity. The 14,750 slots include 80 ten-blank screens, 500 spoken repetitions and 600 other open prompts. The two task counts must never be added to the total a second time. There are 1,620 distinct clip IDs with synthetic voice scripts. Skill-only lexical drills are created on demand. No preinstalled skill-only JSON pack, AI draft or independently human-reviewed item is counted.

The 8,000 machine records comprise 7,000 numerical variants and 1,000 grammar constructions. The 6,030 records labeled authored are **compositions from original authored source rows**, not 6,030 individually edited stems. Sources include 49 Quant families, 30 GRE policy contexts, 30 lexical logic frames, ten secondary clauses, ten research-design objections, five position frames, 40 academic settings, 40 campus situations, ten event changes and 20 grammar frames. Context reuse is substantial, particularly the GRE reading inference and TOEFL lecture questions. The semantic target shortfall in independently reviewed items is the entire semantic bank. Meaningfully independent item counts cannot be verified by structural tests. Treat all assembled forms as practice simulations.

## Requirement-by-requirement findings

A pass refers to the stated scope in the verification column. Partial and open findings must not be counted as completed gates.

| Requirement | Status | Implementation | Verification | Remaining limitation |
|---|---|---|---|---|
| 1. Mission | Partial | src, public | Daily, exam and review paths | Long-term learning gains unmeasured |
| 2. Autonomous build | Partial | DEVELOPMENT_STATUS.md | Commands and checkpoints | Phases overlapped. No independent human audit |
| 3. Local use | Pass | src/db.ts, scripts/sw.mjs | Offline Chrome tests | Per-origin storage |
| 4. Stack | Pass | package.json, vite.config.ts | Node 24, tsc and build | CSS bars replace a chart package |
| 5. Structure | Pass | src/engine, features, providers | Build and source inspection | Smaller modules than the illustrative tree |
| 6. Research and config | Partial | EXAM_SPEC_SOURCES.md, src/config | Public rule cross-check, unit tests | Some private parameters approximated. Only module schema validated at runtime |
| 7. GRE | Partial | Exam, Inputs, forms | Complete GRE rehearsal and section test | One fixed legal section ordering. Item difficulty lacks calibration |
| 8. TOEFL 2026 | Partial | Media, toefl.ts | 120-slot lifecycle, listening test and simulated microphone | Real devices, voice selection and per-item timing fidelity unverified |
| 9. Contracts | Partial | domain.ts | Zod import and generation | Some shared records nested, abbreviated metadata and few explicit migrations |
| 10. Originality | Partial | content, scripts | Authoring sources and attribution review | Independent plagiarism audit absent |
| 11. Volume | Open | CONTENT_COVERAGE.md | Measured generated records | Semantic diversity and eligibility unverified. Reference 14,091 records below approximate target |
| 12. Parametric math | Partial | quant.ts | 300 seeds per family, entire bank recomputed | Some distractors use generic arithmetic slips. Finite parameter space. Limited diagrams and symbolic independence |
| 13. Playbook | Partial | Learn, content | 71 lessons, ten strategy guides, two essay levels | Mixed levels, complete prerequisite graph and detailed teaching for every strategy remain incomplete |
| 14. Routes | Pass | App.tsx | Browser navigation sweep and dynamic screens | No automated proof for every possible parameter |
| 15. Modes | Partial | features | Browser exercises plus source inspection | Compact onboarding, partial weak-topic and planner controls, daily substeps loosely coupled |
| 16. Rendering | Pass | Inputs, Media, Review | Tests for choice, blanks, tokens, essays, speech, numeric engine | Limited diagram variety |
| 17. State machine | Partial | session.ts | Transaction conflict, refresh, lock and submission tests | No granular recovery of interrupted strict media blocks |
| 18. Timing | Partial | grading.ts, Exam | Deadline and controlled-clock tests | Time on hidden practice pages may count. Clock changes cannot be secured locally |
| 19. Diagnosis | Partial | grading.ts | Precedence, evidence and denominator tests | Trap specificity varies. Last 500 records bound recent context |
| 20. Grading | Partial | grading.ts | Exact keys, decimal fractions, transcript edits | Alternative token orders depend on authoring. No external adjudication |
| 21. Adaptive forms | Partial | forms.ts, scripts/forms.ts | 180 GRE plus 80 TOEFL route validations | Quota search is greedy. Shared source families can aid recognition |
| 22. Scores | Partial | study.ts, Study | Bounds, sample minimum, rounding | Self-ratings are proxies. No validated writing composite or empirically calibrated ranges |
| 23. Mistakes | Partial | cards, Mistakes | SRS, retry and reload | Scheduling keyed by question. Last retry updates the reference. Concept-level merging limited |
| 24. Lexical reference | Partial | dictionary.mjs, lexical.ts, Words | All 185,129 senses, indexed offline retrieval | One redistribution, bounded related terms, heuristic priorities, ten authored contrasts. Limited inflections and contextual depth |
| 25. Labs | Partial | Practice, Media, Review | Draft, rating, transcript and playback checks | No automatic acoustic grading. Revisions retained as separate attempts |
| 26. Planner | Partial | study.ts, DailyBlocks, Weekly | Time budgets and weekly summaries | Fixed rolling horizon. Goal-aware scheduling, missed-day and calendar constraints limited |
| 27. Analytics | Partial | Analytics, Dashboard | Persisted attempt data and real empty states | Tier and drill history available. No comprehensive template diversity time series |
| 28. AI | Partial | providers/ai.ts, AI.tsx | Contract check and typecheck | No live credentials tested. Browser policy may block direct calls. Transcript only |
| 29. Pipeline | Partial | scripts/content.ts, review.ts | Default and filtered batches run | Resumption specific to Quant. AI editorial promotion limited to practice packs |
| 30. Validation | Partial | validate.ts | Exact duplication, options, slots, links, mathematical and manifest checks | No exhaustive paraphrase clustering, linguistic proof or independent human signoff |
| 31. Persistence | Partial | db.ts, backup.ts | Transactional import, merge, rollback tests | Different content versions and very large audio archives need further testing |
| 32. Visual system | Pass | style.css, layout.css, summit.svg | Desktop, mobile and theme screenshots | Windows Chrome only |
| 33. Accessibility | Partial | native controls and labels | Focus, radio and layout inspection | No full WCAG, screen-reader or contrast audit |
| 34. PWA | Partial | sw.mjs, manifest | Offline session and dictionary tests | OS-level installation and multi-release update not manually tested |
| 35. Privacy | Partial | backup.ts, providers | Source scan and schema inspection | Browser keys are exposed to same-origin scripts. No independent penetration testing |
| 36. Performance | Partial | perf.ts, tests | 50,000 synthetic exposures and actual index install | Entire bank fetched outside JS at startup. Large historical UI queries and full-year backup not load-tested |
| 37. Failure handling | Partial | ui, session, Manage | Invalid pack, backup and media tests | No exhaustive disk quota simulation |
| 38. Tests | Partial | tests | Unit, integration and Chrome | Physical media and exhaustive workflows remain open |
| 39. Gates | See report | npm run verify | VERIFICATION_REPORT.md | Semantic and human gates separate |
| 40. Phases | Partial | DEVELOPMENT_STATUS.md | Repository audit | Checkpoints track the build but some phases remain partial |
| 41. Documentation | Pass | README and docs | File inventory | Windows is the tested platform |
| 42. First session | Partial | app shell and engine | Primary browser paths and fresh profile | No months-long learner pilot |
| 43. Acceptance | Open | This audit | Technical gates separated from validity | All partial items above remain open |
| 44. Handover | Pass | README, reports, final response | Local deliverables | No public deployment requested |

## Remaining release work

1. Independently edit each semantic family, expand passage structure and distractor variety, review allowable orders and tag calibrated eligibility at item level. Reassemble and rerun validation after any edit.
2. Pilot complete real-time mocks, including microphone denial, voice interruption, permissions and resume. Verify OS installation and upgrades on all supported platforms.
3. Deepen prerequisites, mixed revision, sense-specific exercises, individualized planning and longitudinal analytics. Repeat the full-year UI and restore workload.
4. Keep the advisory estimate label. Further software verification cannot substitute for a psychometric validation study.
