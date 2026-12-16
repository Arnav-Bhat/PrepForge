import { shuffle, spec, unique, type Exam, type Form, type Q } from '../domain'
import { eligible, levelOf } from './skills'
const quota: Record<string, Record<string, number>> = {
  Issue: { issue: 1 },
  'Quant I': { single: 3, numeric: 4, comparison: 1, fraction: 1, multiple: 1, data: 2 },
  'Quant II': { single: 4, numeric: 5, comparison: 2, fraction: 1, multiple: 1, data: 2 },
  'Verbal I': { completion: 4, equivalence: 2, comprehension: 6 },
  'Verbal II': { completion: 5, equivalence: 4, comprehension: 6 },
  'Reading I': { words: 20, daily: 5, academic: 5 },
  'Reading II': { words: 10, daily: 5, academic: 5 },
  'Listening I': { response: 10, conversation: 6, announcement: 6, talk: 8 },
  'Listening II': { response: 7, conversation: 4, announcement: 2, talk: 4 },
  Build: { build_sentence: 10 },
  Email: { email: 1 },
  Discussion: { discussion: 1 },
  Repeat: { repeat: 7 },
  Interview: { interview: 4 },
}
export const branches = (block: string) =>
  block.endsWith(' II')
    ? block.startsWith('Reading') || block.startsWith('Listening')
      ? ['lower', 'upper']
      : ['lower', 'standard', 'upper']
    : ['base']
export function assemble(
  exam: Exam,
  bank: Q[],
  seed: number,
  seen = new Set<string>(),
  protect = false,
  only?: string,
): Form {
  const pool = bank.filter(
    (q) =>
      q.exam === exam &&
      !q.protected &&
      eligible(q) &&
      (!q.quality?.reserved || protect) &&
      (!protect || q.section !== 'Verbal' || !!q.quality?.reserved),
  )
  const groups = Object.values(Object.groupBy(pool, (q) => q.group || q.id)) as Q[][]
  const byType = Object.groupBy(groups, (g) => g[0].type)
  const used = new Set<string>(),
    blocks: Form['blocks'] = {}
  for (const block of only ? [only] : spec.order[exam]) {
    blocks[block] = {}
    for (const branch of branches(block)) {
      const target = branch === 'lower' ? 1 : branch === 'upper' ? 3 : 2,
        out: Q[] = []
      for (const [type, n] of Object.entries(quota[block])) {
        let left = n
        const candidates = shuffle(byType[type] ?? [], ++seed)
        while (left > 0) {
          const level = target === 2 ? [2, 1, 3, 2, 2][out.length % 5] : target
          const cost = (g: Q[]) =>
            Number(protect && g.some((q) => q.quality!.flags.includes('Length cue'))) * 10 +
            Number(g.some((q) => seen.has(q.id))) * 100 +
            Math.abs(levelOf(g[0]) - (level === 1 ? 2 : level === 2 ? 3 : 4)) * 3 +
            Number(out.some((q) => q.quality?.template === g[0].quality?.template)) * 4 +
            Number(out.some((q) => q.skill === g[0].skill))
          let pick: Q[] | undefined,
            score = Infinity
          for (const g of candidates) {
            if (used.has(g[0].id) || g.reduce((s, x) => s + x.slots, 0) > left) continue
            const position = n - left
            if (
              type === 'single' &&
              position < 3 &&
              g[0].topic !== ['Arithmetic', 'Algebra', 'Geometry'][position]
            )
              continue
            if (protect && type === 'issue' && !g[0].source.startsWith('PrepForge Issue 3')) continue
            if (protect && type === 'completion') {
              const sizes =
                branch === 'base'
                  ? [1, 2, 3, 1]
                  : branch === 'lower'
                    ? [1, 2, 3, 1, 2]
                    : branch === 'standard'
                      ? [1, 2, 3, 2, 3]
                      : [1, 2, 3, 3, 3]
              if (g[0].answer.length !== sizes[position]) continue
            }
            if (type === 'completion' && position < 3 && g[0].answer.length !== position + 1) continue
            if (
              type === 'build_sentence' &&
              out.some((q) => Math.floor(q.seed! / 50) === Math.floor(g[0].seed! / 50))
            )
              continue
            if (
              type === 'equivalence' &&
              out.some((q) => q.type === type && q.explanation === g[0].explanation)
            )
              continue
            if (type === 'data' && g.length !== 2) continue
            const c = cost(g)
            if (c < score) {
              pick = g
              score = c
              if (!score) break
            }
          }
          if (!pick)
            throw Error(
              'Insufficient ' + type + ' for ' + block + ' ' + branch + ' · missing ' + left + ' slots',
            )
          out.push(...pick)
          for (const q of pick) {
            used.add(q.id)
            left -= q.slots
          }
        }
      }
      if (block === 'Repeat') out.sort((x, y) => x.audio!.seconds - y.audio!.seconds)
      blocks[block][branch] = out.map((q) => q.id)
    }
  }
  const ids = [...used]
  return {
    id: exam + '-' + seed,
    seed:
      seed -
      Object.entries(blocks).reduce(
        (s, [k, b]) => s + Object.keys(b).length * Object.keys(quota[k]).length,
        0,
      ),
    exam,
    blocks,
    protected: protect,
    overlap: ids.filter((id) => seen.has(id)).length,
  }
}
export const formIds = (f: Form) => unique(Object.values(f.blocks).flatMap((v) => Object.values(v).flat()))
export function validateForm(f: Form, bank: Q[]) {
  const byId = new Map(bank.map((q) => [q.id, q])),
    groups = Object.groupBy(bank, (q) => q.group || q.id)
  let paths: string[][] = [[]]
  for (const block of spec.order[f.exam]) {
    const variants = branches(block).map((k) => {
      const ids = f.blocks[block]?.[k]
      if (!ids) throw Error('Missing route ' + block)
      const qs = ids.map((id) => byId.get(id)!)
      if (
        qs.some(
          (q) =>
            !q ||
            q.exam !== f.exam ||
            !eligible(q) ||
            (q.quality?.reserved && !f.protected) ||
            q.section !== spec.modules[block].section ||
            (q.protected && q.protected !== f.id),
        )
      )
        throw Error('Ineligible item')
      if (qs.reduce((s, q) => s + q.slots, 0) !== spec.modules[block].slots) throw Error('Slot mismatch')
      for (const [t, n] of Object.entries(quota[block]))
        if (qs.filter((q) => q.type === t).reduce((s, q) => s + q.slots, 0) !== n) throw Error('Quota ' + t)
      if (block.startsWith('Quant') && unique(qs.map((q) => q.topic)).length !== 4)
        throw Error('Missing Quant topic')
      if (
        block.startsWith('Verbal') &&
        unique(qs.filter((q) => q.type === 'completion').map((q) => q.answer.length)).length !== 3
      )
        throw Error('Incomplete blank coverage')
      if (block === 'Build' && unique(qs.map((q) => Math.floor(q.seed! / 50))).length !== 10)
        throw Error('Repeated construction family')
      for (const q of qs)
        if (q.group) {
          const expected = groups[q.group]!.map((x) => x.id),
            start = ids.indexOf(expected[0])
          if (start < 0 || ids.slice(start, start + expected.length).join() !== expected.join())
            throw Error('Split testlet ' + q.group)
        }
      return ids
    })
    paths = paths.flatMap((p) => variants.map((v) => [...p, ...v]))
  }
  for (const path of paths)
    if (unique(path.map((id) => byId.get(id)!.fingerprint)).length !== path.length)
      throw Error('Duplicate in route')
  return paths.length
}
