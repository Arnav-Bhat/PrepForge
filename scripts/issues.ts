import type { Q } from '../src/domain'
import { rows } from './semantic'
export function improveIssues(bank: Q[]) {
  const items = rows('issues')
  const prompts = bank.filter((q) => q.type === 'issue')
  for (const [index, [topic, claim, support, limit, caseStudy]] of items.entries()) {
    const q = prompts[index]
    Object.assign(q, {
      version: '3.0.0',
      source: 'PrepForge Issue 3 / ' + topic,
      stem:
        claim +
        '\n\nDiscuss the extent to which you agree. Explain how specific circumstances affect your position.',
      explanation: support + ' ' + limit + ' ' + caseStudy,
      model:
        'Planning example · ' +
        support +
        ' ' +
        caseStudy +
        ' Address this objection — ' +
        limit +
        ' End by specifying a condition that narrows your claim.',
      fast:
        'Identify what the recommendation assumes about ' +
        topic +
        '. Test the assumption in two contrasting cases.',
      hints: [
        'Identify the claim about ' + topic,
        'Find the strongest qualifying word.',
        'Compare a case that supports the claim with one that limits it.',
        support,
        support + ' ' + limit + ' ' + caseStudy,
      ],
    })
  }
}
