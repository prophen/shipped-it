import { test, expect } from '@playwright/test'

test('the home title keeps one sentence per line and the tape fits at every width', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('You put it out there. Keep the proof.')
  await page.evaluate(() => document.fonts.ready)
  for (const width of [320, 390, 768, 1024, 1280, 1600]) {
    await page.setViewportSize({ width, height: 800 })
    const lines = await page.locator('h1').evaluate(h1 => h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight))
    expect(Math.round(lines), `${width}px`).toBe(2)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px`).toBeLessThanOrEqual(width)
  }
})
