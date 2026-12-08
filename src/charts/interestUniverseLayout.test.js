import { describe, expect, it } from 'vitest'
import { MAX_BUBBLE_RADIUS, MIN_BUBBLE_RADIUS, packBubbles, scaleRadii } from './interestUniverseLayout'

describe('scaleRadii', () => {
  it('returns an empty array for no categories', () => {
    expect(scaleRadii([])).toEqual([])
  })

  it('gives a single category a fixed mid-sized radius, not a comparison-based one', () => {
    const [radius] = scaleRadii([500])
    expect(radius).toBe((MIN_BUBBLE_RADIUS + MAX_BUBBLE_RADIUS) / 2)
  })

  it('gives every category the same radius when counts are all equal', () => {
    const radii = scaleRadii([10, 10, 10])
    expect(radii[0]).toBe(radii[1])
    expect(radii[1]).toBe(radii[2])
  })

  it('never produces a radius outside the min/max bounds', () => {
    const radii = scaleRadii([1, 5, 50, 500, 5000])
    for (const r of radii) {
      expect(r).toBeGreaterThanOrEqual(MIN_BUBBLE_RADIUS)
      expect(r).toBeLessThanOrEqual(MAX_BUBBLE_RADIUS)
    }
  })

  it('scales by the square root of count, not count directly', () => {
    // A category with 4x the count should be sqrt(4) = 2x the *radius*
    // distance from the smallest, not 4x — that's the whole point of
    // sqrt scaling (keeping *area*, not radius, proportional to count).
    const [small, large] = scaleRadii([1, 4])
    const expectedLarge = MIN_BUBBLE_RADIUS + (Math.sqrt(4) - Math.sqrt(1)) / (Math.sqrt(4) - Math.sqrt(1)) * (MAX_BUBBLE_RADIUS - MIN_BUBBLE_RADIUS)
    expect(small).toBe(MIN_BUBBLE_RADIUS)
    expect(large).toBeCloseTo(expectedLarge)
    expect(large).toBeCloseTo(MAX_BUBBLE_RADIUS)
  })

  it('keeps a dominant category from swallowing the others — ratio is compressed, not linear', () => {
    // Without sqrt scaling, a 500-vs-5 count ratio (100x) would be a
    // 100x radius ratio. With it, the radius ratio should be far smaller.
    const [smallRadius, bigRadius] = scaleRadii([5, 500])
    const radiusRatio = bigRadius / smallRadius
    const countRatio = 500 / 5
    expect(radiusRatio).toBeLessThan(countRatio)
  })

  it('preserves rank order: a bigger count never gets a smaller or equal radius', () => {
    const radii = scaleRadii([3, 50, 9])
    expect(radii[1]).toBeGreaterThan(radii[2])
    expect(radii[2]).toBeGreaterThan(radii[0])
  })
})

function overlaps(a, b, padding) {
  const distance = Math.hypot(a.x - b.x, a.y - b.y)
  return distance < a.radius + b.radius + padding - 0.001 // tolerate float rounding
}

describe('packBubbles', () => {
  it('returns empty bubbles and zero size for no items', () => {
    expect(packBubbles([])).toEqual({ bubbles: [], width: 0, height: 0 })
  })

  it('places a single bubble with no overlap checks needed', () => {
    const { bubbles, width, height } = packBubbles([{ label: 'Gaming', radius: 40 }])
    expect(bubbles).toHaveLength(1)
    expect(width).toBeCloseTo(80)
    expect(height).toBeCloseTo(80)
  })

  it('never overlaps any pair of bubbles, across an uneven size distribution', () => {
    // One dominant category and several much smaller ones, the exact
    // shape Haoran asked this to handle correctly.
    const items = [
      { label: 'Gaming', radius: 76 },
      { label: 'Music', radius: 30 },
      { label: 'News', radius: 28 },
      { label: 'Tech', radius: 32 },
      { label: 'Sports', radius: 29 },
    ]
    const { bubbles } = packBubbles(items, { padding: 6 })
    for (let i = 0; i < bubbles.length; i++) {
      for (let j = i + 1; j < bubbles.length; j++) {
        expect(overlaps(bubbles[i], bubbles[j], 6)).toBe(false)
      }
    }
  })

  it('never overlaps when every bubble is the same size', () => {
    const items = Array.from({ length: 6 }, (_, i) => ({ label: `Cat ${i}`, radius: 50 }))
    const { bubbles } = packBubbles(items, { padding: 6 })
    for (let i = 0; i < bubbles.length; i++) {
      for (let j = i + 1; j < bubbles.length; j++) {
        expect(overlaps(bubbles[i], bubbles[j], 6)).toBe(false)
      }
    }
  })

  it('is deterministic — the same input always produces the same layout', () => {
    const items = [
      { label: 'Gaming', radius: 60 },
      { label: 'Music', radius: 40 },
      { label: 'Tech', radius: 35 },
    ]
    const first = packBubbles(items)
    const second = packBubbles(items)
    expect(first).toEqual(second)
  })

  it('keeps every bubble fully within the reported width/height bounds', () => {
    const items = [
      { label: 'Gaming', radius: 76 },
      { label: 'Music', radius: 30 },
      { label: 'News', radius: 28 },
    ]
    const { bubbles, width, height } = packBubbles(items)
    for (const b of bubbles) {
      expect(b.x - b.radius).toBeGreaterThanOrEqual(-0.001)
      expect(b.y - b.radius).toBeGreaterThanOrEqual(-0.001)
      expect(b.x + b.radius).toBeLessThanOrEqual(width + 0.001)
      expect(b.y + b.radius).toBeLessThanOrEqual(height + 0.001)
    }
  })
})
