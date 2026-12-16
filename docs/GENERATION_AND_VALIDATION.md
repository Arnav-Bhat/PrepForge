# Generation and validation

Default seed 20261216. Use `npm run content:generate`, `npm run mocks:assemble` and `npm run validate` in sequence. Keep a copy of reviewed source data before changing it. The CLI materializes exactly the outputs reported, independent of paid services.

```powershell
npm run content:generate -- --exam gre --section quant --n 5000 --seed 20261216 --output .cache/numerical
npm run content:generate -- --exam toefl --section writing --type build_sentence --n 1000 --seed 20261216 --output .cache/grammar
npm run gen:questions -- --exam gre --section quant --topic percentages --difficulty 3 --n 20 --output .cache/sample
npm run content:report
node node_modules/tsx/dist/cli.mjs scripts/perf.ts
```

Quant batches support --resume using a matching checkpoint in .cache. Parameter deduplication uses the displayed problem and chart values. Each mathematical template has a separate equality, inverse or domain invariant. The sweep recomputes every key and tests option uniqueness. This shares the template registry and is weaker than a fully independent external solver. Some operations yield isomorphic problems even with distinct parameters. Difficulty labels remain heuristic.

The content report checks structural contracts, exact canonical duplicates, lesson links, interaction keys, evidence, slots and quotas. Dictionary validation checks file hashes, lexical schemas, unique sense and synset counts and notices. Forms are independently enumerated. Review warnings remain visible in CONTENT_REPORT.md. Code success applies to these mechanical checks only.
