import { test, expect } from '@playwright/test'

test('sample navigation, keyboard focus, share image and clipboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('/')
  await page.getByRole('link', { name: /Play a sample/ }).click()
  await expect(page.getByRole('navigation', { name: 'Story screens' }).getByRole('button')).toHaveCount(5)
  await expect(page.locator('.intro-stats')).toContainText('Public videos')
  await expect(page.locator('.intro-stats')).toContainText('17')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('h1')).toBeFocused()
  await expect(page.getByRole('button', { name: /Screen 2:/ })).toHaveAttribute('aria-current', 'step')
  await page.getByRole('button', { name: /Screen 5:/ }).click()
  await expect(page.getByRole('img', { name: /Sample/ })).toBeVisible()
  await page.getByRole('button', { name: 'Copy share link' }).click()
  await expect(page.getByRole('status')).toHaveText('Rewind link copied.')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('/r/sample-2026')
  const png = await page.request.get('/og/sample-2026.png')
  expect(png.status()).toBe(200)
  expect(png.headers()['content-type']).toContain('image/png')
  await page.screenshot({ path: 'artifacts/m3-desktop.png', fullPage: true })
  await page.getByRole('button', { name: /Play again/ }).click()
  await expect(page.getByRole('button', { name: /Back/ })).toBeDisabled()
  expect(errors).toEqual([])
})

test('mobile layout, swipe and reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.goto('/r/sample-2026')
  await expect(page.getByRole('button', { name: /Screen 1:/ })).toHaveAttribute('aria-current', 'step')
  await expect(page.locator('.intro-stats')).toContainText('Public videos')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.locator('.story-stage').evaluate(target => {
    target.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [new Touch({ identifier: 1, target, clientX: 300, clientY: 300 })] }))
    target.dispatchEvent(new TouchEvent('touchend', { bubbles: true, changedTouches: [new Touch({ identifier: 1, target, clientX: 90, clientY: 310 })] }))
  })
  await expect(page.getByRole('button', { name: /Screen 2:/ })).toHaveAttribute('aria-current', 'step')
  await page.getByRole('button', { name: /Screen 5:/ }).click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: 'artifacts/m3-mobile.png', fullPage: true })
})

test('new generation keeps ownership token out of the URL and handles unavailable sources', async ({ page, request }) => {
  const rewind = await (await request.get('/api/rewind/sample-2026')).json()
  rewind.sample = false
  rewind.slug = 'abcdefghijklmnop'
  rewind.factSheet.sources[2].status = 'error'
  await page.route('**/api/generate', route => route.fulfill({ json: { slug: rewind.slug, rewind, reused: false, deleteToken: 'test-only-ownership-token' } }))
  await page.goto('/')
  await page.getByLabel('GitHub username or profile').fill('prophen')
  await page.getByRole('button', { name: /Make my 2026 rewind/ }).click()
  await expect(page).toHaveURL(/\/r\/abcdefghijklmnop$/)
  await expect(page.locator('.token-notice')).toContainText('test-only-ownership-token')
  expect(await page.evaluate(() => JSON.stringify({ state: history.state, local: { ...localStorage }, session: { ...sessionStorage } }))).not.toContain('test-only-ownership-token')
  await page.getByRole('button', { name: /Screen 4:/ }).click()
  await expect(page.locator('.story-stage')).toContainText('We couldn’t read this source')
  await page.getByRole('button', { name: /Screen 5:/ }).click()
  await expect(page.getByRole('img')).toHaveAccessibleName(/Partial/)
})
