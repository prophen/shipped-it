import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="teal"/></svg>'
test.beforeEach(async ({ page }) => {
  await page.route('**/api/article-preview**', route => route.fulfill({ json: { imageUrl: null } }))
  await page.route('**/api/site-preview**', route => route.fulfill({ json: { sites: [], siteUrl: null, imageUrl: null, kind: 'none' } }))
  await page.route('https://i.ytimg.com/**', route => route.fulfill({ contentType: 'image/svg+xml', headers: { 'Access-Control-Allow-Origin': '*' }, body: svg }))
})
const record = (page: Page) => page.getByRole('button', { name: /Record the video/ })
async function encodes(page: Page) {
  await expect(page.locator('.video-export')).toBeVisible()
  return page.evaluate(async () => 'VideoEncoder' in window && !!(await VideoEncoder.isConfigSupported({ codec: 'avc1.640028', width: 1080, height: 1920, bitrate: 6e6, framerate: 30 }).catch(() => null))?.supported)
}

test('the tape exports as a vertical MP4 that plays back and downloads', async ({ page }) => {
  test.setTimeout(150_000)
  await page.goto('/r/sample-2026#journey')
  test.skip(!await encodes(page), 'This browser build has no H.264 encoder.')
  await record(page).click()
  await expect(page.getByRole('heading', { name: 'Your video is ready' })).toBeFocused({ timeout: 120_000 })
  const video = page.locator('.video-done video')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => [v.videoWidth, v.videoHeight])).toEqual([1080, 1920])
  expect(await video.evaluate((v: HTMLVideoElement) => v.duration)).toBeGreaterThan(15)
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Download video' }).click()])
  expect(download.suggestedFilename()).toBe('shipped-it-2026-nikema-prophet.mp4')
  const file = await readFile(await download.path())
  expect(file.subarray(4, 8).toString()).toBe('ftyp')
  expect(file.includes('mp4a')).toBe(false)
})

test('recording can be cancelled, and changing the tape discards the old video', async ({ page }) => {
  await page.goto('/r/sample-2026#journey')
  test.skip(!await encodes(page), 'This browser build has no H.264 encoder.')
  await record(page).click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(record(page)).toBeEnabled()
  await page.waitForTimeout(1500)
  await expect(page.locator('.video-done')).toHaveCount(0)
  await record(page).click()
  await page.getByRole('button', { name: /^Remove track 1:/ }).click()
  await expect(record(page)).toBeEnabled()
  await page.waitForTimeout(1500)
  await expect(page.locator('.video-done')).toHaveCount(0)
})

test('a browser without a video encoder gets an explanation instead of a broken button', async ({ page }) => {
  await page.addInitScript(() => { Reflect.deleteProperty(window, 'VideoEncoder') })
  await page.goto('/r/sample-2026#journey')
  await expect(page.locator('.video-export')).toContainText('can’t make MP4 videos')
  await expect(record(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Copy share link' })).toBeVisible()
})
