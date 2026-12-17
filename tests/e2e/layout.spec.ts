import { test, expect } from '@playwright/test'
test('study layouts at six viewports in both themes, keyboard navigation and offline context', async ({
  page,
  context,
}) => {
  test.setTimeout(180000)
  const widths = [
    [1440, 900],
    [1366, 768],
    [1366, 650],
    [1280, 720],
    [768, 1024],
    [390, 844],
  ]
  page.on('dialog', (d) => d.accept())
  const started = Date.now()
  await page.goto('/dashboard')
  await page.locator('main h1').waitFor()
  console.log('Fresh dashboard ms', Date.now() - started)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await context.setOffline(true)
  const issues: string[] = []
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.getByLabel('Toggle theme').click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    for (const path of ['dashboard', 'learn/percentages', 'knowledge', 'lab', 'vocabulary', 'practice']) {
      await page.goto('/' + path)
      await page.locator('main h1').waitFor()
      if (path === 'practice') {
        await page.getByLabel('Question type').selectOption('comprehension')
        await page.getByText('Start practice').click()
        await page.locator('.exam h2').first().waitFor()
      }
      if (path === 'vocabulary') {
        await page.getByLabel('Skill drill').selectOption('Context')
        await page.getByRole('button', { name: /Study 0 due/ }).click()
        await expect(page.locator('main h2').first()).toContainText('___')
      }
      for (const [width, height] of widths) {
        await page.setViewportSize({ width, height })
        await page.evaluate(() => document.fonts.ready)
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1))
          issues.push(path + ' ' + theme + ' ' + width)
        if (path === 'dashboard' || path === 'practice' || width === 390)
          await page.screenshot({
            path: '.cache/' + path.replace('/', '-') + '-' + width + '-' + theme + '.png',
          })
      }
      if (path === 'practice') {
        await page.getByText('End session').click()
        await expect(page.locator('.exam')).toHaveCount(0)
      }
    }
    await page.goto('/dashboard')
    await page.getByLabel('Navigation', { exact: true }).click()
    await expect(page.locator('aside')).toBeVisible()
    await page.keyboard.press('Escape')
  }
  expect(issues).toEqual([])
})
