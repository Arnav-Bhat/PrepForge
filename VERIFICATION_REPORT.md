# Engineering verification archive

For the current 1.1.0 build, use [feature acceptance](FEATURE_ACCEPTANCE.md) and [release status](RELEASE_STATUS.md). The following verification and native prerequisite results describe earlier revisions.

## V2 recovery

On 16 December 2026 the interrupted npm run verify log ended with 12 passing browser tests. An independent rerun exited 0, including 17 unit and integration tests and 12 browser tests using Chrome, a simulated microphone and browser speech fixtures. Typecheck, lint, validation, build and offline packaging passed. Validation reported three warnings covering lexical size, editorial review and difficulty or timing. Physical devices and provider services were outside this run.

## V5 candidate · 17 December 2026

The application tree at 1a9dfb3 passed npm run verify on Windows x64, Node 24.21.0 and npm 11.19.0. A separate clean npm ci and npm audit succeeded. The final gate exited 0.

| Check | Result |
| --- | --- |
| Typecheck and lint | Passed |
| Schema, diversity and assets | 0 structural errors. Three warnings for a 14,091-entry reference gap, semantic review of similar generated contexts and uncalibrated challenge or timing. |
| Dictionary and forms | Manifest check passed. Validated 180 GRE paths and 80 TOEFL paths, including three reserved forms. |
| Unit and integration | 87 passed across 21 files |
| Production build | 5.51 seconds, 164 files and 113,186,459 bytes before packaging, 72 offline files. Main script 321.21 kB, 106.43 kB gzipped. |
| Chrome | 24 passed in 3.4 minutes. Included a full protected GRE mock and all nine TOEFL blocks, timed recovery, offline reload and dictionary, mobile and desktop layouts, profile migration and isolation, restore, pack rollback, staged feedback, media failures and credential isolation. |
| Independent sweep | npm run perf exited 0. See [measurements](PERFORMANCE_REPORT.md) for the 56,700 Quant checks and synthetic history timings. |
| Native | npm run desktop:build exited 1 at cargo metadata. npm run desktop:check exited 1. See [Windows prerequisites](docs/WINDOWS.md). |

The Chrome suite uses simulated capture and controlled speech fixtures. Service worker testing covers offline browser sessions. Physical audio, OS-level PWA installation, WebView, unsigned installer behavior, clean-machine upgrades and uninstall, hosted CI, external feedback services and blind examiner review are unverified. See [manual acceptance](MANUAL_ACCEPTANCE.md) and the [ledger](RELEASE_STATUS.md). Counts above are from the final gate only.
