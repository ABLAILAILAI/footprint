// Pure geometry for the Interest Universe view — no React, no DOM, so
// the sizing and packing math can be unit-tested in isolation from
// rendering. Deliberately no physics, no randomness: the same input
// always produces the same output, which is what makes the layout
// reproducible and testable at all.

export const MIN_BUBBLE_RADIUS = 28
export const MAX_BUBBLE_RADIUS = 76

/** Maps event counts to bubble radii so that *area* (not radius) is
 * proportional to count — using radius directly would make a category
 * with 4x the activity look 16x bigger, since circle area grows with
 * the square of the radius. Normalized between MIN/MAX_BUBBLE_RADIUS so
 * one dominant category can't swallow the canvas, and the smallest
 * category never shrinks below a legible, tappable size. */
export function scaleRadii(counts) {
  if (counts.length === 0) return []
  const mid = (MIN_BUBBLE_RADIUS + MAX_BUBBLE_RADIUS) / 2
  if (counts.length === 1) return [mid]

  const sqrtCounts = counts.map((c) => Math.sqrt(c))
  const min = Math.min(...sqrtCounts)
  const max = Math.max(...sqrtCounts)

  // Every category has the same count (including the common case of all
  // being 0, e.g. before any real variation exists) — nothing to scale
  // between, so every bubble gets the same mid-sized radius rather than
  // dividing by zero.
  if (max === min) return counts.map(() => mid)

  return sqrtCounts.map(
    (s) => MIN_BUBBLE_RADIUS + ((s - min) / (max - min)) * (MAX_BUBBLE_RADIUS - MIN_BUBBLE_RADIUS),
  )
}

const SPIRAL_ANGLE_STEP = 0.5 // radians per step
const SPIRAL_RADIUS_STEP = 4 // px outward per step
const MAX_SPIRAL_STEPS = 2000 // generous; a handful of bubbles resolves in a few dozen
const DEFAULT_PADDING = 6 // px gap kept between bubble edges

/** Places circles so none overlap, using a deterministic expanding-spiral
 * search (no physics simulation, no randomness): the largest bubble
 * anchors the center, and each smaller one walks outward from the
 * center until it finds a spot that doesn't collide with anything
 * already placed. Input order doesn't matter — placement order is
 * always largest-radius-first, so a dominant category always ends up
 * centered regardless of how its entry happened to be ordered.
 *
 * Returns each item with `x`/`y` added, plus the layout's overall
 * `width`/`height` — sized to exactly fit whatever was placed, with no
 * fixed canvas assumed up front, so this works the same whether there's
 * one bubble or nine, tiny ones or one dominant one. */
export function packBubbles(items, { padding = DEFAULT_PADDING } = {}) {
  if (items.length === 0) return { bubbles: [], width: 0, height: 0 }

  const ordered = [...items].sort((a, b) => b.radius - a.radius)
  const placed = []

  for (const item of ordered) {
    if (placed.length === 0) {
      placed.push({ ...item, x: 0, y: 0 })
      continue
    }

    let x = 0
    let y = 0
    let angle = 0
    let radius = 0
    for (let step = 0; step < MAX_SPIRAL_STEPS; step++) {
      x = radius * Math.cos(angle)
      y = radius * Math.sin(angle)
      const fits = placed.every((p) => {
        const dx = p.x - x
        const dy = p.y - y
        return Math.hypot(dx, dy) >= p.radius + item.radius + padding
      })
      if (fits) break
      angle += SPIRAL_ANGLE_STEP
      radius += SPIRAL_RADIUS_STEP
    }
    placed.push({ ...item, x, y })
  }

  const minX = Math.min(...placed.map((p) => p.x - p.radius))
  const maxX = Math.max(...placed.map((p) => p.x + p.radius))
  const minY = Math.min(...placed.map((p) => p.y - p.radius))
  const maxY = Math.max(...placed.map((p) => p.y + p.radius))

  // Shift everything so the smallest coordinate is 0 — the caller gets
  // plain positive pixel coordinates it can place directly, with no
  // knowledge of the spiral's own (0,0)-centered math.
  const bubbles = placed.map((p) => ({ ...p, x: p.x - minX, y: p.y - minY }))

  return { bubbles, width: maxX - minX, height: maxY - minY }
}
