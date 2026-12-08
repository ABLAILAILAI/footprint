import { defineConfig } from '@playwright/test'

// E2E tests drive a real browser engine (unlike Vitest's happy-dom) so they
// can check things a simulated DOM can't: real touch events, real layout,
// real console errors. Touch matters here specifically because a mouse
// click and a touch tap are NOT the same event sequence — a tap skips the
// mouseenter/mouseleave pair a click gets for free, which is exactly the
// class of bug these tests exist to catch.
export default defineConfig({
  testDir: './e2e',
  webServer: {
    command: 'npm run dev -- --port 5175 --strictPort',
    url: 'http://localhost:5175/footprint/',
    reuseExistingServer: !process.env.CI,
  },
  use: {
    baseURL: 'http://localhost:5175/footprint/',
  },
})
