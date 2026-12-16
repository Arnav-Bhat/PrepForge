import fs from 'node:fs'
import { gre, reservedVerbal, verbalFrame } from './semantic'
import { semanticFlags } from '../src/engine/audit'
import { allOptions } from '../src/domain'

// Maintainer-only sample. Never import this file in the app or copy the output into public/.
const bank = gre().filter((q) => q.section === 'Verbal')
const lexical = new Map(bank.filter((q) => !q.group).map((q) => [verbalFrame(q), q]))
const sample = [...lexical.values(), ...bank.filter((q) => q.group && Number(q.group.slice(2)) < 13)]
const queue = bank.flatMap((q) => semanticFlags(q).map((flag) => ({ flag, id: q.id })))
const flags = Object.fromEntries(
  Object.entries(Object.groupBy(queue, (q) => q.flag)).map(([flag, rows]) => [flag, rows!.map((r) => r.id)]),
)
const items = sample.map((q) => ({
  id: q.id,
  version: q.version,
  skill: q.skill,
  legacyDifficulty: q.difficulty,
  frame: verbalFrame(q),
  reserved: reservedVerbal(q),
  passage: q.passage,
  stem: q.stem,
  choices: (q.interaction.kind === 'blanks' ? q.interaction.groups : [allOptions(q)]).map((group) =>
    group.map((o) => ({ text: o.text, key: q.answer.includes(o.id) })),
  ),
  explanation: q.explanation,
}))
fs.writeFileSync(
  'content/verbal-review.json',
  JSON.stringify(
    { review: 'Codex self-review sample. All flags remain open for independent review.', items, flags },
    null,
    2,
  ) + '\n',
)
console.log(
  items.length,
  'review screens',
  Object.fromEntries(Object.entries(flags).map(([flag, ids]) => [flag, ids.length])),
)
