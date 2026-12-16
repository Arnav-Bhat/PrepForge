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
