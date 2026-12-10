import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('privacy and delete form are accessible; deletion requires confirmation and handles failures', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const path of ['/', '/privacy', '/delete']) {
    await page.goto(path)
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations).toEqual([])
  }
  await expect(page.getByRole('button', { name: 'Permanently delete rewind' })).toBeDisabled()
  await page.getByLabel('Delete token', { exact: true }).fill('a'.repeat(43))
  await page.getByRole('checkbox').check()
  await page.route('**/api/delete', route => route.fulfill({ status: 403, json: { error: 'No rewind matches that token.' } }))
  await page.getByRole('button', { name: 'Permanently delete rewind' }).click()
  await expect(page.getByRole('alert')).toContainText('No rewind matches')
  await expect(page.getByLabel('Delete token', { exact: true })).toHaveAttribute('type', 'password')
  await page.unroute('**/api/delete')
  await page.route('**/api/delete', route => route.fulfill({ json: { deleted: true } }))
  await page.getByRole('button', { name: 'Permanently delete rewind' }).click()
  await expect(page.getByRole('heading', { name: 'Your rewind is deleted.' })).toBeFocused()
  expect(await page.locator('input').count()).toBe(0)
})

test('slow storage shows a waking message; an HTML rate-limit error remains readable', async ({ page }) => {
  await page.route('**/api/rewind/sample-2026', async route => {
    await new Promise(resolve => setTimeout(resolve, 4200))
    await route.fulfill({ status: 503, json: { error: 'Storage is temporarily unavailable.' } })
  })
  await page.goto('/r/sample-2026')
  await expect(page.getByRole('status')).toContainText('Storage may be waking up', { timeout: 5000 })
  await expect(page.getByRole('alert')).toContainText('Storage is temporarily unavailable')
  await page.goto('/')
  await page.route('**/api/generate', route => route.fulfill({ status: 429, contentType: 'text/html', body: 'Rate limited' }))
  await page.getByLabel('GitHub username or profile').fill('prophen')
  await page.getByRole('button', { name: /Make my 2026 rewind/ }).click()
  await expect(page.getByRole('alert')).toContainText('Too many requests')
})

test('story and final share card meet automated accessibility checks', async ({ page }) => {
  await page.route('**/api/site-preview**', route => route.fulfill({ json: { sites: [], siteUrl: null, imageUrl: null, kind: 'none' } }))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/r/sample-2026')
  await expect(page.getByRole('button', { name: 'Step 1: Label' })).toBeVisible()
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations).toEqual([])
  for (const step of ['Step 2: Crate', 'Step 3: Play']) {
    await page.getByRole('button', { name: step }).click()
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations).toEqual([])
  }
})

test('isolated preview: real create, rate limit, wrong-token rejection, UI deletion and dead public URLs', async ({ page, request, baseURL }) => {
  test.skip(process.env.RUN_DELETION_ACCEPTANCE !== '1', 'Explicit isolated-preview acceptance only')
  expect(new URL(baseURL!).hostname).toBe('m4--shipped-it.netlify.app')
  test.setTimeout(90000)
  const sample = await (await request.get('/api/rewind/sample-2026')).json()
  const video = sample.factSheet.sources.find((s: { source: string }) => s.source === 'youtube').items[0]
  const payload = { youtube: sample.sources.youtube, displayName: 'Deletion acceptance fixture', imports: [{ source: 'youtube', publicOnly: true, items: [{ title: `Deletion fixture ${Date.now()}`, date: video.date, url: video.url }] }] }
  const generated = await request.post('/api/generate', { data: payload })
  expect(generated.status()).toBe(201)
  const { slug, deleteToken } = await generated.json()
  expect(typeof deleteToken).toBe('string')
  expect((await request.post('/api/delete', { data: {} })).status()).toBe(400)
  expect((await request.post('/api/delete', { data: { token: 'z'.repeat(43) } })).status()).toBe(403)
  expect((await request.get(`/api/rewind/${slug}`)).status()).toBe(200)
  for (let i = 0; i < 2; i++) expect((await request.post('/api/generate', { data: payload })).status()).toBe(200)
  expect((await request.post('/api/generate', { data: payload })).status()).toBe(429)
  await page.goto('/delete')
  await page.getByLabel('Delete token', { exact: true }).fill(deleteToken)
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Permanently delete rewind' }).click()
  await expect(page.getByRole('heading', { name: 'Your rewind is deleted.' })).toBeVisible()
  for (const path of [`/api/rewind/${slug}`, `/r/${slug}`, `/og/${slug}.png`]) expect((await request.get(path)).status()).toBe(404)
  expect((await request.get('/api/rewind/sample-2026')).status()).toBe(200)
})

test('unknown rewind retains a useful recovery screen and HTTP 404', async ({ page }) => {
  const response = await page.goto('/r/not-a-valid-slug')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('alert')).toContainText('Rewind not found')
  await expect(page.getByRole('link', { name: 'Play the sample', exact: true })).toBeVisible()
})
