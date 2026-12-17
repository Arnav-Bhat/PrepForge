# Architecture

React Router mounts a persistent study shell and a separate exam screen. Routes load feature components with dynamic imports. The shell uses Zustand for interface state and immutable content. Dexie live queries read personal state. Runtime Zod contracts are in src/domain.ts.

| Area | Location | Responsibility |
|---|---|---|
| Content | scripts, content, public/bank | Compile authored contexts and validated math to local JSON |
| Rules | src/config | Section order, deadlines, score mapping, diagnostic vocabulary |
| Sessions | src/engine/session.ts | Create and transition, apply deadlines and score once inside a read/write transaction |
| Evidence | src/engine/grading.ts | Exact fractions, independent blank evaluation, trap priority and SRS |
| Selection | src/engine/forms.ts and study.ts | Seeded quota assembly, daily budgeting and estimates |
| Persistence | src/db.ts and backup.ts | Local schema versions, recovery and import |
| Media | src/features/Media.tsx | Local speech and recording lifecycle |
| Optional network | src/providers/ai.ts | Explicit text requests and output parsing |

Each run stores item snapshots, a revision, per-question active time, events, flags and a module deadline. Multiple tabs writing the same revision cannot both finalize. An old tab receives a reload instruction. A browser cannot provide proctoring.

Bank JSON is external to the JS bundle. The application currently fetches all three assessment files at startup. It indexes only selected lexical data in React. The full dictionary is imported to IndexedDB in verified batches. Performance at 50,000 records is tested for storage and selected engine operations only. Some dashboard and analysis queries still load full histories.

## Local learners and upgrades

The original database remains prepforge-v2. The default learner uses it in place with unchanged IDs and versioned Dexie upgrades. Other learners use prepforge-learner- plus a random UUID. Only the words and meta tables in the original database serve every learner. The bundled files are shared. Imported practice packs, decisions, sessions, progress, audio and preferences belong to one learner. Removing the shared dictionary affects everyone. Names and the active identifier live in the validated prepforge.learners.v1 local storage record. An invalid record stops startup without deleting data. Preserve the browser profile and recover its last valid index before trying again.

Switching uses a Web Lock, rejects concurrent tabs, waits on a transaction spanning the learner tables, checks for a strict assessment and reloads into the new database. Credentials use an identity-specific key. Session-only keys are cleared when leaving. This prevents ordinary accidental mixing. Other people with access to the browser can switch profiles. Use different OS accounts for confidential work.

Progress schema 3 still reads schema 2. Import previews record counts and version. The 400 MB file cap is an upper bound, not a guarantee of sufficient memory. Merging retains existing IDs. Divergent sessions with the same ID are rejected to keep answers consistent. Replacement confirms intent, exports a recovery JSON and changes progress in one transaction. Audio, the profile directory, provider credentials and dictionary cache are separate. Store audio files privately. An active practice draft survives export. A strict deadline continues running. Transfer a finished assessment when possible.

For recovery use an empty learner first, confirm lesson history and schedule, and keep the original installation. On upgrade failure, close all tabs and reopen the previous application build at the same origin before restoring a known good backup. IndexedDB upgrades are transactional. Do not delete browser storage to fix a migration.
