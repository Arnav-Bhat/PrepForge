import type { Q } from '../domain'
export function canonical(q: Q) {
  return [
    q.exam,
    q.type,
    q.passage,
    q.audio?.turns.join(' '),
    q.stem,
    q.data?.values,
    q.interaction.kind === 'tokens'
      ? q.interaction.tokens
          .map((t) => t.text)
          .sort()
          .join(' ')
      : '',
  ]
    .join(' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}
