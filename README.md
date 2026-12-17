# PrepForge

**Unofficial practice platform — not affiliated with ETS.**

PrepForge is an offline-first study workspace for the GRE General Test and 2026 TOEFL iBT. Learners can use the core courses, simulations and feedback without an account, subscription, telemetry or API key.

**1.1.0 · private study build** · [Student workflows](FEATURE_ACCEPTANCE.md) · [Install and recover](docs/INSTALL.md) · [Release status](RELEASE_STATUS.md) · [Manual acceptance](MANUAL_ACCEPTANCE.md) · [Windows build status](docs/WINDOWS.md)

![Study dashboard](docs/dashboard.png)

[Phone layout](docs/mobile.png) · [Dark theme](docs/dark.png)

## Start studying

1. Set the exam, dates, score goals and time budget in Settings. On a shared installation, open Local learners and create a separate profile.
2. Open Personal tutor and try a diagnostic. Read a worked example, ask for a hint when stuck and try a fresh exercise unaided. Report confidence before checking your answer.
3. Start Daily study. Review due vocabulary and mistakes, then complete an affordable block. The planner preserves completed work and supports rest days. A paused block can resume after reopening.
4. In History, compare your answer with the explanation. Correct the likely cause if needed, add a note and practise the recovery set. Check recall later through Mistakes and the knowledge map.
5. Use the Language lab for a timed essay, message, discussion or spoken response. Review evidence, rate the rubric yourself and compare drafts. Use timed sections before full mocks. Save protected forms for readiness checks. Retakes and similar families supply weaker evidence.
6. Check Analytics weekly. Compare independent and assisted attempts, timing, recurring errors and delayed retrieval. Record genuine external practice scores separately in Full mocks. Export a backup regularly.

## What is included

| Area | Coverage |
| --- | --- |
| GRE | Quantitative comparison, numerical entry, single and multiple selection, data analysis, reading comprehension, text completion, sentence equivalence and Analyze an Issue |
| TOEFL | Complete the Words, daily and academic reading, response selection, conversations, announcements, talks, Build a Sentence, email, academic discussion, Listen and Repeat and Take an Interview |
| Teaching | 85 lesson paths, five hint stages, 28 strategies, diagnosis, follow-up sets, confidence, spaced retrieval and a prerequisite map |
| Assessment inventory | 14,702 screens, 15,422 response slots, 14,322 objective opportunities and 1,100 open responses |
| Diversity | 7,672 Quant variants from 63 mathematical families. 231 language template labels, 300 distinct passage texts and 1,620 speech scripts. Labels and stem changes can repeat reasoning. |
| Mocks | 20 GRE and 20 TOEFL assembled forms, 260 validated routes. Two GRE and one TOEFL form are reserved benchmarks. 351 reserved screens and 75 nearby screens excluded from ordinary practice. |
| Workshops | 12 grammar lessons, 24 additional exercises with 30 accepted orders, five additional email situations and three annotated models |
| Vocabulary | 10,000 prioritized entries and 28 curated context drills. Optional full index of 135,909 lemma/POS entries, 128,009 lemmas and 185,129 senses. |

The inventory includes protected and skill-only material. It does not represent 15,422 distinct reasoning methods. See [coverage](CONTENT_COVERAGE.md), [diversity](CONTENT_DIVERSITY_REPORT.md), [educational review](EDUCATIONAL_QUALITY_REPORT.md) and the [editorial queue](CONTENT_REVIEW_QUEUE.md). Questions use original material and generated variants. Do not import commercial or ETS test items.

## Interpret results carefully

Practice percentages and [mastery](MASTERY_MODEL.md) summarize local observations. Difficulty, timing and adaptive paths are instructional estimates. ETS equating, experimental item selection and proprietary scoring are unavailable. A protected form reduces prior exposure through ordinary study. The local files are readable by the device owner. There is no secure proctoring. Repeated frameworks limit novelty. No score or test outcome is guaranteed.

[Exam sources](docs/EXAM_SPEC_SOURCES.md) · [Scoring](docs/SCORING_AND_DIAGNOSIS.md) · [Writing limits](WRITING_EVALUATION_LIMITATIONS.md) · [Speaking limits](SPEAKING_EVALUATION_LIMITATIONS.md)

## Run from source

Use Node 24.21.0, npm and current Chrome. In the directory containing package.json run

```sh
npm ci
npm run build
npm run preview -- --host localhost --port 4173 --strictPort
```

Open [PrepForge locally](http://localhost:4173/dashboard). Install through the browser and complete the [offline checks](docs/INSTALL.md). The web ZIP contains prebuilt static files for a root-origin server. Windows x64 users can run the separate unsigned PrepForge-Setup-x64.exe from the private release directory.

## Data and maintenance

Progress stays in IndexedDB. Profiles separate mutable data, with no authentication or encryption. JSON backups include drafts and notes. Download recordings separately. [Optional browser providers](AI_PROVIDER_GUIDE.md) require per-request consent. The desktop configuration disables them. See [privacy](docs/PRIVACY.md), [offline media](docs/OFFLINE_AND_MEDIA.md) and [security](SECURITY.md).

Develop with npm run dev. Verify using npm run verify and npm run perf. See [architecture](docs/ARCHITECTURE.md), [contribution and release steps](CONTRIBUTING.md), [authoring and pack rollback](docs/CONTENT_AUTHORING.md), [validation](docs/GENERATION_AND_VALIDATION.md), [verification](VERIFICATION_REPORT.md) and [changelog](CHANGELOG.md).

Original application and course material remain all rights reserved under [LICENSE](LICENSE). No permission to publish or redistribute the original application is granted. Dictionary, fonts and libraries retain their [third-party terms](THIRD_PARTY_NOTICES.md).
