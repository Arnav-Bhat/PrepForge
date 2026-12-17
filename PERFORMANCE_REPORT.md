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

## Frozen release rerun

Windows x64 build 26300, Node 24.21.0 and npm 11.19.0. The V5 run measured 89 ms for mastery and 175 ms for planning on the same synthetic workload versus 213 ms and 289 ms during F. Node RSS measured 374 MiB versus 387 MiB. The 56,700-check sweep took 1,117 ms and the structural pass 249 ms. A thousand generated and checked items took 70 ms. These runs had different background loads. Do not infer a speedup. Phase F installed the full index in 8,166 ms and looked up a term after offline reload in 1,001 ms. The V5 Chrome run measured 1,496 ms to the fresh dashboard, 8,102 ms for index installation and 986 ms for lookup including offline reload.
