# Content diversity and assessment exposure

The V2 snapshot in docs/V2-inventory.json covered 14,030 screens and all 14,750 response opportunities. It had 300 different passage texts and 1,620 spoken scripts. Its 535 candidate near-match groups involved 1,806 screens. Counts include intentionally shared stimuli and repeatable reasoning drills.

- screens · 14702
- slots · 15422
- quant · 7672
- quantFamilies · 63
- languageFrames · 231
- passages · 300
- scripts · 1620
- writingPrompts · 400
- speakingPrompts · 700
- interviewSets · 50
- scoredSlots · 14322
- open · 1100
- grammarFrames · 20
- clusters · 1239
- withheld · 75
- protected · 351

The 40 shipped forms reference 4720 distinct screens including unused adaptive branches. Each GRE route delivers 55 response opportunities and each TOEFL route 120. The exhaustive reserved comparison identified 48 matches outside their originating pools. Matches are listed in audit.json. The routes array records actual mean demand per branch. Assembled branches may tie or reverse when the eligible inventory is thin.

## Coverage by task

| Task | Screens | Slots | Template labels | Family labels | L1–5 screens |
| --- | ---: | ---: | ---: | ---: | --- |
| numeric | 4230 | 4230 | 46 | 46 | 1348 / 2213 / 637 / 32 / 0 |
| comparison | 239 | 239 | 3 | 3 | 0 / 123 / 84 / 16 / 16 |
| fraction | 334 | 334 | 3 | 3 | 143 / 159 / 16 / 0 / 16 |
| data | 382 | 382 | 4 | 4 | 302 / 16 / 32 / 16 / 16 |
| multiple | 239 | 239 | 3 | 3 | 143 / 48 / 16 / 16 / 16 |
| single | 2248 | 2248 | 47 | 47 | 672 / 1160 / 352 / 64 / 0 |
| equivalence | 700 | 700 | 51 | 1 | 0 / 0 / 700 / 0 / 0 |
| completion | 900 | 900 | 69 | 2 | 0 / 170 / 377 / 237 / 116 |
| comprehension | 900 | 900 | 13 | 6 | 0 / 0 / 300 / 448 / 152 |
| issue | 100 | 100 | 24 | 1 | 0 / 0 / 0 / 0 / 100 |
| academic | 450 | 450 | 3 | 1 | 0 / 420 / 30 / 0 / 0 |
| talk | 480 | 480 | 3 | 1 | 0 / 0 / 400 / 80 / 0 |
| words | 80 | 800 | 2 | 1 | 0 / 0 / 75 / 5 / 0 |
| daily | 300 | 300 | 3 | 1 | 280 / 20 / 0 / 0 / 0 |
| announcement | 240 | 240 | 3 | 1 | 0 / 240 / 0 / 0 / 0 |
| conversation | 400 | 400 | 5 | 1 | 0 / 280 / 120 / 0 / 0 |
| response | 480 | 480 | 12 | 1 | 0 / 480 / 0 / 0 / 0 |
| build_sentence | 1000 | 1000 | 20 | 20 | 0 / 500 / 500 / 0 / 0 |
| repeat | 500 | 500 | 10 | 1 | 300 / 200 / 0 / 0 / 0 |
| email | 150 | 150 | 6 | 1 | 0 / 0 / 100 / 50 / 0 |
| discussion | 150 | 150 | 5 | 1 | 0 / 0 / 0 / 150 / 0 |
| interview | 200 | 200 | 2 | 1 | 0 / 0 / 200 / 0 / 0 |

Template labels represent named source constructions. A label can include several surface forms. Family labels reflect the primary reasoning operation and interaction. Neither measure establishes semantic independence. Writing and speaking counts measure exact prompts, including individual interview questions.

## Reuse candidates

| Signature | Clusters | Screens affected | Largest | Across exposure pools | Example IDs |
| --- | ---: | ---: | ---: | ---: | --- |
| family | 104 | 14702 | 700 | 70 | se0, se1, se2 |
| template | 208 | 14616 | 174 | 86 | rc8-0, rc8-1, rc8-2 |
| number mask | 151 | 7671 | 143 | 65 | q-probability-20261216, q-probability-20261217, q-probability-20261218 |
| near stimulus | 201 | 1310 | 29 | 14 | rc8-2, rc13-2, rc18-2 |
| stem | 500 | 1000 | 2 | 10 | build0, build25 |

Complete ID clusters and answer position frequencies are in public/bank/audit.json. The cross-pool column includes shared templates between ordinary practice and a protected form or across protected forms. The same passage across questions within one testlet is expected. Generic spoken instructions and simple within-testlet repeats are excluded from candidate counts. Other repeated stems may still be instructions. The separate reserved gate compares all same-task stimuli to every reserved stimulus. Language matches at 0.76 trigram Jaccard or identical name masks and their complete groups are withheld. Quant stimuli meeting the same similarity threshold are also withheld. Parameter substitutions below the threshold remain drills unless excluded for arithmetic load. Zero groups are omitted.

Normalized prompts use Unicode folding and normalized spacing and case. Choices are also sorted to check reordering. Numeric and capitalized-name masks detect substitutions and overmatch sentence openings. Template IDs track common argument and grammar frames. For near matches we index word trigrams of the full stimulus, keep the first eight postings per type and trigram, and retain the highest candidate above or at 0.76 Jaccard similarity. This bounded search can miss pairs and cannot certify meaning.

## Correct selection counts by displayed position

- comparison / 4 · 60 / 59 / 60 / 60
- multiple / 4 · 46 / 45 / 52 / 143
- single / 5 · 693 / 294 / 646 / 615 / 0
- multiple / 7 · 12 / 20 / 13 / 19 / 15 / 17 / 32
- multiple / 8 · 2 / 3 / 4 / 9 / 5 / 5 / 4 / 16
- multiple / 6 · 22 / 19 / 18 / 19 / 18 / 36
- equivalence / 6 · 236 / 241 / 228 / 231 / 230 / 234
- completion / 3 · 597 / 576 / 577
- completion / 5 · 39 / 40 / 44 / 39 / 38
- comprehension / 5 · 150 / 152 / 147 / 148 / 153
- comprehension / 3 · 102 / 98 / 100
- academic / 4 · 109 / 117 / 112 / 112
- talk / 4 · 117 / 120 / 122 / 121
- daily / 4 · 74 / 77 / 74 / 75
- announcement / 4 · 52 / 65 / 62 / 61
- conversation / 4 · 95 / 105 / 99 / 101
- response / 4 · 118 / 120 / 123 / 119

Each approved selection counts once, including all keys in multiple selection. Inspect uneven distributions and choice length cues in the editorial queue.