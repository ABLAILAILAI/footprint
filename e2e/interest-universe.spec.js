import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Load mock data' }).click()
  await page.getByRole('button', { name: 'My Interests' }).click()
  await page.getByRole('tab', { name: 'Interests', exact: true }).click()
  await page.getByRole('button', { name: 'Universe', exact: true }).click()
})

test('clicking a bubble opens the drill-down for that same category', async ({ page }) => {
  const bubble = page.locator('.universe-bubble').first()
  const label = await bubble.getAttribute('aria-label')
  const [category, countPart] = label.split(': ')
  const count = countPart.match(/\d+/)[0]

  await bubble.click()

  await expect(page.locator('.category-drilldown-header')).toContainText(category)
  await expect(page.locator('.category-drilldown-header')).toContainText(`${count} event`)
})

test('a bubble is keyboard-focusable and opens its drill-down on Enter', async ({ page }) => {
  const bubble = page.locator('.universe-bubble').first()
  const label = await bubble.getAttribute('aria-label')
  const [category] = label.split(': ')

  await bubble.focus()
  await expect(bubble).toBeFocused()
  await page.keyboard.press('Enter')

  await expect(page.locator('.category-drilldown-header')).toContainText(category)
})

test('clicking the same bubble twice closes the drill-down again, same as Bar/Pie', async ({ page }) => {
  const bubble = page.locator('.universe-bubble').first()
  await bubble.click()
  await expect(page.locator('.category-drilldown')).toBeVisible()

  await bubble.click()
  await expect(page.locator('.category-drilldown')).toHaveCount(0)
})

test('every bubble is reachable and none overlap on screen', async ({ page }) => {
  const bubbles = page.locator('.universe-bubble')
  const count = await bubbles.count()
  expect(count).toBeGreaterThan(0)

  const boxes = []
  for (let i = 0; i < count; i++) {
    boxes.push(await bubbles.nth(i).boundingBox())
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]
      const b = boxes[j]
      const ar = a.width / 2
      const br = b.width / 2
      const dx = a.x + ar - (b.x + br)
      const dy = a.y + ar - (b.y + br)
      const distance = Math.hypot(dx, dy)
      expect(distance).toBeGreaterThanOrEqual(ar + br - 1) // 1px tolerance for sub-pixel rounding
    }
  }
})

test('switches to a grid of planetary cards at a narrow mobile width, and it still opens the drill-down', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 })

  await expect(page.locator('.universe-packed')).toBeHidden()
  const card = page.locator('.universe-card').first()
  await expect(card).toBeVisible()

  const label = await card.getAttribute('aria-label')
  const [category] = label.split(': ')
  await card.click()

  await expect(page.locator('.category-drilldown-header')).toContainText(category)
})
