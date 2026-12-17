import { test, expect } from '@playwright/test'
test('offline section estimate requires a submitted rating, persists across reload and stays separate from mocks', async ({
  page,
  context,
}) => {
  test.setTimeout(55000)
  page.on('dialog', (d) => d.accept())
  await page.goto('/sectional')
  await page.getByLabel('Standalone module').selectOption('Issue')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await context.setOffline(true)
  await page.getByText('Start section', { exact: true }).click()
  await page.getByText('Begin section').click()
  await page
    .locator('textarea')
    .first()
    .fill(
      'I disagree because equal access matters. For example, an open library allows learners with different incomes to compare sources. Yet opening hours can constrain access.',
    )
  await page.getByText('Submit section').click()
  await expect(page.getByText('Analytical Writing · Unavailable')).toBeVisible()
  await page.getByLabel('Self-rating').selectOption('3.5')
  await expect(page.getByText('Analytical Writing · 3.5 / 6')).toBeVisible()
  await page.goto('/analytics')
  await page.getByText('Issue · standalone module').click()
  await expect(page.getByText('Analytical Writing · 3.5 / 6')).toBeVisible()
  await expect(page.getByText(/No full mock yet/)).toBeVisible()
  await expect(page.getByText(/Combined · [0-9]+/)).toHaveCount(0)
  await page.reload()
  await page.getByText('Issue · standalone module').click()
  await expect(page.getByText('Analytical Writing · 3.5 / 6')).toBeVisible()
})
test('repeated misses lead to guided recovery then an independent scheduled quiz', async ({ page }) => {
  test.setTimeout(85000)
  page.on('dialog', (d) => d.accept())
  await page.clock.install()
  for (let i = 0; i < 3; i++) {
    await page.goto('/practice')
    await page.getByLabel('Question type').selectOption('numeric')
    await page.getByRole('combobox', { name: 'Skill', exact: true }).selectOption('percentages')
    await page.getByLabel('Questions', { exact: true }).fill('1')
    await page.getByText('Start practice').click()
    await page.getByLabel('Your answer').fill('-100')
    await page.getByText('Submit section').click()
    await page.waitForURL('**/results/**')
  }
  await page.goto('/daily')
  await page.getByText('Start guided recovery').click()
  await page.getByText('Show hint 1').click()
  await page.getByText('Submit section').click()
  await page.waitForURL('**/results/**')
  await page.goto('/planner')
  await expect(page.getByText(/Independent reassessment ·/)).toBeVisible()
  await page.clock.fastForward(4 * 86400000)
  await page.goto('/daily')
  await page.getByText('Start independent reassessment').click()
  await expect(page.getByText('Submit section')).toBeVisible()
  await expect(page.getByText('Show hint 1')).toHaveCount(0)
})
