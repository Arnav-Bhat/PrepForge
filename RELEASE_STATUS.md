# PrepForge 1.1.0 · private release

17 December 2026. No publication or deployment. Product scope frozen. See [student acceptance](FEATURE_ACCEPTANCE.md), [Windows](docs/WINDOWS.md), [installation and recovery](docs/INSTALL.md) and [artifact manifest](release-candidate.json).

## Checkpoints

- 0d2dca3 preserved the previous web release. 4536bc4 added evidence-gated score histories and locked compatible Tauri dependencies. 0d5fc71 added recovery and independent reassessment.
- 1b7004e repaired session scope, audio readiness and settings. a605747 consolidated student interactions and laptop layouts. 990fb0c fixed learner switching and note persistence and added upper-branch mock verification.
- Windows blocked an optional Tauri bundling plugin. The replacement uses plain NSIS 3.13 and a Microsoft signature-verified x64 WebView2 offline installer. No protection settings changed. PowerShell module discovery was fixed for invocation from Node. Retried the packaging step successfully using the final compiled application.

## Verification

- npm run verify and npm run perf exited 0. Typecheck, lint, production build, validation, 95 tests in 23 files, 31 Chrome workflows, 56,700 Quant checks. No bank or dictionary regeneration.
- Content validation reported zero structural errors and three warnings. The existing reference index is 14,091 entries below the earlier target. Human semantic review and independent difficulty and TOEFL timing calibration remain open. Estimates are instructional and unofficial.
- Installed and updated in place on this Windows x64 host with WebView2 present. Offline application and learner transfer passed. The user confirmed the incorrect microphone selection was resolved. No signing, second host, missing-runtime install or uninstall trial. Browser and native storage are separate. Save recordings individually.
- Source de8744b. Verified all 169 ZIP entries against the production tree. The extracted application reloaded offline, restored an autosaved timed draft, showed the model and estimate, completed a quiz, saved a dictionary sense and exported JSON. Simulated microphone playback and discard passed. Native bookmark isolation and restart passed. No pending code or packaging work.
