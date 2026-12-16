import { allOptions, type Q } from '../domain'
import { canonical } from './canonical'
export const normalize = (s: string) =>
  s.normalize('NFKC').toLowerCase().replace(/[“”"]/g, '').replace(/[’]/g, "'").replace(/\s+/g, ' ').trim()
export const maskNumbers = (s: string) => normalize(s).replace(/\d+(?:[.,]\d+)*/g, '#')
export const maskNames = (s: string) => normalize(s.replace(/\b[A-Z][a-z]{2,}(?: [A-Z][a-z]+)*\b/g, '@'))
export const grams = (s: string) => {
  const a = normalize(s).split(' ')
  return new Set(a.length < 3 ? [s] : a.slice(2).map((w, j) => a[j] + ' ' + a[j + 1] + ' ' + w))
}
export function similarity(a: Set<string>, b: Set<string>) {
  let common = 0
  for (const key of a) if (b.has(key)) common++
  return common / (a.size + b.size - common)
}
export const stimulus = (q: Q) =>
  [
    q.passage,
    ...(q.audio?.turns || []),
    q.stem,
    q.data?.values,
    q.interaction.kind === 'tokens'
      ? q.interaction.tokens
          .map((t) => t.text)
          .sort()
          .join(' ')
      : '',
  ]
    .filter(Boolean)
    .join(' ')
export function auditClusters(bank: Q[]) {
  const groupById = new Map(bank.map((q) => [q.id, q.group || q.id]))
  const index = new Map<string, string[]>(),
    pairs = new Map<string, Set<string>>(),
    shingles = new Map<string, Set<string>>(),
    postings = new Map<string, string[]>()
  const add = (kind: string, key: string, id: string) => {
    if (!key) return
    const k = kind + '|' + key
    const a = index.get(k) || []
    a.push(id)
    index.set(k, a)
  }
  const positions: Record<string, number[]> = {}
  const optionOrders = new Map<string, string>()
  for (const q of bank) {
    const body = stimulus(q),
      raw = normalize(body),
      base = q.type + ' ' + raw
    add('prompt', canonical(q), q.id)
    add('normalized', base, q.id)
    if (!['response', 'repeat', 'interview'].includes(q.type) && !q.passage && !q.audio && !q.data)
      add('stem', normalize(q.stem), q.id)
    if (/\d/.test(body)) add('number mask', q.type + ' ' + maskNumbers(body), q.id)
    if (q.section !== 'Quant' && maskNames(body).includes('@'))
      add('entity mask', q.type + ' ' + maskNames(body), q.id)
    if (q.passage) add('passage', normalize(q.passage), q.id)
    if (q.audio) add('script', normalize(q.audio.turns.join(' ')), q.id)
    add('family', q.quality?.family || q.skill, q.id)
    add('template', q.quality?.template || '', q.id)
    const opts = allOptions(q).map((o) => normalize(o.text))
    if (opts.length) {
      const key = base + '|' + [...opts].sort().join('|')
      add('reordered', key, q.id)
      optionOrders.set(q.id, opts.join('|'))
      for (const group of q.interaction.kind === 'blanks' ? q.interaction.groups : [allOptions(q)]) {
        const label = q.type + ' / ' + group.length
        const counts = (positions[label] ??= Array(group.length).fill(0))
        group.forEach((o, i) => {
          if (q.answer.includes(o.id)) counts[i]++
        })
      }
    }
    const chunks = grams(raw)
    const hits = new Map<string, number>()
    for (const g of chunks) {
      const k = q.type + ' ' + g
      const ids = postings.get(k) || []
      for (const id of ids) hits.set(id, (hits.get(id) || 0) + 1)
      if (ids.length < 8) {
        ids.push(q.id)
        postings.set(k, ids)
      }
    }
    let best = '',
      score = 0
    for (const [id, n] of hits) {
      if (groupById.get(id) === groupById.get(q.id)) continue
      if (n < Math.max(1, chunks.size * 0.25)) continue
      const s = similarity(chunks, shingles.get(id)!)
      if (s > score) {
        score = s
        best = id
      }
    }
    if (score >= 0.76) {
      const a = pairs.get(best) || new Set([best])
      a.add(q.id)
      pairs.set(best, a)
    }
    shingles.set(q.id, chunks)
  }
  const clusters: { kind: string; ids: string[] }[] = []
  for (const [key, ids] of index) {
    const kind = key.split('|')[0]
    if (['passage', 'script'].includes(kind) && new Set(ids.map((id) => groupById.get(id))).size === 1)
      continue
    if (ids.length < 2 || (kind === 'reordered' && new Set(ids.map((id) => optionOrders.get(id))).size === 1))
      continue
    clusters.push({ kind, ids })
  }
  for (const ids of pairs.values()) clusters.push({ kind: 'near stimulus', ids: [...ids] })
  return { clusters: clusters.sort((a, b) => b.ids.length - a.ids.length), positions }
}
