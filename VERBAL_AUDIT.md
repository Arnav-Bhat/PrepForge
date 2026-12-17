# GRE Verbal V3 review

## Scope and method

This is a Codex self-review of original material. It carries no independent editorial approval or empirical calibration. The 2,500 Verbal IDs and 100 Issue IDs are retained. The V3 stems and answer sets replace V2 material at the same IDs. Use the saved question version for old responses. Comparing an old response against a new choice ID can produce a misleading result even when the stored answer string stayed the same.

I inspected rendered stems and keys for 198 screens across all three legacy difficulty levels. For lexical questions I selected the last generated example of each source construction so that repeated constructions included later substitutions. For reading I inspected all six items together with the passage for each of the first 13 groups. I checked alternatives at the source construction level, including grammatical fit, polarity, and scope. These observations cannot establish the quality of every combination.

| Stratum | Screens inspected | Source coverage |
|---|---:|---|
| Sentence Equivalence | 51 | 28 dedicated and 23 recurring constructions |
| One-blank Text Completion | 19 | 12 dedicated and 7 recurring constructions |
| Two-blank Text Completion | 24 | 12 dedicated and 12 recurring constructions |
| Three-blank Text Completion | 26 | 14 dedicated and 12 recurring constructions |
| Reading Comprehension | 78 | Eight dedicated passages and five recurring studies, six questions per passage |

The maintainer sample in [content/verbal-review.json](content/verbal-review.json) contains **reserved answers**. Keep it outside learner navigation and public assets. Run `node node_modules/tsx/dist/cli.mjs scripts/verbalReview.ts` to reproduce it. The sample records final wording after corrections and the remaining flag queue.

## Findings and corrections

- V2 appended unrelated sentences about budget or vote outcomes to a first blank. The new two- and three-blank items constrain one argument throughout. For example, the accounting item links an omitted cost to a change in the balance.
- The composer question originally allowed two opposite readings. An explicit audience response now fixes the direction of the exception. A practice item involving a policy from a previous century conflicted with newer technologies. It now uses an earlier proposal from five years ago.
- Contextual pairs have a shared interpretation and individual glosses. Fixed articles before some Sentence Equivalence blanks gave grammatical hints. Those prompts were recast. An apparent corroboration by a diary originally assumed the very identity of the flood under investigation. The wording now distinguishes similarity from identity.
- V2 reading prompts relied on an almost invariant causal objection and final sentence. Reading now assigns the six existing skills to main point, inference, evidence that would test a claim, rhetorical function, two supported statements and sentence selection. Alternative roles refer to actual sentences in that passage. Every reading explanation contains one or more quotations from the stimulus. Hypothetical follow-up evidence is presented as a proposed test.
- The targeted test caught stale clue strings after wording changes. The corrected clues now have exact matches in the stems.

## Remaining review queue

The sample file lists every flagged ID by category. All 2,500 remain open for independent language review. This includes 700 pair substitutions and 900 blank-logic checks. The option-length heuristic flagged 59 records, including three reserved screens. A length signal alone does not determine correctness. Some distractors rely on reversal or unsupported scope and may be easy to eliminate. Specificity of option feedback also varies.

The protected pool has 74 separate source constructions across 114 screens. No dedicated construction is used in ordinary practice. The ordinary pool still depends on 59 recurring constructions. In particular, 142 ordinary passage groups reuse five study designs. Treat their repetitions as practice with related examples. Distinct surface wording does not demonstrate independent transfer or support a claim of 20 comparably independent mocks.

Run `npm test -- tests/verbal.test.ts` for ID and version coverage, preserved group sizes, source and quotation checks, the reserved inventory, and negative tests with corrupted keys and fabricated reading evidence. Those tests check structural consistency. They cannot rule out plausible alternative readings.
