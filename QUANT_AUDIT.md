# Quant audit for PrepForge 3

## Scope and reproducibility

The 49 retained families use all 7,000 tuples from `content/quant-seeds.json`. Fourteen additional families each use 48 consecutive seeds starting at 20261216 with band 1 + (offset modulo 3). All 7,672 question IDs and prompt fingerprints are distinct. Parameter variations within a family still share a template.

Before regeneration I compared each of the 7,000 V2 keys with V3, decoding selected option IDs to their displayed values. All agreed. Every V3 rendering has version 3.0.0 because wording, teaching and option sets changed. The ID remains q-skill-seed. Historical reviews must use the stored attempt version and snapshot, since a distractor ID alone need not refer to the same text in later versions. The generator has no attempt-writing or migration path.

Run `node node_modules/vitest/vitest.mjs run tests/quant.test.ts tests/quant-regression.test.ts`. Both files passed, seven tests in total. They cover 300 seeds per family with rotating bands, all 7,672 schema-parsed release candidates, invalid inputs, deliberately altered prompts and keys, four comparison outcomes per family per band, paired displays, and boundary examples. A separate direct sweep of seeds 0–299 at every band passed 56,700 verifyMath checks. These sets overlap.

## How the keys were checked

The generator uses bounded positive inputs. A second solver reads printed values, options and chart data. It does not receive a template's key or proof function. An additional regeneration comparison detects altered prompts, charts, parameters, explanations, hints and options. The solver depends on the supported English rendering and shared exact rational grading. This is code-based verification by the same project, without an independent human reviewer.

| Families | Domain, units and cross-check |
| --- | --- |
| percentages, successive, reverse, discount, net_price | Rates per hundred apply to the current base. Recompute monetary changes, reverse the growth ratio, expand the profit expression and search original whole-dollar prices by forward billing in cents. |
| interest, compound, ratio, weighted, mixture_weight | Separate interest from principal, iterate annual balances, recover the complementary share, pool head counts and balance price deviations per kilogram. |
| work, speed, mixtures, estimate, budget | Add throughput, subtract signed positions, weight volumes, compare integer grams with adjacent kilogram totals, enumerate affordable whole packs including fees. |
| divisibility, remainders, factorization, gcd, lcm, multiples | Count positive multiples below the bound, divide with an integer quotient, strip powers of two using BigInt, apply Euclid, search multiples and test every displayed choice. |
| linear, systems, quadratic, inequalities, absolute, integer_points | Invert the linear equation, eliminate the other unknown, take the larger quadratic-formula branch, search the first feasible integer from zero for positive generated boundaries, enumerate roots and apply both interval and congruence tests. |
| exponents, roots, expansion, functions, sequences, translation | Divide exact BigInt powers, take nonnegative roots, recover a linear coefficient at ±1, expand the composition, iterate the recurrence and subtract the flat fare before dividing by the distance rate. |
| angles, triangles, similarity, pythagoras, circles, perimeter, volume, polygon, surface | Check straight angles, half base times perpendicular height, linear scale, squared legs, disk subtraction, recovered dimensions, cubic units, exterior turns summing to 360° and individually present faces with any area price. |
| coordinates, slope, distance | Average horizontal endpoints, divide paired coordinate changes with nonzero run, and use Euclidean distance. |
| mean, median, range, spread, mode, percentile | Balance deviations, sort observations, maximize pairwise gaps, cancel the common shift from every deviation, expand possible frequency tables and split strict score groups from ties. |
| probability, conditional, without_replacement, permutations, combinations | Restrict the denominator to eligible outcomes. Enumerate unordered distinct pairs independently of ordered-draw formulas. Count each role assignment separately where required. Rational answers are compared exactly. |
| table, change, trend, order_target | Use the shared April–June counts, preserving signed changes. Search the least integer satisfying the strict growth comparison or inclusive four-month average. The 48 new pairs share an orders group and the same underlying values. |

## Quantitative comparison proofs

Each family supports A greater, B greater, equality and varying relations. The tests force every branch. The argument for a fixed relation covers the entire allowed domain.

- **comparison**. Divide both quantities by the positive width. The constrained length lies above, below or exactly at the equality threshold. In the unrestricted positive case half and twice the threshold are admissible and have opposite signs of the difference.
- **cancellation**. For positive h, the quotient (x² − h²)/(x − h) equals x + h everywhere except h. Keep that exclusion. After the shift and optional negation, the difference is ±(x + k), where k is positive. Its sign follows from the specified side of −k, reversing under negation. With no side restriction, −k − 1 and −k + 1 are both allowed and give opposite signs. The verifier checks the polynomial root at the hole and reconstructs the resulting affine function.
- **quadratic_comparison**. Multiplication by the positive denominator squared reduces the test to comparing n² with the threshold square. Bounds on absolute n prove the fixed cases. When zero and a magnitude beyond the threshold are both allowed, these two witnesses disprove any fixed relation. The verifier checks every integer in the finite interval.

## Difficulty, teaching and limits

Legacy bands 1–3 remain recipe selectors. The five-level estimates depend on the required operations and constraints in `mathTeaching.ts`. For example the trend family moves from signed subtraction to a difference of changes to solving a strict ratio inequality over integers. Generated sizes alone do not raise the estimate.

| Level | Count | Practice budget in seconds |
| --- | ---: | ---: |
| 1 · foundational | 2,608 | 60 |
| 2 · application | 3,719 | 80 |
| 3 · integration | 1,137 | 100 |
| 4 · analysis | 144 | 120 |
| 5 · synthesis | 64 | 135 |

Budgets and ratings are instructional estimates. The bank remains weighted toward foundational and application practice. Each hint sequence gives a concept label, relevant clue, strategy, first step and full solution. The lesson delimiter in the absolute-value explanation was repaired. Examples of checked edge cases include an exact zero remainder, a signed loss, a negative missing observation, a strict integer threshold at 54 requiring 55, and 3.500 kg rounding to 4 kg.

Each of the 2,248 single-choice items has four distinct wrong values. The generator filters duplicate or unsuitable candidate values. Of 8,992 wrong choices, 261 use a small arithmetic offset when fewer than four modeled mistakes survive. These explanations identify the offset and show the solution. Their plausibility, the wording of the modeled mistakes, the instructional budgets and fastest methods still need human and learner review. Automated checks establish key consistency but cannot determine which distractors students actually find tempting.
