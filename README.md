# PrepForge 2

A single-learner GRE and 2026 TOEFL study workspace. Practise from original templates, take timed adaptive simulations, review the evidence behind a mistake and schedule another retrieval. All core workflows run without an account, API key or application server.

**Unofficial practice platform — not affiliated with or endorsed by ETS.**

[Release audit](docs/RELEASE_AUDIT.md) · [Verification](VERIFICATION_REPORT.md) · [Inventory](CONTENT_COVERAGE.md) · [Sources](docs/EXAM_SPEC_SOURCES.md)

![Desktop dashboard](docs/dashboard.png)

[Mobile view](docs/mobile.png) · [Dark theme](docs/dark.png)

## Start on Windows, macOS or Linux

Use Node 24 LTS and npm. The supported minimum is Node 22.13. Run these commands from the folder containing package.json. On Windows, open PowerShell in that folder. If PowerShell restricts npm.ps1, use npm.cmd for the same commands.

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite. The repository includes the generated assessment bank, forms, study guides and sharded dictionary. Use a recent Chrome or Edge browser. Testing uses installed Chrome.

## Production and offline use

```powershell
npm run build
npm run preview
```

Open the preview URL, normally [localhost on port 4173](http://localhost:4173), and let the cache finish. In **Content packs**, check the cache and install the dictionary if you want the full index. Use your browser’s Install command. Future visits use the installed cache. Development and preview ports have **separate browser storage**. Use the same address and browser profile each day. To move progress, export from the old origin and restore at the new one. Vite preview is for local use. Hosting requires HTTPS, root paths and an index.html history fallback.

## First session

1. Select GRE or TOEFL iBT. In Settings, choose study time, rest days and optional goals. Skipping setup leaves dates unset.
2. Start with Playbook or take a baseline module under Section tests. Daily study budgets retrieval, a lesson and a timed practice block.
3. In practice, reveal a hint or check a response. In a simulation the submitted module locks. Finish the session to see the review.
4. Select a missed question to see its evidence, method and lesson. Practise the suggested drills and revisit Mistakes when due.
5. Save individual dictionary senses and study them in Vocabulary. The default index includes 150 starter entries. The full local installation is optional.
6. Full mocks offer protected forms and seeded assembly. Related frames recur even with unseen item IDs. Use these for rehearsal. Model difficulty and timing thresholds have no official calibration.

## Records and media

Dexie stores profile, sessions, events, answers, drafts, reviews, ratings, recordings and personal packs in IndexedDB. Clearing site data can erase everything. Keep regular **Settings → Export progress** backups. Restore merges by ID, retaining existing records. Replacement downloads a recovery file first. Export each recording separately before clearing storage. Neither provider credentials nor the immutable dictionary are in the JSON backup.

For speaking, grant microphone access when prompted. Install a local English voice in the operating system for simulated speech. The app offers manual transcription, word edit comparisons and rubric-based self-review. It cannot assess pronunciation. See [media notes](docs/OFFLINE_AND_MEDIA.md).

## Estimates and optional providers

Independent first attempts update a bounded logistic estimate per objective section. Ranges require at least eight observations. Writing and speaking use personal ratings when available. Incomplete sections leave overall estimates incomplete. See [method and limitations](docs/SCORING_AND_DIAGNOSIS.md).

Under Settings choose an optional provider, supply a text model and personal restricted key and explicitly enable it. Test requests and feedback may cost money. A browser-local key is exposed to scripts running in that origin. Keep AI disabled on shared or untrusted devices. Provider restrictions or CORS may prevent requests. No background service relays data. See [privacy](docs/PRIVACY.md).

## Maintain and verify

```powershell
npm run typecheck
npm run lint
npm test
npm run validate
npm run build
npm run test:e2e
npm run verify
```

Run verification on a machine with installed Chrome and a free localhost port 4198. Test data lives in isolated browser contexts and a simulated in-memory database. The production build generates the service worker and icons.

Edit original authoring data under content or create a versioned JSON pack. Regenerate using `npm run content:generate`, then `npm run mocks:assemble` and `npm run verify`. Reassembly is required to reserve benchmark IDs. See [authoring](docs/CONTENT_AUTHORING.md), [validation](docs/GENERATION_AND_VALIDATION.md), [dictionary](docs/DICTIONARY_AND_LICENSES.md), [architecture](docs/ARCHITECTURE.md), [forms](docs/MOCK_ASSEMBLY_AND_EXPOSURE.md) and [study rules](docs/DAILY_LEARNING_AND_MASTERY.md).

## Release scope

The measured outputs are a mix of numerical variants and composition from shared authored frames. Recurring language, grammar alternatives, distractor plausibility, audio fidelity and formal test validity require further review. This build does not claim complete independent exam-item coverage. See [known limitations and remaining gates](docs/RELEASE_AUDIT.md).
