import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fallback } from '../netlify/lib/fallback'
const factSheet = JSON.parse(readFileSync(new URL('../sample/sample-2026.json', import.meta.url), 'utf8'))
const rewind = { slug: 'sample-2026', year: 2026, displayName: 'Sample', sources: {}, factSheet, narrative: fallback(factSheet), model: null, status: 'fallback', sample: true, createdAt: '2026-12-09T07:36:03.325Z' }

test.beforeEach(async ({ page }) => {
  await page.route('**/api/rewind/sample-2026', route => route.fulfill({ json: rewind }))
  await page.route('**/api/article-preview**', route => route.fulfill({ json: { imageUrl: null } }))
  await page.route('**/api/site-preview**', route => route.fulfill({ json: { sites: [] } }))
})

test('successful copying shows confirmation and resets', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/r/sample-2026#journey')
  await page.getByRole('button', { name: 'Copy share link', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Link copied!', exact: true })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await page.getByLabel('Share link', { exact: true }).inputValue())
  await expect(page.getByRole('button', { name: 'Copy share link', exact: true })).toBeVisible({ timeout: 5000 })
})

test('blocked clipboard API falls back to copying selected text', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.addInitScript(() => {
    navigator.clipboard.writeText = async () => { throw new DOMException('Blocked', 'NotAllowedError') }
  })
  await page.goto('/r/sample-2026#journey')
  await page.getByRole('button', { name: 'Copy share link', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Link copied!', exact: true })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await page.getByLabel('Share link', { exact: true }).inputValue())
})

test('when both copy methods fail, the link is selected with nearby instructions', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = async () => { throw new DOMException('Blocked', 'NotAllowedError') }
    document.execCommand = () => false
  })
  await page.goto('/r/sample-2026#journey')
  await page.getByRole('button', { name: 'Copy share link', exact: true }).click()
  await expect(page.locator('.share-actions').getByRole('alert')).toContainText('touch and hold it, then choose Copy')
  const link = page.getByLabel('Share link', { exact: true })
  await expect(link).toBeFocused()
  expect(await link.evaluate((input: HTMLInputElement) => input.selectionStart === 0 && input.selectionEnd === input.value.length)).toBe(true)
  await expect(page.getByRole('button', { name: 'Link copied!', exact: true })).toHaveCount(0)
})
