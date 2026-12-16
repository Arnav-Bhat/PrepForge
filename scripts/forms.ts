import { withholdNeighbors } from '../src/engine/exposure'
import { requires,ordinary } from '../src/engine/skills'
import fs from 'node:fs'
import { assemble, validateForm, formIds } from '../src/engine/forms'
import { TestForm, type Form, type Q } from '../src/domain'
const dir = process.env.PREPFORGE_STAGE === 'yes' ? '.cache/staging/' : 'public/bank/',
  read = (x: string) => JSON.parse(fs.readFileSync(dir + x + '.json', 'utf8')),
  write = (x: string, d: unknown) => fs.writeFileSync(dir + x + '.json', JSON.stringify(d))
const args = process.argv.slice(2),
  arg = (k: string) => (args.includes('--' + k) ? args[args.indexOf('--' + k) + 1] : '')
const m = read('manifest'),
  parts: Q[][] = m.files.map(read),
  bank = parts.flat(),
  byId = new Map(bank.map((q) => [q.id, q]))
const check = args.includes('--validate')
let forms: Form[] = m.forms ? read('forms') : []
for (const exam of ['GRE', 'TOEFL'] as const) {
  if (arg('exam') && arg('exam').toUpperCase() !== exam) continue
  if (!check) {
    forms = forms.filter((f) => f.exam !== exam)
    for (const q of bank)
      if (q.exam === exam) {
        delete q.protected
        if (q.quality) delete q.quality.neighbor
      }
    const seen = new Set<string>()
    for (let i = 0; i < Number(arg('n') || 20); i++) {
      const f = assemble(
        exam,
        bank,
        Number(arg('seed') || 20261216) + i * 3571,
        seen,
        i < (exam === 'GRE' ? 2 : 1),
      )
      validateForm(f, bank)
      for (const id of formIds(f)) {
        if (f.protected) byId.get(id)!.protected = f.id
        seen.add(id)
      }
      forms.push(f)
      if (f.protected) withholdNeighbors(bank.filter((q) => q.exam === exam))
    }
  }
  const pool = forms.filter((f) => f.exam === exam),
    signatures = new Set(pool.map((f) => JSON.stringify(f.blocks)))
  if (pool.length !== signatures.size || !pool.length) throw Error('Duplicate or missing forms')
  const all = pool.flatMap(formIds)
  if (new Set(all).size !== all.length) throw Error('Overlapping form IDs')
  for (const f of pool)
    if (f.protected && formIds(f).some((id) => byId.get(id)?.protected !== f.id))
      throw Error('Unreserved protected ID')
  const paths = pool.reduce((a, f) => a + validateForm(TestForm.parse(f), bank), 0)
  console.log({
    exam,
    forms: pool.length,
    paths,
    protected: pool.filter((f) => f.protected).length,
    overlap: pool.map((f) => f.overlap),
  })
}
if (!check) {
  const lessons = read('lessons') as import('../src/domain').Guide[]
  for(const q of bank)if(q.quality)delete q.quality.demonstration
  for (const l of lessons) {
    l.prerequisite=requires[l.id]?.[0]||''
    const candidates = bank.filter((q) => q.lesson === l.id && ordinary(q))
    if (!candidates.length) throw Error('Missing lesson pool ' + l.id)
    l.exampleIds=candidates.slice(0,2).map(q=>q.id)
    for(const q of candidates.slice(0,2))q.quality!.demonstration=true
    l.examples = candidates.slice(0, 2).map((q) =>
      [
        q.passage,
        q.audio?.turns.join(' '),
        q.data?.values.join(', '),
        q.stem,
        q.explanation,
        q.model,
        'options' in q.interaction
          ? q.interaction.options
              .filter((o) => q.answer.includes(o.id))
              .map((o) => o.text)
              .join(', ')
          : q.interaction.kind === 'blanks'
            ? q.interaction.groups
                .flat()
                .filter((o) => q.answer.includes(o.id))
                .map((o) => o.text)
                .join(', ')
            : q.section === 'Quant'
              ? q.answer.join()
              : '',
      ]
        .filter(Boolean)
        .join(' '),
    )
    if (l.section === 'Quant') {
      const q = candidates[0]
      l.method = q.fast
    }
  }
  write('lessons', lessons)
  parts.forEach((part, i) => write(m.files[i], part))
  write('forms', forms)
  write('manifest', { ...m, forms: true })
}
