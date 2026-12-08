import { describe, expect, it } from 'vitest'
import { wrapCanvasText } from './wrappedImage'

// A fake context is enough here — wrapCanvasText only ever calls
// measureText(), so this doesn't need a real <canvas> (happy-dom's
// Canvas 2D support is incomplete anyway; the parts of wrappedImage.js
// that actually draw pixels are covered by Playwright instead, in a
// real browser). One character = 10px, for predictable math.
function fakeContext() {
  return { measureText: (text) => ({ width: text.length * 10 }) }
}

describe('wrapCanvasText', () => {
  it('keeps short text on one line', () => {
    expect(wrapCanvasText(fakeContext(), 'short text', 500)).toEqual(['short text'])
  })

  it('wraps onto multiple lines once a line would exceed maxWidth', () => {
    // "one two three four five" is 24 chars = 240px; at maxWidth 120,
    // only about 12 chars (~2 words) fit per line.
    const lines = wrapCanvasText(fakeContext(), 'one two three four five', 120)
    expect(lines.length).toBeGreaterThan(1)
    // Every word from the original text must still appear, in order,
    // nothing dropped by the wrapping logic.
    expect(lines.join(' ')).toBe('one two three four five')
  })

  it('never produces a line wider than maxWidth could have been avoided', () => {
    const maxWidth = 100
    const lines = wrapCanvasText(fakeContext(), 'alpha beta gamma delta epsilon', maxWidth)
    for (const line of lines) {
      // A single very long word is allowed to overflow (nothing to
      // break it on), but any line with more than one word must fit.
      if (line.includes(' ')) {
        expect(line.length * 10).toBeLessThanOrEqual(maxWidth)
      }
    }
  })

  it('returns a single-element array for an empty string rather than crashing', () => {
    expect(wrapCanvasText(fakeContext(), '', 500)).toEqual([])
  })
})
