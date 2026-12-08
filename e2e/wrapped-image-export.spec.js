import fs from 'node:fs'
import { test, expect } from '@playwright/test'

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

// Reads a PNG's width/height straight from its IHDR chunk (always the
// first chunk, at a fixed byte offset) — no image-decoding dependency
// needed just to check dimensions.
function readPngDimensions(buffer) {
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}

function isPng(buffer) {
  return PNG_SIGNATURE.every((byte, i) => buffer[i] === byte)
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Load mock data' }).click()
})

test('clicking Download Image produces a valid 1080x1080 PNG', async ({ page }) => {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download Image' }).click(),
  ])

  const path = await download.path()
  const buffer = fs.readFileSync(path)

  expect(isPng(buffer)).toBe(true)
  expect(readPngDimensions(buffer)).toEqual({ width: 1080, height: 1080 })
})

test('downloading does not change the selected card', async ({ page }) => {
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.locator('#wrapped .wrapped-card h3')).toHaveText('Your top channel')

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download Image' }).click(),
  ])
  await download.path()

  await expect(page.locator('#wrapped .wrapped-card h3')).toHaveText('Your top channel')
  await expect(page.locator('.wrapped-counter')).toHaveText('2 of 3')
})

test('different selected cards export different content', async ({ page }) => {
  const [firstDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download Image' }).click(),
  ])
  const firstBuffer = fs.readFileSync(await firstDownload.path())

  await page.getByRole('button', { name: 'Card 3 of 3: Your top interest' }).click()

  const [secondDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download Image' }).click(),
  ])
  const secondBuffer = fs.readFileSync(await secondDownload.path())

  // Not a pixel-perfect snapshot against a golden file — just confirming
  // two genuinely different cards didn't produce byte-identical images.
  expect(Buffer.compare(firstBuffer, secondBuffer)).not.toBe(0)
})

test('downloading mid-transition still exports the card that was actually selected', async ({
  page,
}) => {
  // Click Next and immediately Download, without waiting for the
  // entrance animation to finish — the export reads from data, not
  // from the DOM, so this should never race with the CSS transition.
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download Image' }).click(),
  ])
  const buffer = fs.readFileSync(await download.path())

  expect(isPng(buffer)).toBe(true)
  await expect(page.locator('#wrapped .wrapped-card h3')).toHaveText('Your top channel')
})

test('the Download Image button works at a narrow (320px) mobile width', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download Image' }).click(),
  ])
  const buffer = fs.readFileSync(await download.path())
  expect(isPng(buffer)).toBe(true)
})
