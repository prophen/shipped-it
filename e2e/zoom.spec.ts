import { test, expect } from '@playwright/test'

// iOS zooms the page into any focused field set smaller than 16px, and leaves it zoomed.
test('no text field is small enough to make an iPhone zoom in', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.route('**/api/*-preview**', route => route.fulfill({ json: { imageUrl: null } }))
  const small = () => page.locator('input:not([type=radio],[type=checkbox],[type=file]),textarea,select').evaluateAll(fields => fields.map(field => [field.getAttribute('name') ?? field.getAttribute('aria-label') ?? field.closest('label')?.textContent, parseFloat(getComputedStyle(field).fontSize)]).filter(([, size]) => Number(size) < 16))
  for (const path of ['/', '/delete']) { await page.goto(path); await expect(page.locator('input').first()).toBeAttached(); expect.soft(await small(), path).toEqual([]) }
  await page.goto('/r/sample-2026')
  for (const step of ['Label', 'Crate', 'Play']) {
    await page.getByRole('navigation', { name: 'Rewind steps' }).getByRole('button', { name: step }).click()
    await expect(page.locator('input:not([type=radio])').first()).toBeAttached()
    expect.soft(await small(), step).toEqual([])
  }
})
