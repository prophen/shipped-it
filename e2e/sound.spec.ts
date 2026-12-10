import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/article-preview**', route => route.fulfill({ json: { imageUrl: null } }))
  await page.route('**/api/site-preview**', route => route.fulfill({ json: { sites: [], siteUrl: null, imageUrl: null, kind: 'none' } }))
  await page.addInitScript(() => {
    const counts = { contexts: 0, notes: 0 }; Object.assign(window, { soundCounts: counts })
    window.AudioContext = new Proxy(window.AudioContext, { construct(target, args) { counts.contexts++; return Reflect.construct(target, args) } })
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...args) { counts.notes++; return start.apply(this, args) }
  })
})
const counts = (page: Page) => page.evaluate(() => ({ ...(window as unknown as { soundCounts: { contexts: number; notes: number } }).soundCounts }))
const play = (page: Page) => page.getByRole('button', { name: '▶ Play your tape', exact: true })
const toggle = (page: Page) => page.getByRole('button', { name: 'Sound', exact: true })

test('the app is silent until sound is turned on', async ({ page }) => {
  await page.goto('/r/sample-2026#journey')
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false')
  await play(page).click()
  await expect(page.locator('.journey-label')).toBeVisible()
  await page.getByRole('button', { name: /^Journey: Track 2,/ }).click()
  expect(await counts(page)).toEqual({ contexts: 0, notes: 0 })
})

test('sound plays with the tape, stops on pause, and the choice is remembered without autoplaying', async ({ page }) => {
  await page.goto('/r/sample-2026#journey')
  await toggle(page).click()
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true')
  await play(page).click()
  await expect(page.locator('.journey-label')).toBeVisible()
  const before = (await counts(page)).notes
  await expect.poll(async () => (await counts(page)).notes, { timeout: 8000 }).toBeGreaterThan(before)
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  const paused = await counts(page)
  await page.waitForTimeout(1500)
  expect(await counts(page)).toEqual(paused)
  expect(paused.contexts).toBe(1)
  await page.reload()
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true')
  expect((await counts(page)).contexts).toBe(0)
  await toggle(page).click()
  await play(page).click()
  await expect(page.locator('.journey-label')).toBeVisible()
  expect((await counts(page)).contexts).toBe(0)
})

for (const [name, native] of [['this browser’s encoder', true], ['the downloaded encoder for older Safari', false]] as const) {
  test(`a video can carry the soundtrack using ${name}`, async ({ page }) => {
    test.setTimeout(150_000)
    if (!native) await page.addInitScript(() => { Reflect.deleteProperty(window, 'AudioEncoder') })
    await page.goto('/r/sample-2026#journey')
    await expect(page.locator('.video-export')).toBeVisible()
    test.skip(!await page.evaluate(async () => 'VideoEncoder' in window && !!(await VideoEncoder.isConfigSupported({ codec: 'avc1.640028', width: 1080, height: 1920, bitrate: 6e6, framerate: 30 }).catch(() => null))?.supported), 'This browser build has no H.264 encoder.')
    await page.getByRole('checkbox', { name: /Include the soundtrack/ }).check()
    await page.getByRole('button', { name: /Record the video/ }).click()
    await expect(page.getByRole('heading', { name: 'Your video is ready' })).toBeVisible({ timeout: 120_000 })
    await expect(page.locator('.video-done')).toContainText('with sound')
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Download video' }).click()])
    expect((await readFile(await download.path())).includes('mp4a')).toBe(true)
  })
}
