import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Load mock data' }).click()
})

function wrappedCard(page) {
  return page.locator('#wrapped .wrapped-card')
}

test('Next and Back move through the three cards and back again', async ({ page }) => {
  const firstCardText = await wrappedCard(page).innerText()

  await page.getByRole('button', { name: 'Next', exact: true }).click()
  const secondCardText = await wrappedCard(page).innerText()
  expect(secondCardText).not.toBe(firstCardText)

  await page.getByRole('button', { name: 'Back', exact: true }).click()
  // Content is preserved, not recomputed, when returning to a card.
  expect(await wrappedCard(page).innerText()).toBe(firstCardText)
})

test('clicking a dot jumps straight to that card', async ({ page }) => {
  const thirdCardLabel = 'Card 3 of 3: Your top interest'
  await page.getByRole('button', { name: thirdCardLabel }).click()
  await expect(wrappedCard(page).locator('h3')).toHaveText('Your top interest')
  await expect(page.getByRole('button', { name: thirdCardLabel })).toHaveAttribute(
    'aria-current',
    'true',
  )
})

test('the active dot is keyboard-reachable and activates on Enter', async ({ page }) => {
  const secondCardLabel = 'Card 2 of 3: Your top channel'
  await page.getByRole('button', { name: secondCardLabel }).focus()
  await page.keyboard.press('Enter')
  await expect(wrappedCard(page).locator('h3')).toHaveText('Your top channel')
})

test('loading a new dataset resets to card 1 without a stale animation direction', async ({
  page,
}) => {
  // Move forward, then back — this is exactly the sequence that used to
  // leave a stale "back" direction behind for the next dataset's first card.
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: 'Back', exact: true }).click()

  await page.getByRole('button', { name: 'Load a new random dataset' }).click()

  await expect(wrappedCard(page).locator('h3')).toHaveText('Your busiest day')
  await expect(wrappedCard(page)).toHaveClass(/wrapped-card-in-next/)
  await expect(wrappedCard(page)).not.toHaveClass(/wrapped-card-in-back/)
})

test('basic navigation works at a narrow (320px) mobile width', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })

  await expect(page.getByRole('button', { name: 'Back', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(wrappedCard(page).locator('h3')).toHaveText('Your top channel')

  await page.getByRole('button', { name: 'Card 1 of 3: Your busiest day' }).click()
  await expect(wrappedCard(page).locator('h3')).toHaveText('Your busiest day')
})
