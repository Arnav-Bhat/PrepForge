import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import type { Q, Form } from '../../src/domain'
const read = <T>(file: string): T[] => JSON.parse(fs.readFileSync('public/bank/' + file + '.json', 'utf8'))
test('two unseen GRE mocks take upper branches and give a persistent comparable series', async ({ page }) => {
  test.setTimeout(210000)
  page.setDefaultTimeout(11000)
  page.on('dialog', (d) => d.accept())
  const bank = new Map([...read<Q>('quant'), ...read<Q>('gre')].map((q) => [q.id, q]))
  const forms = read<Form>('forms').filter((f) => f.protected && f.exam === 'GRE')
  expect(forms.length).toBeGreaterThanOrEqual(2)
  for (const form of forms.slice(0, 2)) {
    await page.goto('/mocks')
    await page
      .locator('main section')
      .filter({ hasText: form.id })
      .getByRole('button', { name: 'Start mock', exact: true })
      .click()
    for (const [block, routes] of Object.entries(form.blocks)) {
      await page.getByText('Begin section').click()
      const items = routes.base || routes.upper
      for (const [j, id] of items.entries()) {
        await expect(page.locator('.exam header h2')).toHaveText(
          block + ' · ' + (j + 1) + ' / ' + items.length,
        )
        const section = page.locator('.exam section')
        if (block === 'Issue') {
          await section
            .locator('textarea')
            .first()
            .fill(
              'I agree in part. A rule may ensure fair access while ignoring unequal resources. A school can lend devices before it requires online assignments.',
            )
        } else {
          const q = bank.get(id)!
          await expect(section.locator('h2.prose')).toHaveText(q.stem)
          const input = q.interaction
          if (input.kind === 'blanks') {
            for (const [idx, group] of input.groups.entries())
              await section
                .locator('fieldset')
                .nth(idx)
                .locator('input')
                .nth(group.findIndex((o) => o.id === q.answer[idx]))
                .check()
          } else if ('options' in input) {
            for (const [idx, option] of input.options.entries())
              if (q.answer.includes(option.id)) await section.locator('input').nth(idx).check()
          } else {
            for (const [idx, val] of q.answer[0].split('/').entries())
              await section.locator('input').nth(idx).fill(val)
          }
        }
        if (j < items.length - 1) await page.getByRole('button', { name: 'Next', exact: true }).click()
      }
      await page.getByText('Submit section').click()
    }
    await expect(page.getByText('Verbal · upper route')).toBeVisible()
    await expect(page.getByText('Quant · upper route')).toBeVisible()
    await expect(page.getByText('Combined · 340 / 340', { exact: true })).toBeVisible()
  }
  await page.goto('/analytics')
  await expect(page.getByLabel('Scores in date order · 340, 340')).toBeVisible()
  await expect(page.getByText('Mean of last 2 · 340', { exact: true })).toBeVisible()
  await page.screenshot({ path: '.cache/ui-trend.png' })
})
