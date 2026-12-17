import { test, expect, type Page } from '@playwright/test'
const shot = (p: Page, k: string) => p.screenshot({ path: '.cache/ui-' + k + '.png' })
async function choose(page: Page, type: string, n = 1, quiz = false) {
  await page.goto(quiz ? '/quiz' : '/practice')
  await page.getByLabel('Question type').selectOption(type)
  await page.getByLabel('Questions', { exact: true }).fill(String(n))
  await page.getByText(quiz ? 'Start quiz' : 'Start practice', { exact: true }).click()
  await page.locator('.exam section').first().waitFor()
}
async function submit(page: Page) {
  await page.getByText('Submit section', { exact: true }).click()
  await page.waitForURL('**/results/**')
  await page.locator('.feedback').waitFor()
}
test('student renders quantitative and verbal formats, reviews, bookmarks and retries', async ({ page }) => {
  test.setTimeout(160000)
  page.setDefaultTimeout(10000)
  page.on('dialog', (d) => d.accept())
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/dashboard')
  await page.getByLabel('Collapse sidebar').click()
  await page.reload()
  await page.getByLabel('Open sidebar').click()
  await page.goto('/curriculum')
  await page.waitForURL('**/learn')
  await page.goto('/labs')
  await page.waitForURL('**/lab')
  for (const type of [
    'numeric',
    'fraction',
    'single',
    'multiple',
    'data',
    'comparison',
    'equivalence',
    'completion',
    'comprehension',
  ]) {
    const verbal = ['completion', 'comprehension'].includes(type)
    await choose(page, type, verbal ? 45 : 1, type === 'comparison')
    const kinds = new Set<string>()
    for (let j = 0; j < (verbal ? 45 : 1); j++) {
      const loc = page.locator('.exam section')
      if (type === 'completion') {
        const blanks = loc.locator('fieldset')
        const n = await blanks.count()
        for (let i = 0; i < n; i++) await blanks.nth(i).locator('input').first().check()
        kinds.add(String(n))
      } else if (type === 'fraction') {
        await page.getByLabel('Numerator').fill('1')
        await expect(page.locator('.exam header')).toContainText('Partial')
        await page.getByLabel('Denominator').fill('3')
      } else if (type === 'numeric' || type === 'data') {
        await page.getByLabel('Your answer').fill('17')
        await page.getByText('Mark', { exact: true }).click()
        await page.getByLabel('Your answer').fill('-9999999')
      } else if (await page.locator('.passageSentence').count()) {
        await page.locator('.passageSentence').first().click()
        await expect(loc.locator('input:checked')).toHaveCount(1)
        kinds.add('sentence')
      } else {
        const inputs = loc.locator('input[type=radio],input[type=checkbox]')
        const kind = await inputs.first().getAttribute('type')
        kinds.add(kind!)
        await inputs.first().check()
        if (type === 'equivalence' || type === 'multiple') await inputs.nth(1).check()
      }
      if (type === 'comparison') await expect(page.getByText('Check answer')).toHaveCount(0)
      else {
        await page.getByText('Check answer', { exact: true }).click()
        await expect(loc.locator('.feedback')).toBeVisible()
      }
      if (!verbal || kinds.size === 3) break
      const id = await loc.locator('input').first().getAttribute('name')
      await page.getByText('Next', { exact: true }).click()
      await expect(page.locator('.feedback')).toHaveCount(0)
      if (type === 'comprehension')
        await expect(loc.locator('input').first()).not.toHaveAttribute('name', id!)
    }
    if (verbal) expect(kinds.size).toBe(3)
    await submit(page)
    if (type === 'numeric') {
      await page.getByText('Bookmark', { exact: true }).click()
      await page.getByLabel('Personal note').fill('Check signs before multiplying')
      await page.getByLabel('Personal note').blur()
      await expect(page.getByText('Remove bookmark', { exact: true })).toBeVisible()
      await page.goto('/library')
      await page.getByLabel('Search saved items').fill('signs')
      await expect(page.getByLabel('Personal note')).toHaveValue('Check signs before multiplying')
      await page.goto('/mistakes')
      await page.getByRole('combobox', { name: 'Exam', exact: true }).selectOption('GRE')
      await page.getByText(/Retry selection/).click()
      await page.getByLabel('Your answer').fill('5')
      await submit(page)
    }
  }
  await page.goto('/review')
  await page.getByRole('button', { name: 'TOEFL', exact: true }).click()
  await expect(page.locator('main a[href^="/results/"]')).toHaveCount(0)
  await page.getByRole('button', { name: 'GRE', exact: true }).click()
  await expect(page.locator('main a[href^="/results/"]').first()).toBeVisible()
})
test('student handles delayed local voices, four listening formats and both reading passages', async ({
  page,
}) => {
  test.setTimeout(110000)
  page.setDefaultTimeout(11000)
  page.on('dialog', (d) => d.accept())
  await page.addInitScript(() => {
    const synth = new EventTarget()
    const voices: Partial<SpeechSynthesisVoice>[] = []
    Object.defineProperty(window, 'speechSynthesis', {
      value: Object.assign(synth, {
        getVoices: () => voices,
        cancel() {},
        speak(u: SpeechSynthesisUtterance) {
          document.documentElement.dataset.lang = u.lang
          setTimeout(() => u.onend?.call(u, {} as SpeechSynthesisEvent), 15)
        },
      }),
    })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {
        constructor(public text: string) {}
      },
    })
    setTimeout(() => {
      voices.push({ lang: 'en_IN', localService: true, name: 'Local fixture' })
      synth.dispatchEvent(new Event('voiceschanged'))
    }, 1900)
  })
  await page.goto('/practice')
  await page.getByRole('button', { name: 'TOEFL iBT' }).click()
  await expect(page.getByRole('button', { name: 'TOEFL iBT' })).toHaveAttribute('aria-pressed', 'true')
  for (const type of ['response', 'conversation', 'announcement', 'talk', 'daily', 'academic', 'words']) {
    await choose(page, type)
    if (type === 'words') {
      const blanks = page.locator('.suffix')
      await blanks.first().fill('a')
      await page.keyboard.press('Tab')
      await expect(blanks.nth(1)).toBeFocused()
      await expect(page.locator('.exam header')).toContainText('Partial')
      await page.reload()
      await expect(blanks.first()).toHaveValue('a')
      await shot(page, 'word-entry')
    } else {
      if (!['daily', 'academic'].includes(type)) {
        await page.getByText('Play audio', { exact: true }).click()
        await expect(page.getByText('Playback complete', { exact: true })).toBeVisible()
        await expect(page.locator('html')).toHaveAttribute('data-lang', 'en_IN')
        if (type === 'talk') {
          await page.getByText('Replay', { exact: true }).click()
          await expect(page.getByText('Playback complete', { exact: true })).toBeVisible()
          await shot(page, 'talk')
        }
      } else await expect(page.locator('article.prose')).toBeVisible()
      await page.locator('input[type=radio]').first().check()
    }
    await submit(page)
    if (type === 'words') await expect(page.locator('.feedback tbody tr')).toHaveCount(10)
    if (type === 'talk') await expect(page.locator('main')).toContainText('Assisted')
  }
})
test('new word quota across exams with offline recognition, drill controls and saved tiers', async ({
  page,
}) => {
  test.setTimeout(45000)
  await page.goto('/settings')
  await page.getByLabel('Daily new words').selectOption('5')
  await page.goto('/vocabulary')
  await page.getByRole('button', { name: 'Study 0 due + 5 new' }).click()
  for (let i = 0; i < 5; i++) {
    await page.locator('button.choice').first().click()
    await page.getByRole('button', { name: 'Good', exact: true }).click()
  }
  await expect(page.getByText(/reached today’s allowance/)).toBeVisible()
  await page.getByRole('button', { name: 'TOEFL iBT' }).click()
  await expect(page.getByText(/reached today’s allowance/)).toBeVisible()
  await page.getByLabel('Skill drill').selectOption('Context')
  await expect(page.getByRole('button', { name: 'Study 0 due + 0 new' })).toBeDisabled()
  await page.getByText('Reset to recognition').click()
  await page.goto('/dictionary')
  await page.getByLabel('Search dictionary').fill('evidence')
  await page.getByText(/Filter results by/).click()
  await page.getByLabel('Part of speech').selectOption('v')
  await page.getByRole('heading', { name: 'evidence', exact: true }).first().click()
  await page.getByText('Save sense').first().click()
  await expect(page.getByText('Saved', { exact: true }).last()).toBeVisible()
})
