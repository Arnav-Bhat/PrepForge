# Local performance observations

17 December 2026. One Windows checkout running Node 24 with other validation in progress. Reproduce using `node node_modules/tsx/dist/cli.mjs scripts/perf.ts` against the distributed bank. Elapsed times vary with disk cache, machine and browser. These observations do not establish minimum system requirements.

| Work | Time |
| --- | ---: |
| Read and parse 14,702 screens in Node | 308 ms |
| Generate and check 1,000 Quant items | 68 ms |
| Generate and verify 300 seeds at each of three parameters for 63 Quant families | 1,449 ms |
| Apply structural checks across the bank | 444 ms |
| Full inventory and diversity validation | 4,328 ms |
| Build a mixed 60-minute day, mean of ten | 68 ms |
| Assemble and check a form, mean of twenty | 52 ms |
| Compute 85 skill summaries from 50,000 synthetic attempts | 213 ms |
| Build a day using the same history | 289 ms |

Node resident memory after the sequence was 387 MiB. The synthetic run reuses question objects. It excludes IndexedDB deserialization, React rendering, hardware playback and model loading. The UI still fetches complete histories on some routes. Performance on a physical 8 GB laptop with 50,000 independent stored snapshots remains unverified. The dictionary is loaded in verified shards. Full installation is separate from the app cache. No inference runtime ships with the product.

A regression test checks 120 draft edits. Keystrokes update the live answer, and completed versions are retained as separate submissions. Storing intermediate full-text copies for every keystroke would have made the event log grow quadratically.
