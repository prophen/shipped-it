import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.beforeEach(async ({ page }) => { await page.route('**/api/*-preview**', route => route.fulfill({ json: { imageUrl: null } })) })

test('on a phone the tape stays in view while you choose its color, sticker and title', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await page.goto('/r/sample-2026')
  const tape = page.locator('.design-preview .cassette')
  for (const choice of ['Mint', 'Boat']) {
    await page.getByRole('radio', { name: choice }).locator('..').click()
    await expect(tape).toBeInViewport({ ratio: 1 })
  }
  await expect(tape.locator('.sticker')).toBeVisible()
  expect(await tape.evaluate(node => getComputedStyle(node).getPropertyValue('--shell'))).not.toBe('')
  await page.getByLabel('Tape title (optional)').fill('Gypsy jags')
  await page.getByLabel('Tape title (optional)').evaluate(input => input.scrollIntoView({ block: 'center' }))
  await expect(tape).toBeInViewport({ ratio: 1 })
  await expect(tape).toContainText('Gypsy jags')
  await expect(page.locator('.tape-dock')).toBeHidden()
  // With the keyboard up an iPhone leaves little more than half the screen, so the two have to sit together.
  // The pinned tape must not sit on top of the field being typed in.
  const [preview, field] = [await page.locator('.design-preview').boundingBox(), await page.getByLabel('Tape title (optional)').boundingBox()]
  expect(field!.y).toBeGreaterThanOrEqual(preview!.y + preview!.height)
  expect(field!.y + field!.height - preview!.y).toBeLessThan(290)
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(tape).toBeHidden()
  await expect(page.locator('.tape-panel .cassette')).toBeVisible()
})

test('handwriting on the cassette is never cut off below the line', async ({ page }) => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('about:blank')
    await page.goto('/r/sample-2026#journey')
    await expect(page.locator('.cassette.big .cassette-name')).toBeVisible()
    const spare = await page.locator('.cassette-name').evaluateAll(async names => {
      await document.fonts.ready
      return names.filter(name => name.getClientRects().length).map(name => {
        const style = getComputedStyle(name), context = document.createElement('canvas').getContext('2d')!
        context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
        const baseline = document.createElement('span')
        baseline.style.cssText = 'display:inline-block;width:0;height:0'
        name.replaceChildren('gypsy', baseline)
        return name.getBoundingClientRect().bottom - baseline.getBoundingClientRect().bottom - context.measureText('gypsy').actualBoundingBoxDescent
      })
    })
    expect(spare.length).toBeGreaterThan(0)
    for (const room of spare) expect(room, `${width}px`).toBeGreaterThanOrEqual(0)
  }
})

test('a tape can be decorated, annotated and shared, and the recipient is told who wrote the words', async ({ page }) => {
  const sent: string[] = []
  page.on('request', request => sent.push(request.url()))
  await page.goto('/r/sample-2026')
  await page.getByRole('radio', { name: 'Mint' }).check()
  await page.getByRole('radio', { name: 'Star' }).check()
  await page.getByLabel(/Tape title/).fill('Songs I finished')
  const dock = page.getByRole('region', { name: 'Your tape' }).locator('.cassette')
  await expect(dock.locator('.cassette-title')).toHaveText('Songs I finished')
  await expect(dock.locator('.sticker')).toBeVisible()
  await expect(dock).toHaveCSS('background-color', 'rgb(56, 217, 154)')
  await page.getByRole('button', { name: 'Step 3: Play' }).click()
  await page.getByText(/Liner notes: say why/).click()
  await page.getByLabel('bill-buster', { exact: true }).fill('It paid for <b>itself</b>')
  await expect(page.locator('.liner-notes summary')).toContainText('1 written')
  await expect(page.locator('.words-note')).toHaveCount(0)
  expect((await new AxeBuilder({ page }).include('#root').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations).toEqual([])
  const link = await page.getByLabel('Share link').inputValue()

  await page.goto('about:blank')
  await page.goto(link)
  await expect(page.locator('.journey-poster .cassette-title')).toHaveText('Songs I finished')
  await expect(page.locator('.words-note')).toContainText('written by whoever shared this link')
  await page.getByRole('button', { name: /^Journey: Track 4, bill-buster/ }).click()
  await expect(page.locator('.journey-track .liner-note')).toHaveText('It paid for <b>itself</b>')
  await page.getByRole('button', { name: 'Journey: Finale', exact: true }).click()
  await expect(page.locator('.jcard-list .liner-note')).toHaveCount(1)
  expect(sent.filter(url => /finished|itself/.test(decodeURIComponent(new URL(url).pathname + new URL(url).search)))).toEqual([])
})

test('changing the design discards a finished video, and typing keeps focus', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/r/sample-2026#journey')
  await page.getByText(/Liner notes: say why/).click()
  const field = page.getByLabel('voice-memo', { exact: true })
  await field.pressSequentially('Still going')
  await expect(field).toHaveValue('Still going')
  await expect(field).toBeFocused()
  const record = page.getByRole('button', { name: /Record the video/ })
  await expect(page.locator('.video-export')).toBeVisible()
  test.skip(!await page.evaluate(async () => 'VideoEncoder' in window && !!(await VideoEncoder.isConfigSupported({ codec: 'avc1.640028', width: 1080, height: 1920, bitrate: 6e6, framerate: 30 }).catch(() => null))?.supported), 'This browser build has no H.264 encoder.')
  await record.click()
  await expect(page.getByRole('heading', { name: 'Your video is ready' })).toBeVisible({ timeout: 90_000 })
  await field.fill('Changed')
  await expect(page.locator('.video-done')).toHaveCount(0)
  await expect(record).toBeEnabled()
})
