import { test, expect } from '@playwright/test'
import fs from 'node:fs'
const spec = JSON.parse(fs.readFileSync('src/config/exam_specs.json', 'utf8'))

test('offline pack export, replacement and rollback preserve source and license', async ({
  page,
  context,
}) => {
  page.on('dialog', (d) => d.accept())
  await page.goto('/content-packs')
  const input = page.getByLabel('Import practice pack')
  await expect(input).toBeVisible()
  const question = JSON.parse(fs.readFileSync('public/bank/quant.json', 'utf8'))[0]
  const pack = {
    id: 'oral-history',
    version: 'one',
    license: 'Local use',
    manifest: {
      format: 1,
      compatibility: spec.version,
      provenance: 'Original classroom exercise',
      questionIds: ['pct-extra'],
    },
    questions: [
      {
        ...question,
        id: 'pct-extra',
        source: 'Classroom',
        fingerprint: 'pct-extra',
        quality: undefined,
        protected: undefined,
        stem: 'How much is 27% of 400?',
        answer: ['108'],
        explanation: 'Four groups of one hundred each contribute 27.',
      },
    ],
  }
  const upload = async (data: unknown) =>
    input.setInputFiles({
      name: 'extra.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    })
  await upload(pack)
  await expect(page.getByText(/Installed 1 practice/)).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export pack' }).click()
  const copy = JSON.parse(fs.readFileSync(await (await download).path(), 'utf8'))
  expect(copy.manifest).toEqual(pack.manifest)
  expect(copy.license).toBe(pack.license)
  expect(copy.previous).toBeUndefined()
  await upload({ ...copy, version: 'two' })
  const rollback = page.getByRole('button', { name: 'Roll back to one' })
  await expect(rollback).toBeVisible()
  await expect(page.getByText(/Installed 1 practice/)).toBeVisible()
  await rollback.click()
  await expect(page.getByRole('button', { name: 'Roll back to two' })).toBeVisible()
  await expect(page.getByText(/Installed 1 practice/)).toBeVisible()
  await context.setOffline(true)
  await upload({ ...copy, version: 'bad', manifest: { ...pack.manifest, questionIds: ['missing'] } })
  await expect(page.getByText(/Import rejected/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Roll back to two' })).toBeVisible()
})
