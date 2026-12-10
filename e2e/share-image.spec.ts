import { test, expect } from '@playwright/test'

test('the share image follows the tape, and the pasted link previews the same one', async ({ page, request }) => {
  await page.route('**/api/*-preview**', route => route.fulfill({ json: { imageUrl: null } }))
  await page.goto('/r/sample-2026#journey')
  const image = page.getByRole('link', { name: 'Open share image' }), card = page.locator('.share-card-frame')
  await expect(card).toContainText('bill-buster')
  await page.getByRole('button', { name: /^Remove track \d: bill-buster$/ }).click()
  await expect(card).not.toContainText('bill-buster')
  const path = (await image.getAttribute('href'))!
  expect(new URL(path, 'https://x.test').searchParams.getAll('pick')).toHaveLength(8)
  const link = new URL(await page.getByLabel('Share link').inputValue())
  const html = await (await request.get(link.pathname + link.search)).text()
  const og = html.match(/"og:image" content="([^"]+)"/)![1].replaceAll('&amp;', '&')
  expect(new URL(og).pathname + new URL(og).search).toBe(path)
  const [tape, totals] = await Promise.all([request.get(path), request.get('/og/sample-2026.png')])
  expect(tape.headers()['content-type']).toContain('image/png')
  expect((await tape.body()).equals(await totals.body())).toBe(false)
  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(image).toHaveAttribute('href', '/og/sample-2026.png')
  await expect(card).toContainText('public repos with commits')
})
