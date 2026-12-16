# Authoring

Use original questions, claims, evidence and response plans. Official sources guide mechanics only. The pipe-delimited UTF-8 files in content are authoring sources. Each row describes a teaching example, context, research design, campus event, or language constraint. Compilers produce runtime JSON. Stable question and option IDs are independent of display position. Never change a released answer under an existing version.

For a local pack, export or create a JSON object with id, version, license and questions. Use a complete question from public/bank as a schema reference and write a new item with distinct ID, fingerprint, wording, rationale and key. Use the lesson IDs in lessons.json. Imported packs cannot mark themselves protected. The browser checks supported types, option references and lesson compatibility and restricts imports to skill practice. Content removal retains snapshots of prior sessions.

Optional generation uses `npm run review:questions -- --provider OpenAI --exam gre --section verbal --type equivalence --topic pairing --n 1` after configuring environment variables. It makes a paid request. Use a supported text model. Outputs stay in content/review. Inspect reasoning, every distractor and competing interpretations before explicit local promotion with `npm run review:questions -- --file path/to/candidates.json --approve yes`. Approved local packs still enter the app as skill material. No workflow automatically promotes AI drafts to examinations.

Check context, agreement, rationale, permissible token orders, bias and difficulty manually. Validation catches exact duplicates and structural inconsistencies. It cannot demonstrate that every alternate reading is implausible.
