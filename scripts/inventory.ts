import { type Q, unique } from '../src/domain'
import { auditClusters, normalize } from '../src/engine/diversity'
export function inventory(bank: Q[]) {
  const { clusters, positions } = auditClusters(bank),
    language = bank.filter((q) => q.section !== 'Quant')
  const byId = new Map(bank.map((q) => [q.id, q]))
  const counts = {
    screens: bank.length,
    slots: bank.reduce((s, q) => s + q.slots, 0),
    quant: bank.length - language.length,
    quantFamilies: unique(bank.filter((q) => q.section === 'Quant').map((q) => q.skill)).length,
    languageFrames: unique(language.map((q) => q.quality?.template).filter(Boolean)).length || null,
    passages: unique(bank.flatMap((q) => (q.passage ? [normalize(q.passage)] : []))).length,
    scripts: unique(bank.flatMap((q) => (q.audio ? [normalize(q.audio.turns.join(' '))] : []))).length,
    writingPrompts: unique(bank.filter((q) => q.interaction.kind === 'essay').map((q) => normalize(q.stem)))
      .length,
    speakingPrompts: unique(
      bank.filter((q) => q.section === 'Speaking').map((q) => normalize(q.audio!.turns.join(' '))),
    ).length,
    interviewSets: unique(bank.filter((q) => q.type === 'interview').map((q) => q.group)).length,
    scoredSlots: bank
      .filter((q) => !['essay', 'record'].includes(q.interaction.kind))
      .reduce((s, q) => s + q.slots, 0),
    open: bank.filter((q) => ['essay', 'record'].includes(q.interaction.kind)).length,
    grammarFrames: unique(bank.filter((q) => q.type === 'build_sentence').map((q) => q.quality?.template))
      .length,
    clusters: unique(bank.map((q) => q.quality?.cluster)).length,
    withheld: bank.filter((q) => q.quality?.neighbor).length,
    protected: bank.filter((q) => q.protected).length,
  }
  const metrics = Object.entries(Object.groupBy(clusters, (c) => c.kind)).map(([kind, list]) => {
    const groups = list!,
      ids = unique(groups.flatMap((c) => c.ids)),
      cross = groups.filter((c) => new Set(c.ids.map((id) => byId.get(id)!.protected || 'drill')).size > 1)
    return {
      kind,
      clusters: groups.length,
      affected: ids.length,
      largest: groups[0].ids.length,
      cross: cross.length,
      sample: groups[0].ids.slice(0, 3),
    }
  })
  return { counts, metrics, positions, clusters }
}
