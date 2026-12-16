import fs from 'node:fs'
import {protectedIndex} from '../src/engine/exposure'
import {formIds} from '../src/engine/forms'
import { type Form,type Q, type Guide, unique } from '../src/domain'
import { inventory } from './inventory'
import { eligible } from '../src/engine/skills'
import { violations } from '../src/engine/audit'
import { verifyMath } from '../src/engine/mathCheck'
const dir = process.env.PREPFORGE_STAGE === 'yes' ? '.cache/staging/' : 'public/bank/'
const read = (name: string) => JSON.parse(fs.readFileSync(dir + name + '.json', 'utf8'))
const bank: Q[] = read('manifest').files.flatMap(read)
const lessons: Guide[] = read('lessons'),
  refs = new Set(lessons.map((l) => l.id))
const start = performance.now()
const { counts, metrics, positions, clusters } = inventory(bank)
const byId = new Map(bank.map((q) => [q.id, q]))
const problems:string[]=[]
const forms:Form[]=read('forms'),examIds=new Set(forms.flatMap(formIds))
const protectedPools=forms.filter(f=>f.protected).map(f=>{
const items=bank.filter(q=>q.protected===f.id)
return {id:f.id,match:protectedIndex(items)}
})
const collisions:{id:string,match:string}[]=[]
for(const pool of protectedPools){
 for(const q of bank){
 if(q.protected===pool.id)continue
 const hit=pool.match(q)
 if(!hit)continue
 collisions.push({id:q.id,match:hit})
 if(!q.quality?.neighbor)problems.push(q.id+' near reserved '+hit)
 }
}
for(const lesson of lessons)if(lesson.exampleIds?.some(id=>!byId.get(id)?.quality?.demonstration||byId.get(id)?.protected))problems.push('Lesson reference '+lesson.id)
const routes=forms.flatMap(f=>Object.entries(f.blocks).flatMap(([block,branches])=>Object.entries(branches).map(([branch,ids])=>{
 const qs=ids.map(id=>byId.get(id)!)
 return {form:f.id,block,branch,slots:qs.reduce((s,q)=>s+q.slots,0),demand:Number((qs.reduce((s,q)=>s+q.quality!.level,0)/qs.length).toFixed(2))}
})))
for (const q of bank) {
  if (
    (!eligible(q) &&
      !q.quality?.neighbor &&
      !q.quality?.flags.includes('Arithmetic load · skill drill only')) ||
    (q.quality?.reserved && !q.protected) ||
    violations(q, refs).length ||
    (q.section === 'Quant' && !verifyMath(q))
  )
    problems.push(q.id + ' failed quality gate')
  if (
    (q.protected || q.quality?.neighbor) &&
    lessons.some((l) =>
      l.examples.some(
        (e) =>
          e.includes(q.stem) &&
          e.includes(q.explanation) &&
          (q.audio ? e.includes(q.audio.turns.join(' ')) : !q.passage || e.includes(q.passage)) &&
          (!q.data || e.includes(q.data.values.join(', '))),
      ),
    )
  )
    problems.push(q.id + ' example leakage')
}
for (const { kind, ids } of clusters) {
  if (['normalized', 'prompt', 'reordered'].includes(kind))
    problems.push('Duplicate ' + kind + ' ' + ids.join())
  if (
    ['passage', 'script'].includes(kind) &&
    unique(ids.map((id) => byId.get(id)!.protected || '')).length > 1
  )
    problems.push('Shared reserved media or passage ' + ids.join())
}
const summary = Object.entries(Object.groupBy(bank, (q) => q.type)).map(([type, items]) => {
  const qs = items!
  return {
    type,
    n: qs.length,
    slots: qs.reduce((n, q) => n + q.slots, 0),
    templates: unique(qs.map((q) => q.quality!.template)).length,
    families: unique(qs.map((q) => q.quality!.family)).length,
    levels: [1, 2, 3, 4, 5].map((x) => qs.filter((q) => q.quality!.level === x).length),
  }
})
const data = { counts, metrics, positions, summary, clusters, problems, collisions, routes }
if (!process.argv.includes('--check')) fs.writeFileSync(dir + 'audit.json', JSON.stringify(data))
else if (JSON.stringify(data) !== JSON.stringify(read('audit')))
  throw Error('Bank audit out of date. Run npm run audit:content')
const row = (cells: unknown[]) => '| ' + cells.join(' | ') + ' |'
fs.writeFileSync(
  'CONTENT_DIVERSITY_REPORT.md',
  [
    '# Content diversity and assessment exposure',
    '',
    'The V2 snapshot in docs/V2-inventory.json covered 14,030 screens and all 14,750 response opportunities. It had 300 different passage texts and 1,620 spoken scripts. Its 535 candidate near-match groups involved 1,806 screens. Counts include intentionally shared stimuli and repeatable reasoning drills.',
    '',
    ...Object.entries(counts).map(([key, value]) => '- ' + key + ' · ' + value),
    '',
    'The '+forms.length+' shipped forms reference '+examIds.size+' distinct screens including unused adaptive branches. Each GRE route delivers 55 response opportunities and each TOEFL route 120. The exhaustive reserved comparison identified '+collisions.length+' matches outside their originating pools. Matches are listed in audit.json. The routes array records actual mean demand per branch. Assembled branches may tie or reverse when the eligible inventory is thin.',
    '',
    '## Coverage by task',
    '',
    row(['Task', 'Screens', 'Slots', 'Template labels', 'Family labels', 'L1–5 screens']),
    row(['---', '---:', '---:', '---:', '---:', '---']),
    ...summary.map((s) => row([s.type, s.n, s.slots, s.templates, s.families, s.levels.join(' / ')])),
    '',
    'Template labels represent named source constructions. A label can include several surface forms. Family labels reflect the primary reasoning operation and interaction. Neither measure establishes semantic independence. Writing and speaking counts measure exact prompts, including individual interview questions.',
    '',
    '## Reuse candidates',
    '',
    row(['Signature', 'Clusters', 'Screens affected', 'Largest', 'Across exposure pools', 'Example IDs']),
    row(['---', '---:', '---:', '---:', '---:', '---']),
    ...metrics.map((m) => row([m.kind, m.clusters, m.affected, m.largest, m.cross, m.sample.join(', ')])),
    '',
    'Complete ID clusters and answer position frequencies are in public/bank/audit.json. The cross-pool column includes shared templates between ordinary practice and a protected form or across protected forms. The same passage across questions within one testlet is expected. Generic spoken instructions and simple within-testlet repeats are excluded from candidate counts. Other repeated stems may still be instructions. The separate reserved gate compares all same-task stimuli to every reserved stimulus. Language matches at 0.76 trigram Jaccard or identical name masks and their complete groups are withheld. Quant stimuli meeting the same similarity threshold are also withheld. Parameter substitutions below the threshold remain drills unless excluded for arithmetic load. Zero groups are omitted.',
    '',
    'Normalized prompts use Unicode folding and normalized spacing and case. Choices are also sorted to check reordering. Numeric and capitalized-name masks detect substitutions and overmatch sentence openings. Template IDs track common argument and grammar frames. For near matches we index word trigrams of the full stimulus, keep the first eight postings per type and trigram, and retain the highest candidate above or at 0.76 Jaccard similarity. This bounded search can miss pairs and cannot certify meaning.',
    '',
    '## Correct selection counts by displayed position',
    '',
    ...Object.entries(positions).map(([type, counts]) => '- ' + type + ' · ' + counts.join(' / ')),
    '',
    'Each approved selection counts once, including all keys in multiple selection. Inspect uneven distributions and choice length cues in the editorial queue.',
  ].join('\n'),
)
console.log(
  'Full inventory and quality checks ms',
  Math.round(performance.now() - start),
  counts,
  metrics.map((m) => [m.kind, m.cross]),
)
if (problems.length) throw Error(problems.length + ' problems ' + problems.slice(0, 10).join('; '))
