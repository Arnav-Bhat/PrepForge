import { test, expect, type Page } from '@playwright/test'
import fs from 'node:fs'
const navigate = async (page: Page, name: string) => {
  const item = page.locator('aside').getByText(name, { exact: true })
  await item.waitFor({ state: 'attached' })
  const closed = page.locator('aside details:not([open])').filter({ hasText: name })
  if (await closed.count()) await closed.locator('summary').click()
  await item.click()
}
async function open(page: Page, path: string, toefl = false) {
  page.on('dialog', (d) => d.accept())
  await page.goto(path)
  await page.locator('main h1').waitFor()
  if (path === '/speaking') await expect(page.locator('.scope')).toContainText('TOEFL')
  else if (toefl) {
    await page.getByRole('button', { name: 'TOEFL iBT' }).click()
    await expect(page.getByRole('button', { name: 'TOEFL iBT' })).toHaveAttribute('aria-pressed', 'true')
  }
}
test('theme, verbal blanks, GRE essay and durable JSON export', async ({ page }) => {
  await open(page, '/practice')
  await page.getByLabel('Toggle theme').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.screenshot({ path: 'docs/dark.png' })
  await page.getByLabel('Question type').selectOption('completion')
  await page.getByText('Start practice').click()
  await page.locator('fieldset').first().locator('input').first().check()
  await page.getByText('Check answer').click()
  await expect(page.getByText('Correct answer', { exact: true })).toBeVisible()
  await page.getByText('Submit section').click()
  await page.waitForURL('**/results/**')
  await navigate(page, 'Language lab')
  await page.getByRole('link', { name: 'Choose a writing prompt' }).click()
  await page.getByText('Start session').click()
  await page.locator('textarea').first().fill('A policy can serve more than one community.')
  await page.getByText('Submit section').click()
  await page.waitForURL('**/results/**')
  await expect(page.getByText(/A policy can serve/)).toBeVisible()
  await navigate(page, 'Settings')
  const download = page.waitForEvent('download')
  await page.getByText('Export progress').click()
  const data = await (await download).path()
  await page.locator('input[type=file]').setInputFiles(data)
  await expect(page.getByText(/Restored/)).toBeVisible()
  await page.getByLabel('Toggle theme').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})
test('TOEFL tokens and reading back navigation', async ({ page }) => {
  await open(page, '/practice', true)
  await page.getByLabel('Question type').selectOption('build_sentence')
  await page.getByText('Start practice').click()
  await page.locator('fieldset button').first().click()
  await expect(page.locator('fieldset .well button')).toHaveCount(1)
  await page.getByText('Undo').click()
  await expect(page.locator('fieldset .well button')).toHaveCount(0)
  await page.getByText('End session').click()
  await page.goto('/sectional')
  await page.getByText('Start section').click()
  await page.getByText('Begin section').click()
  await expect(page.locator('.suffix')).toHaveCount(10)
  await page.locator('.suffix').first().fill('ion')
  await page.getByText('Next', { exact: true }).click()
  await page.getByText('Previous').click()
  await expect(page.locator('.suffix').first()).toHaveValue('ion')
})
test('offline app, fresh numerical practice, daily budget and expiry', async ({ page, context }) => {
  await page.clock.install()
  await open(page, '/daily?minutes=30')
  await expect(page.getByText(/Planned .* \/ 30 min/)).toBeVisible()
  await page.getByText('Start practice block').click()
  await expect(page.locator('.exam h2').first()).toBeVisible()
  await page.getByText('End session').click()
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await context.setOffline(true)
  await page.goto('/practice')
  await page.getByText('New Quant questions').click()
  await expect(page.locator('.exam')).toBeVisible()
  await page.getByText('End session').click()
  await page.goto('/sectional')
  await page.getByText('Start section').click()
  await page.getByText('Begin section').click()
  await page.getByText('Submit section').waitFor()
  await page.clock.fastForward(1261000)
  await expect(page.getByText(/objective points/)).toBeVisible()
})
test('offline lexical index, personal word and recall', async ({ page, context }) => {
  test.setTimeout(180000)
  await open(page, '/dictionary')
  const then = Date.now()
  await page.getByText(/Install offline dictionary/).click()
  await expect(page.getByText(/Full offline index/)).toBeVisible({ timeout: 120000 })
  console.log('Index ms', Date.now() - then)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await context.setOffline(true)
  await page.reload()
  const started = Date.now()
  await page.getByLabel('Search dictionary').fill('photosynthesis')
  await expect(page.getByRole('heading', { name: 'photosynthesis', exact: true })).toBeVisible()
  console.log('Lookup including reload ms', Date.now() - started)
  await page.getByText('Save sense').first().click()
  await page.getByText('Saved', { exact: true }).last().waitFor()
  await page.goto('/vocabulary')
  await page.getByLabel('Skill drill').selectOption('Recall')
  await page.getByText(/Study 1 due/).click()
  await page.getByText('Reveal').click()
  await page.getByText('Good', { exact: true }).click()
  await expect(page.getByText(/0 due ·/)).toBeVisible()
  await page.reload()
  await expect(page.getByText(/0 due · .*1 learning/)).toBeVisible()
})
test('pack import and invalid rollback', async ({ page }) => {
  await open(page, '/content-packs')
  const q = JSON.parse(fs.readFileSync('public/bank/quant.json', 'utf8'))[0]
  const file = (data: unknown) => ({
    name: 'pack.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  })
  const input = page.locator('input[type=file]')
  await input.setInputFiles(
    file({
      id: 'extra',
      version: '1.0.0',
      license: 'original',
      questions: [
        {
          ...q,
          protected: undefined,
          id: 'extra1',
          fingerprint: 'extra1',
          stem: 'How much is 27% of 400?',
          interaction: { kind: 'numeric' },
          type: 'numeric',
          answer: ['108'],
          explanation: 'Four groups of one hundred each contribute 27.',
        },
      ],
    }),
  )
  await expect(page.getByText(/Installed 1 practice/)).toBeVisible()
  await input.setInputFiles(file({ id: 'invalid' }))
  await expect(page.getByText(/Import rejected/)).toBeVisible()
  await expect(page.getByText('Export pack')).toBeVisible()
})
test('fresh mock starts with Issue, hides learning tools and records previous exposure', async ({ page }) => {
  await open(page, '/mocks')
  await page.getByText('Assemble fresh mock').click()
  await page.getByText('Start mock').first().click()
  await page.getByText('Begin section').click()
  await expect(page.getByText(/Issue · 1/)).toBeVisible()
  await expect(page.locator('aside')).toHaveCount(0)
  await expect(page.locator('textarea').first()).toHaveAttribute('spellcheck', 'false')
  await page.locator('textarea').first().fill('My own response.')
  await page.getByText('Submit section').click()
  await expect(page.getByText('Verbal I', { exact: true })).toBeVisible()
  await page.getByText('End session').click()
  await expect(page.getByText(/Session stopped/)).toBeVisible()
  await page.goto('/analytics')
  await expect(page.getByText(/1 attempts/)).toBeVisible()
})
test('strict listening plays once and locks back', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [{ localService: true, lang: 'en-US' }],
        speak: (u: { onend: () => void }) => setTimeout(() => u.onend(), 5),
        cancel: () => {},
      },
    })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class {} })
  })
  await open(page, '/sectional', true)
  await page.getByLabel('Standalone module').selectOption('Listening I')
  await page.getByText('Test voice').click()
  await page.getByText('Start section').click()
  await page.getByText('Begin section').click()
  await page.getByText('Next', { exact: true }).click()
  await expect(page.getByText('Previous')).toHaveCount(0)
  await expect(page.getByText('Replay', { exact: true })).toHaveCount(0)
  await expect(page.getByText(/Listening I · 2/)).toBeVisible()
})

test('microphone recording, playback, transcript and deletion with simulated media', async ({ page }) => {
  await open(page, '/speaking', true)
  await page.getByLabel('Question type').selectOption('repeat')
  await page.getByText('Start session').click()
  await page.getByText('Record response', { exact: true }).click()
  await expect(page.getByText('Stop recording')).toBeVisible()
  await page.waitForTimeout(900)
  await page.getByText('Stop recording').click()
  await expect(page.locator('audio')).toBeVisible()
  await page.getByText('Submit section').click()
  await expect(page.locator('audio')).toBeVisible()
  await page.getByLabel('Manual transcript').fill('A short manual transcript.')
  await page.getByLabel('Manual transcript').blur()
  await expect(page.getByText(/word accuracy/)).toBeVisible()
  await page.reload()
  await expect(page.locator('audio')).toBeVisible()
  await navigate(page, 'Settings')
  await page.getByText('Delete audio', { exact: true }).click()
  await expect(page.getByText('Delete audio', { exact: true })).toHaveCount(0)
})
test('preflight failures lead to transcript practice', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [], cancel: () => {} } }),
  )
  await open(page, '/sectional', true)
  await page.getByLabel('Standalone module').selectOption('Interview')
  await page.getByText('Test voice and microphone').click()
  await expect(page.getByText(/Media unavailable/)).toBeVisible()
  await expect(page.getByText('Start section')).toBeDisabled()
  await page.getByRole('link', { name: 'Transcript practice' }).click()
  await expect(page.locator('h1')).toHaveText('Practice')
})
test('complete protected GRE mock locks previous sections', async ({ page }) => {
  await open(page, '/mocks')
  await page.getByText('Start mock').first().click()
  for (let i = 0; i < 5; i++) {
    await page.getByText('Begin section').click()
    await page.getByText('Submit section').click()
  }
  await expect(page.getByText('PrepForge estimate · GRE')).toBeVisible()
  await expect(page.getByText('Verbal · lower route')).toBeVisible()
  await expect(page.getByText('Quant · lower route')).toBeVisible()
  await navigate(page, 'Full mocks')
  await expect(page.getByText(/55 previously seen/)).toBeVisible()
})
