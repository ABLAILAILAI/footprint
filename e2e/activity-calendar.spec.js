import { test, expect } from '@playwright/test'

// On a real phone, a tap on a calendar day can set the hover tooltip's
// state before the tap's own click fires (mobile browsers synthesize a
// mouseover/click pair after touchend, as compatibility for hover-reliant
// pages), but — unlike a mouse click moving away — nothing afterward is
// guaranteed to fire mouseleave and clear it. That's the bug this guards
// against. Playwright's own `.tap()` on a touch-emulated Chromium context
// does NOT synthesize that mouseover (confirmed by probing it directly —
// see PLAN.md), so a plain `.tap()` here would pass whether the bug exists
// or not. Forcing the hover state with `.hover()` first reproduces the
// actual precondition directly, instead of depending on a browser-specific
// touch-compatibility quirk this test environment doesn't implement.
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
})

test('tapping a hovered calendar day closes the tooltip instead of leaving it stuck', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Load mock data' }).click()
  await page.getByRole('button', { name: 'My Habits' }).click()
  await page.getByRole('tab', { name: 'Calendar', exact: true }).click()

  // Only days with activity are visually distinct from "no activity" (level
  // 0) and padding cells; any of them has real members to show in the
  // drill-down.
  const activeDays = page.locator(
    '.calendar-day:not(.calendar-day-level-pad):not(.calendar-day-level-0)',
  )
  await expect(activeDays.first()).toBeVisible()

  await activeDays.first().hover()
  await expect(page.locator('.calendar-tooltip')).toBeVisible()

  await activeDays.first().tap()
  await expect(page.locator('.category-drilldown')).toBeVisible()
  await expect(page.locator('.calendar-tooltip')).toHaveCount(0)
})
