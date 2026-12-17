import { type Q } from '../domain'
import { grams, maskNames, normalize, similarity, stimulus } from './diversity'
function surface(q: Q) {
  const common = q.passage || q.audio?.turns.join(' ')
  return normalize(common || stimulus(q))
}
function signature(q: Q) {
  const text = surface(q)
  return {
    text,
    words: grams(text),
    mask: maskNames(q.passage || q.audio?.turns.join(' ') || stimulus(q)),
    q,
  }
}
// Exhaustive comparison against the small reserved pool, independently of the bounded discovery index.
export function protectedIndex(items: Q[]) {
  const roots = Object.groupBy(items.filter((q) => q.protected).map(signature), (x) => x.q.type)
  const exact = new Map(items.filter((q) => q.protected).map((q) => [surface(q), q.id]))
  return (q: Q) => {
    const a = signature(q)
    if (exact.has(a.text)) return exact.get(a.text)
    for (const b of roots[q.type] || []) {
      if (q.id === b.q.id) return b.q.id
      if (a.text === b.text || q.fingerprint === b.q.fingerprint) return b.q.id
      if (q.section === 'Quant') {
        if (similarity(a.words, b.words) >= 0.76) return b.q.id
        if (q.skill === b.q.skill && q.params && q.params.join() === b.q.params?.join()) return b.q.id
        continue
      }
      if (a.mask === b.mask || similarity(a.words, b.words) >= 0.76) return b.q.id
    }
    return undefined
  }
}
export function withholdNeighbors(bank: Q[]) {
  const match = protectedIndex(bank)
  const groups = new Map<string, string>()
  for (const q of bank) {
    if (q.protected) continue
    const hit = match(q)
    if (hit) groups.set(q.group || q.id, hit)
  }
  for (const q of bank) {
    const hit = groups.get(q.group || q.id)
    if (hit && q.quality) q.quality.neighbor = hit
  }
  return groups
}
