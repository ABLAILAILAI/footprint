import { test, expect } from '@playwright/test'

// A real touch tap doesn't fire mouseleave the way a mouse click moving
// away does (see e2e/activity-calendar.spec.js for the bug that taught
// this lesson) — so this component's whole tap-to-reveal design depends
// on every dismissal path (same cell again, a different cell, tapping
// the grid background) actually working under real touch events, not a
// synthesized mouse click. Forced into a touch-capable Chromium context
// for the same reason as the Calendar test.
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
})

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Load mock data' }).click()
  await page.getByRole('button', { name: 'My Habits' }).click()
  await page.getByRole('tab', { name: 'Heatmap', exact: true }).click()
})

test('tapping a cell shows its tooltip, and tapping a different cell replaces it', async ({ page }) => {
  const activeCells = page.locator('.heatmap-cell:not(.calendar-day-level-0)')
  const count = await activeCells.count()
  expect(count).toBeGreaterThan(1)

  await activeCells.nth(0).tap()
  const tooltip = page.locator('.calendar-tooltip')
  await expect(tooltip).toBeVisible()
  const firstText = await tooltip.textContent()

  await activeCells.nth(1).tap()
  await expect(tooltip).toBeVisible()
  const secondText = await tooltip.textContent()
  // A stuck tooltip would still show the first cell's weekday/hour/count
  // after tapping somewhere else entirely.
  expect(secondText).not.toBe(firstText)
})

test('tapping the same active cell again dismisses its tooltip', async ({ page }) => {
  const cell = page.locator('.heatmap-cell:not(.calendar-day-level-0)').first()
  await cell.tap()
  await expect(page.locator('.calendar-tooltip')).toBeVisible()

  await cell.tap()
  await expect(page.locator('.calendar-tooltip')).toHaveCount(0)
})

test('tapping the grid background (not a cell) dismisses the tooltip', async ({ page }) => {
  const cell = page.locator('.heatmap-cell:not(.calendar-day-level-0)').first()
  await cell.tap()
  await expect(page.locator('.calendar-tooltip')).toBeVisible()

  await page.locator('.heatmap-hour-label').first().tap()
  await expect(page.locator('.calendar-tooltip')).toHaveCount(0)
})
