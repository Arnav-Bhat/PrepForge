import { test, expect, type Page } from '@playwright/test'

async function open(page: Page, path: string) {
  page.on('dialog', (d) => d.accept())
  await page.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [{ localService: true, lang: 'en-US' }],
        speak: (u: SpeechSynthesisUtterance) => {
          document.documentElement.dataset.clip = u.text
          setTimeout(() => u.onend?.call(u, {} as SpeechSynthesisEvent), 10)
        },
        cancel: () => {},
      },
    })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {
        constructor(public text: string) {}
      },
    })
  })
  await page.goto(path)
  await page.locator('main h1').waitFor()
  if (path === '/speaking') {
    await expect(page.locator('.scope')).toContainText('TOEFL')
    return
  }
  const toefl = page.getByRole('button', { name: 'TOEFL iBT' })
  await toefl.click()
  await expect(toefl).toHaveAttribute('aria-pressed', 'true')
}
test('Interview recovers from denial and a disconnected device, restores saved audio and deletes it', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await open(page, '/speaking')
  await page.getByLabel('Question type').selectOption('interview')
  await page.getByText('Start session').click()
  await page.getByText('Play audio', { exact: true }).click()
  await expect(page.getByText('Playback complete', { exact: true })).toBeVisible()
  await page.evaluate(() => {
    const mic = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    let calls = 0
    navigator.mediaDevices.getUserMedia = async (options) => {
      calls++
      if (calls === 1) throw new DOMException('denied', 'NotAllowedError')
      const stream = await mic(options)
      if (calls === 2)
        window.addEventListener(
          'disconnect-microphone',
          () => stream.getAudioTracks()[0].dispatchEvent(new Event('ended')),
          { once: true },
        )
      return stream
    }
  })
  const record = page.getByRole('button', { name: 'Record response', exact: true })
  await record.click()
  await expect(page.getByText(/Microphone unavailable.*No academic penalty/)).toBeVisible()
  await record.click()
  await expect(page.getByText('Stop recording')).toBeVisible()
  await page.evaluate(() => window.dispatchEvent(new Event('disconnect-microphone')))
  await expect(page.getByText(/Recording interrupted.*No academic penalty/)).toBeVisible()
  await expect(page.locator('audio')).toHaveCount(0)
  await record.click()
  await page.getByText('Stop recording').waitFor()
  await page.waitForTimeout(900)
  await page.getByText('Stop recording').click()
  await expect(page.locator('audio')).toBeVisible()
  await page.reload()
  await expect(page.locator('audio')).toBeVisible()
  await page.getByText('Submit section').click()
  await page.waitForURL('**/results/**')
  await expect(page.getByLabel('Manual transcript')).toBeVisible()
  await page.locator('audio').evaluate(async (el: HTMLAudioElement) => {
    await el.play()
    el.pause()
  })
  await page.getByRole('button', { name: 'Delete recording' }).click()
  await expect(page.locator('audio')).toHaveCount(0)
  await page.reload()
  await expect(page.getByText(/Recording unavailable on this device/)).toBeVisible()
  expect(errors).toEqual([])
})

test('Repeat plays one prompt per strict item, auto-saves timed recordings and reveals reference in review', async ({
  page,
}) => {
  await page.clock.install()
  await open(page, '/sectional')
  await page.getByLabel('Standalone module').selectOption('Repeat')
  await page.getByText('Test voice and microphone').click()
  await page.getByText('Start section').click()
  await page.getByText('Begin section').click()
  let reference = ''
  for (const [i, seconds] of [8, 8, 10, 10, 10, 12, 12].entries()) {
    await expect(page.getByText('Repeat · ' + (i + 1) + ' / 7')).toBeVisible()
    await expect(page.getByText(/Recording…/)).toBeVisible()
    if (!i) reference = (await page.locator('html').getAttribute('data-clip'))!
    await expect(page.getByText(/Transcript|Replay|Stop recording|Submit section/)).toHaveCount(0)
    await page.waitForTimeout(750)
    await page.clock.fastForward(seconds * 1000)
  }
  await page.waitForURL('**/results/**')
  expect(reference.length).toBeGreaterThan(0)
  await expect(page.getByText(reference, { exact: false }).first()).toBeVisible()
  await expect(page.locator('audio')).toBeVisible()
  await page.getByLabel('Manual transcript').fill(reference)
  await expect(page.getByText(/100% word accuracy/)).toBeVisible()
})

test('complete TOEFL mock keeps all nine blocks isolated and unlocks feedback', async ({ page }) => {
  test.setTimeout(150000)
  page.setDefaultTimeout(16000)
  await page.clock.install()
  await open(page, '/mocks')
  await page.getByText('Test voice and microphone').click()
  await page.getByText('Start mock').first().click()
  for (const block of [
    'Reading I',
    'Reading II',
    'Listening I',
    'Listening II',
    'Build',
    'Email',
    'Discussion',
    'Repeat',
    'Interview',
  ]) {
    await expect(page.locator('h1')).toHaveText(block)
    await page.getByText('Begin section').click()
    await expect(page.locator('.exam progress')).toBeVisible()
    await expect(
      page.getByText(/Show hint|Confidence \(optional\)|Transcript · assisted|Check answer|Correct answer/),
    ).toHaveCount(0)
    if (block.startsWith('Listening')) {
      const n = Number(await page.locator('.exam progress').getAttribute('max'))
      for (let i = 1; i <= n; i++) {
        await expect(page.getByText(/Playback complete/)).toBeVisible()
        await page.getByText(i === n ? 'Submit section' : 'Next', { exact: true }).click()
      }
    } else if (block === 'Repeat' || block === 'Interview') {
      for (let i = 0; i < (block === 'Repeat' ? 7 : 4); i++) {
        await expect(page.getByText(/Recording…/)).toBeVisible()
        await page.waitForTimeout(750)
        await page.clock.fastForward((block === 'Repeat' ? 12 : 45) * 1000)
        await expect(page.getByText(block + ' · ' + (i + 1) + ' /', { exact: false })).toHaveCount(0)
      }
    } else await page.getByText('Submit section').click()
  }
  await page.waitForURL('**/results/**')
  await expect(page.getByText('Listening · lower route')).toBeVisible()
  await expect(page.getByText('Correct answer', { exact: true })).toBeVisible()
})

test('TOEFL upper routes and complete rubric coverage unlock one overall score', async ({ page }) => {
  test.setTimeout(230000)
  page.setDefaultTimeout(13000)
  await page.clock.install()
  await open(page, '/mocks')
  const forms: import('../../src/domain').Form[] = await (await page.request.get('/bank/forms.json')).json()
  const items: import('../../src/domain').Q[] = await (await page.request.get('/bank/toefl.json')).json()
  const form = forms.find((f) => f.exam === 'TOEFL' && f.protected)!
  await page.getByText('Test voice and microphone').click()
  await page.getByText('Start mock').first().click()
  for (const [block, branch] of Object.entries(form.blocks)) {
    await expect(page.locator('h1')).toHaveText(block)
    await page.getByText('Begin section').click()
    const ids = branch.base || branch.upper
    for (const [j, id] of ids.entries()) {
      const q = items.find((q) => q.id === id)!
      const input = q.interaction
      const section = page.locator('.exam section')
      await expect(page.locator('.exam header h2')).toHaveText(block + ' · ' + (j + 1) + ' / ' + ids.length)
      if (input.kind === 'record') {
        await expect(page.getByText(/Recording…/)).toBeVisible()
        await page.waitForTimeout(750)
        await page.clock.fastForward((block === 'Repeat' ? 12 : 45) * 1000)
        continue
      }
      if (input.kind === 'words') {
        for (const [index, answer] of q.answer.entries())
          await section.locator('.suffix').nth(index).fill(answer)
      } else if (input.kind === 'tokens') {
        const available = input.tokens.slice()
        for (const token of q.answer) {
          const idx = available.findIndex((t) => t.id === token)
          await section.locator('fieldset > .row').nth(1).locator('button').nth(idx).click()
          available.splice(idx, 1)
        }
      } else if (input.kind === 'essay') {
        await section
          .locator('textarea')
          .first()
          .fill(
            block === 'Email'
              ? 'Dear adviser, I would like to discuss the request at your office on Tuesday. Please let me know whether that works. Thank you.'
              : 'I value access to a variety of resources. For instance, a student with an evening job can use an online library after work.',
          )
      } else if ('options' in input) {
        if (block.startsWith('Listening')) await expect(page.getByText(/Playback complete/)).toBeVisible()
        await section
          .locator('input[type=radio]')
          .nth(input.options.findIndex((o) => o.id === q.answer[0]))
          .check()
      } else throw Error('Unexpected interaction ' + input.kind)
      await page.getByText(j === ids.length - 1 ? 'Submit section' : 'Next', { exact: true }).click()
    }
  }
  await page.waitForURL('**/results/**')
  await expect(page.getByText('Listening · upper route')).toBeVisible()
  await expect(page.getByText('Reading · upper route')).toBeVisible()
  const tasks = page.locator('button[title="Self-review"]')
  await expect(tasks).toHaveCount(13)
  for (let i = 0; i < 13; i++) {
    await expect(page.getByText('Overall · Unavailable', { exact: true })).toBeVisible()
    await tasks.nth(i).click()
    await page.getByLabel('Self-rating').selectOption('3')
    await expect(page.getByLabel('Self-rating')).toHaveValue('3')
  }
  await page.goto('/analytics')
  await expect(page.getByText('Overall · 5 / 6', { exact: true })).toBeVisible()
  await expect(page.getByText(/Legacy comparison ·/).first()).toBeVisible()
  await page.screenshot({ path: '.cache/ui-overall.png' })
})
