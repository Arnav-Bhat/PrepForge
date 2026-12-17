import { test, expect } from '@playwright/test'
test('GRE recovery and targeted remediation', async ({ page }) => {
  page.on('dialog', (d) => d.accept())
  await page.goto('/dashboard')
  await page.getByRole('button', { name: 'Skip', exact: true }).click()
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: 'docs/dashboard.png' })
  await page.goto('/sectional')
  await page.getByText('Start section').click()
  await page.getByText('Begin section').click()
  const prompt = await page.locator('.exam h2.prose').innerText()
  const bank = (await (await page.request.get('/bank/quant.json')).json()) as import('../../src/domain').Q[]
  const q = bank.find((x) => x.stem === prompt)!
  if (!('options' in q.interaction)) throw Error('Expected multiple choice')
  const index = q.interaction.options.findIndex((x) => !q.answer.includes(x.id))
  await page.locator('input[type=radio]').nth(index).check()
  await page.getByText(/Review · 11 unanswered/).waitFor()
  await page.reload()
  await expect(page.locator('input[type=radio]').nth(index)).toBeChecked()
  await page.getByText('Next', { exact: true }).click()
  await page.getByText('Submit section').click()
  await expect(page.getByText('Likely cause', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: /^1 ×/ }).click()
  await expect(page.getByText('Practise 3 follow-up drills')).toBeVisible()
  await page.getByText(/Related lesson/).click()
  await expect(page.getByText('Recognize the pattern')).toBeVisible()
  await page.goto('/mistakes')
  await page.reload()
  await expect(page.getByText('View analysis').first()).toBeVisible()
})
test('route sweep on desktop and mobile', async ({ page }) => {
  test.setTimeout(210000)
  const failures: string[] = []
  page.on('pageerror', (e) => failures.push(e.message))
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/dashboard')
    await page.locator('main h1').waitFor()
    if (width === 390) await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({ path: width===390?'docs/mobile.png':'.cache/desktop.png', fullPage: true })
    const links = await page.locator('aside a').evaluateAll((el) => el.map((a) => a.getAttribute('href')!))
    for (const path of links) {
      await page.goto(path)
      await page.locator('main h1').waitFor()
      if (await page.evaluate(() => document.body.scrollWidth > window.innerWidth + 1))
        failures.push(path + width)
    }
  }
  expect(failures).toEqual([])
})
