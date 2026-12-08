import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Without this, each test's render() stays in the DOM for the next
// test, since nothing unmounts it automatically.
afterEach(() => {
  cleanup()
})
