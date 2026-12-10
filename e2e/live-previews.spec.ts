import { test, expect } from '@playwright/test'

// Every other test mocks artwork. This one does not, so run it against each hosted preview after deploying.
test('hosted: GitHub and Substack artwork really loads in the crate', async ({ page }) => {
  test.skip(!process.env.E2E_BASE_URL, 'Needs a hosted deploy with its database provisioned.')
  test.setTimeout(90_000)
  await page.goto('/r/sample-2026')
  await page.getByRole('button', { name: 'Step 2: Crate' }).click()
  for (const [tab, image] of [['Repos', '.repo-site-preview-card img'], ['Posts', '.article-cover']]) {
    await page.getByRole('button', { name: new RegExp(`^${tab}`) }).click()
    const first = page.locator(image).first()
    await expect(first).toBeVisible({ timeout: 35_000 })
    await expect.poll(() => first.evaluate((img: HTMLImageElement) => img.naturalWidth), { timeout: 20_000 }).toBeGreaterThan(0)
  }
})
