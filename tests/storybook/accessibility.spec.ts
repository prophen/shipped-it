import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('every story renders and passes accessibility checks on mobile and desktop', async ({ page, request }) => {
  test.setTimeout(120_000)
  const response = await request.get('/index.json')
  expect(response.ok()).toBe(true)
  const index = await response.json() as { entries: Record<string, { id: string; type: string }> }
  const stories = Object.values(index.entries).filter(entry => entry.type === 'story')
  expect(stories.length).toBeGreaterThan(0)

  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    for (const story of stories) {
      await test.step(`${story.id} at ${width}px`, async () => {
        // Storybook's a11y addon scans each story on load, and axe throws if two scans overlap. Turn that one off; ours runs below.
        await page.goto(`/iframe.html?id=${encodeURIComponent(story.id)}&viewMode=story&globals=a11y.manual:!true`)
        await expect(page.locator('#storybook-root')).not.toBeEmpty()
        await expect(page.locator('.sb-errordisplay')).not.toBeVisible()
        await page.evaluate(() => document.fonts.ready)
        const results = await new AxeBuilder({ page }).include('#storybook-root').analyze()
        expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([])
      })
    }
  }
})
