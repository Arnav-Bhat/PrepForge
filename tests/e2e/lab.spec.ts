import { test, expect, type Page } from '@playwright/test'
async function task(page: Page, type: string, text: string) {
  await page.goto('/writing')
  await page.getByLabel('Question type').selectOption(type)
  await page.getByText('Timed session').click()
  await page.getByText('Start session').click()
  await expect(page.getByText('Show hint 1')).toHaveCount(0)
  await page.getByLabel('Response', { exact: false }).first().fill(text)
  await page.getByText('Submit section').click()
  await page.waitForURL('**/results/**')
  await expect(page.getByText('Self-review', { exact: true })).toBeVisible()
  await expect(page.getByText('Revision desk')).toBeVisible()
}
test('offline rubric, revision, timed writing tasks, Build a Sentence and a failed optional provider', async ({
  page,
  context,
}) => {
  test.setTimeout(100000)
  page.setDefaultTimeout(12000)
  page.on('dialog', (d) => d.accept())
  await page.goto('/lab')
  await expect(page.getByRole('heading', { name: 'Language lab' })).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await context.setOffline(true)
  const draft = 'I believe that teaching works because feedback helps.'
  await task(page, 'issue', draft)
  await expect(page.getByText('Request AI feedback')).toHaveCount(0)
  await page.locator('.feedback input[type=checkbox]').first().check()
  await page.getByLabel('Self-rating').selectOption('3')
  await expect(page.getByLabel('Self-rating')).toHaveValue('3')
  await page.reload()
  await expect(page.getByLabel('Self-rating')).toHaveValue('3')
  await expect(page.locator('.feedback input[type=checkbox]').first()).toBeChecked()
  await page.getByText('Revise this draft').click()
  const response = page.locator('textarea').first()
  await expect(response).toHaveValue(draft)
  await response.fill(draft + ' For example, my class revised a history project twice.')
  await page.getByText('Submit section').click()
  await expect(page.getByText(/Compare draft/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'TOEFL iBT' })).toHaveCount(0)
  await page.goto('/lab')
  await page.getByRole('button', { name: 'TOEFL iBT' }).click()
  await expect(page.getByRole('button', { name: 'TOEFL iBT' })).toHaveAttribute('aria-pressed', 'true')
  await task(page, 'email', 'Dear Coordinator, I need help with the appointment. Thank you, Sam.')
  await task(
    page,
    'discussion',
    'I agree because this helps students. For example, my class needed two more workshops.',
  )
  const url = page.url()
  await page.goto('/practice')
  await page.getByLabel('Question type').selectOption('build_sentence')
  await page.getByLabel('Questions').fill('1')
  await page.getByText('Start practice').click()
  await page.locator('fieldset button').first().click()
  await page.getByText('Submit section').click()
  await expect(page.getByText('Correct answer', { exact: true })).toBeVisible()
  await context.setOffline(false)
  await page.goto('/settings')
  await page.getByLabel('Provider', { exact: false }).selectOption('Gemini')
  await page.getByLabel('Model', { exact: true }).fill('fixture')
  await page.getByLabel('API key', { exact: true }).fill('local-test-only')
  await page.getByText('Enable AI').click()
  await page.route('https://generativelanguage.googleapis.com/**', (route) =>
    route.fulfill({ status: 429, headers: { 'access-control-allow-origin': '*' }, body: '{}' }),
  )
  await page.goto(url)
  await page.getByText('Request AI feedback').click()
  await expect(page.getByText(/AI unavailable/)).toBeVisible()
  await expect(page.getByText('Revision desk')).toBeVisible()
})
