import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { configDefaults } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  base: '/footprint/',
  plugins: [react()],
  test: {
    environment: 'happy-dom',
    setupFiles: ['./src/testSetup.js'],
    // e2e/ holds Playwright specs, run separately via `npm run test:e2e` —
    // Vitest's default glob would otherwise also try to collect them.
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
})
