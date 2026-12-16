# Instructional difficulty

The original 1–3 generation parameter is retained for reproducible seeds and old snapshots. New filters and route costs use quality.level. The five bands describe instructional demand, with no official ETS meaning.

| Level | Teaching interpretation | Evidence examples |
|---|---|---|
| 1 | Foundational | Locate a stated detail or apply one known operation |
| 2 | Developing | Resolve a contrast, recover a finite clause or perform a direct conversion |
| 3 | Standard exam-style practice | Integrate constraints, make two compatible substitutions or reconstruct word forms |
| 4 | Advanced reasoning | Test alternatives, reason backwards through dependent steps or verify several evidence claims |
| 5 | High-complexity challenge | Coordinate nested constraints, rule out counterexamples or sustain a qualified argument |

src/engine/audit.ts records an initial task demand, plus modifiers for indirect inference, linked blanks, negative pivots, subordinate clauses and spoken memory demands. Math uses a family-specific instructional estimate in mathTeaching. These are design judgments. The steps field is an operation estimate, not a measured mental process. The evidence log includes the budget and relevant constraints. Prerequisite links are available to the selector. A long question or a large number does not by itself raise a level.

A missing author estimate means that only the rule-based estimate exists. Learner observations come from actual attempts and remain separate. No parameter is estimated from population item responses. Local decisions cannot confer calibration. The Studio, CONTENT_DIVERSITY_REPORT.md and review pack expose level distributions and item evidence for inspection. Open issues include idiomatic difficulty and distractor plausibility, which require independent review and field data.
