import { test, expect } from '@playwright/test'
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="338"><rect width="600" height="338" fill="teal"/></svg>'
for (const source of ['github', 'substack'] as const) {
  test(`${source}: slow artwork stays text for this run, then is reused on replay`, async ({ page }) => {
    const endpoint = source === 'github' ? 'site-preview' : 'article-preview'
    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    let metadataCalls = 0, imageCalls = 0
    await page.route('**/api/site-preview**', r => r.fulfill({ json: { kind: 'none' } }))
    await page.route('**/api/article-preview**', r => r.fulfill({ json: { imageUrl: null } }))
    await page.route('https://i.ytimg.com/**', r => r.fulfill({contentType:'image/svg+xml',body:svg}))
    await page.route(`**/api/${endpoint}**`, async route => {
      metadataCalls++
      await gate
      await route.fulfill({ json: { kind: 'social', sites: [], siteUrl: 'https://example.com', imageUrl: '/delayed-art.svg' } })
    })
    await page.route('**/delayed-art.svg', route => { imageCalls++; return route.fulfill({contentType:'image/svg+xml',body:svg}) })
    await page.goto('/r/sample-2026#journey')
    await page.clock.install()
    const track = page.getByRole('button', { name: new RegExp(`Journey: Track ${source === 'github' ? 1 : 3},`) })
    await track.click()
    await expect(page.locator('.art-preparing')).toHaveText('Preparing your tape…')
    await page.clock.runFor(3100)
    const art = page.locator(`.art-${source}`)
    await expect(art.locator('> span')).toBeVisible()
    const response = page.waitForResponse(r => r.url().endsWith('/delayed-art.svg'))
    release()
    await response
    await expect.poll(()=>imageCalls).toBe(1)
    await page.clock.runFor(1000)
    await expect(art.locator('> span')).toBeVisible()
    await expect(art.locator('.prepared-image')).toHaveCount(0)
    const before = metadataCalls
    await page.getByRole('button',{name:'Journey: Finale',exact:true}).click()
    await page.getByRole('button',{name:'Replay your tape',exact:true}).click()
    await track.click()
    await expect(art.locator('.prepared-image')).toBeVisible()
    expect(metadataCalls).toBe(before)
    expect(imageCalls).toBe(1)
  })
}
