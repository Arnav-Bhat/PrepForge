# Dictionary and licensing

The [official OEWN download page](https://en-word.net/downloads) distinguishes standard and proper-name editions. The direct archive host failed DNS resolution. The pinned [TreeHouse Creations data package](https://www.npmjs.com/package/@treehousecreations/oewn-data/v/2025.0.0) redistributes [Open English Wordnet 2025](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition). It bounds related concept lists. The upstream package index declares 135,969 entries and 185,129 senses. After de-duplicating lookup aliases by sense ID and grouping satellites with adjectives the app has 135,909 lemma–POS records, 128,009 case-preserving lemmas, 127,311 normalized forms, 52,913 multiword lemmas, 185,129 senses and 107,519 synsets. There are 91 data shards.

SHA-256 of the npm archive is b4892698ac3ae89ccd602723909bb85d193b07581214cc9c4b2ac0da4bf4a289. With Node 24 and tar on PATH, run the following sequence.

```powershell
npm run dictionary:fetch
npm run dictionary:import -- --file .cache/treehousecreations-oewn-data-2025.0.0.tgz
npm run dictionary:build
npm run dictionary:validate
npm run dictionary:report
```

The fetch command reuses a matching cached file. The importer accepts only the pinned archive, verifies all 256 compressed buckets, streams records to intermediate storage and writes attribution files. The build sorts the normalized entries in memory. Existing learner records are separate. A browser installation can resume after cancellation from verified shard checkpoints. No incomplete graph is exposed as installed.

Curriculum selection requires a plain lower-case headword and an example or a synonym. Filters remove many specialized, archaic and offensive senses. Authored priority words, grammatical features, example availability, sense count and definition clues affect rank. Length shifts the GRE and TOEFL priority orders in different directions. The first 1,000, next 2,000 and final 7,000 entries form tiers 1–3. The two priority sets contain 5,000 and 3,000 with 2,788 in common. This experimental ranking has no measured test-frequency basis.

See [notices](../THIRD_PARTY_NOTICES.md) and the included [license](../public/dictionary/LICENSE.md).
