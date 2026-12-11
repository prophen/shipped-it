import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fallback } from '../netlify/lib/fallback'
const factSheet = JSON.parse(readFileSync(new URL('../sample/sample-2026.json', import.meta.url), 'utf8'))

test('correcting the name preserves the current tape and uses creator authorization', async ({ page }) => {
  await page.route('**/api/rewind/sample-2026', async route => {
    await route.fulfill({ json: { slug: 'sample-2026', year: 2026, displayName: 'Misspelled Name', sources: {}, factSheet, narrative: fallback(factSheet), model: null, status: 'fallback', createdAt: '2026-12-09T07:36:03.325Z' } })
  })
  await page.route('**/api/*-preview**', route => route.fulfill({ json: { imageUrl: null } }))
  await page.route('**/api/rename', async route => {
    expect(route.request().postDataJSON()).toEqual({ slug: 'sample-2026', token: 'a'.repeat(43), displayName: 'Correct Name' })
    await route.fulfill({ json: { displayName: 'Correct Name' } })
  })
  await page.goto('/r/sample-2026')
  await page.getByLabel('Tape title (optional)').fill('My saved tape')
  await page.getByRole('radio', { name: 'Mint' }).check()
  await page.getByRole('button', { name: 'Step 3: Play' }).click()
  const link = await page.getByLabel('Share link').inputValue()
  await page.getByRole('button', { name: 'Edit name', exact: true }).click()
  await page.getByLabel('Display name', { exact: true }).fill('Correct Name')
  await page.getByLabel('Delete token', { exact: true }).fill('a'.repeat(43))
  await page.getByRole('button', { name: 'Save name', exact: true }).click()
  await expect(page.locator('.name-editor')).toContainText('Correct Name')
  await expect(page.getByLabel('Share link')).toHaveValue(link)
  await expect(page.locator('.journey-poster .cassette-name')).toHaveText('Correct Name')
  await expect(page.locator('.journey-poster .cassette-title')).toHaveText('My saved tape')
})
