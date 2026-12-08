import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Load mock data' }).click()
})

test('switching groups and back restores the previously selected view', async ({ page }) => {
  await page.getByRole('button', { name: 'My Habits' }).click()
  await page.getByRole('tab', { name: 'Heatmap', exact: true }).click()
  await expect(page.getByRole('heading', { name: "When you're active, by day and hour" })).toBeVisible()

  await page.getByRole('button', { name: 'My Interests' }).click()
  // A group visited for the first time lands on its own first tab, not
  // whatever tab happened to be active in the previous group.
  await expect(page.getByRole('tab', { name: 'Channels', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  )

  await page.getByRole('button', { name: 'My Habits' }).click()
  // Heatmap must still be the active tab here, not reset to Calendar
  // (My Habits' first tab) just because the group was left and returned to.
  await expect(page.getByRole('tab', { name: 'Heatmap', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(page.getByRole('heading', { name: "When you're active, by day and hour" })).toBeVisible()
})

test('Overview shows the Activity view directly, with no secondary tab row', async ({ page }) => {
  await page.getByRole('button', { name: 'My Habits' }).click()
  await page.getByRole('button', { name: 'Overview' }).click()

  await expect(page.getByRole('heading', { name: 'Activity over the year' })).toBeVisible()
  await expect(page.getByRole('tablist')).toHaveCount(0)
})

test('all 10 analytics views remain reachable through their groups', async ({ page }) => {
  const groups = {
    'My Habits': ['Calendar', 'Habits', 'Heatmap', 'Active times', 'Daily Pattern'],
    'My Interests': ['Channels', 'Keywords', 'Interests', 'For you'],
  }
  for (const [group, tabs] of Object.entries(groups)) {
    await page.getByRole('button', { name: group }).click()
    for (const tab of tabs) {
      await page.getByRole('tab', { name: tab, exact: true }).click()
      await expect(page.getByRole('tab', { name: tab, exact: true })).toHaveAttribute(
        'aria-selected',
        'true',
      )
    }
  }
})
