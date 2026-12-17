# Authoring

Use original questions, claims, evidence and response plans. Official sources guide mechanics only. The pipe-delimited UTF-8 files in content are authoring sources. Each row describes a teaching example, context, research design, campus event, or language constraint. Compilers produce runtime JSON. Stable question and option IDs are independent of display position. Never change a released answer under an existing version.

## Portable practice packs

1. Write only original or licensed material. Record the actual permissions in `license`, authorship and origin in `manifest.provenance`, and the source of each question in `source`. Check redistribution terms before sharing. These declarations are supplied by authors and carry no independent verification.
2. Create a UTF-8 JSON object with a stable `id`, release `version`, `license`, `questions` and `manifest`. Copy the following manifest structure, using the installed content version shown in Content packs and the exact ordered question IDs.

   ```json
   {
     "format": 1,
     "compatibility": "3.0.0",
     "provenance": "Original classroom exercise by the local author",
     "questionIds": ["classroom-pct-01"]
   }
   ```

3. Follow `Question` in `src/domain.ts`. Use the lesson IDs in `public/bank/lessons.json`. Give new or edited material a distinct ID and fingerprint. Check each solution independently and review hints, distractors, timing, accessibility and bias. Avoid copying protected prompts or variants. Limit each release to 10,000 questions and 20 MB including its manifest.
4. In **Content packs**, import the file into a local profile. Legacy files without a manifest receive one on export after validation. Invalid files are rejected before saving. An incompatible stored pack is quarantined at startup. Reserved, protected, draft, retired and quarantined items cannot be imported. Author review metadata survives export. The learner sees only locally checked practice items. In **Content Quality Studio**, record a reason and hold doubtful questions to block the entire group from new sessions. Review decisions remain local to the profile.
5. Export the active release before replacing or removing it. To update, import the same pack ID with a different version and confirm. The previous release is saved with the replacement in one transaction. **Roll back** revalidates and swaps those releases. Export includes only the active release. Removal drops both releases but retains historical snapshots, which prevent reuse of an ID for changed material. A failed validation leaves installed data intact.

Optional generation uses `npm run review:questions -- --provider OpenAI --exam gre --section verbal --type equivalence --topic pairing --n 1` after configuring environment variables. It makes a paid request. Use a supported text model. Outputs stay in content/review. Inspect reasoning, every distractor and competing interpretations before explicit local promotion with `npm run review:questions -- --file path/to/candidates.json --approve yes`. Approved local packs still enter the app as skill material. No workflow automatically promotes AI drafts to examinations.

Check context, agreement, rationale, permissible token orders, bias and difficulty manually. Validation catches exact duplicates and structural inconsistencies. It cannot demonstrate that every alternate reading is implausible.
