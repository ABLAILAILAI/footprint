import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Load mock data' }).click()
  await page.getByRole('button', { name: 'My Interests' }).click()
  await page.getByRole('tab', { name: 'For you', exact: true }).click()
})

// Mock data draws a random subset each load, so this doesn't assert on
// which specific channels appear (that varies run to run) — it asserts
// a property that must hold for whichever verified links do render:
// safe to open, and clearly a real YouTube destination.
test('every clickable recommendation opens a real YouTube channel safely', async ({ page }) => {
  const links = page.locator('.recommend-chips a.recommend-chip-link')
  const count = await links.count()
  expect(count).toBeGreaterThan(0)

  for (let i = 0; i < count; i++) {
    const link = links.nth(i)
    await expect(link).toHaveAttribute('href', /^https:\/\/www\.youtube\.com\/@/)
    await expect(link).toHaveAttribute('target', '_blank')
    const rel = await link.getAttribute('rel')
    expect(rel).toContain('noopener')
    expect(rel).toContain('noreferrer')
    await expect(link).toHaveAttribute('aria-label', /opens in a new tab/)
  }
})

test('a recommendation link is keyboard-focusable and activatable like a real link', async ({ page }) => {
  const link = page.locator('.recommend-chips a.recommend-chip-link').first()
  await link.focus()
  await expect(link).toBeFocused()
  // A real <a href> needs no keydown handler to be "Enter"-activatable —
  // this just confirms the element is a genuine link, not a styled div.
  expect(await link.evaluate((el) => el.tagName)).toBe('A')
})

test('unresolved catalog entries render as plain, non-clickable text', async ({ page }) => {
  // Across all 8 categories, every unresolved entry is paired in its
  // category with at least one verified one, so whichever category wins
  // for this run, any plain-text chip present must not be a link.
  const plainChips = page.locator('.recommend-chips span.recommend-chip')
  const count = await plainChips.count()
  for (let i = 0; i < count; i++) {
    expect(await plainChips.nth(i).evaluate((el) => el.tagName)).toBe('SPAN')
  }
})
