// Generates a shareable PNG of one Wrapped card, entirely from the same
// card data (title/body) the live UI already renders — never from the
// DOM, and never recomputing any statistic. This is a deliberate choice
// over screenshotting the live card: it means the CSS entrance animation
// (see WrappedStory.jsx) can never affect what gets exported, since the
// export doesn't look at rendered pixels at all, only at the underlying
// strings — clicking Download mid-transition produces the same image as
// clicking it once everything has settled.
//
// Fixed 1080x1080 output, not scaled by devicePixelRatio — the output is
// already a high-resolution bitmap, and multiplying it further would just
// make the file bigger without the pixel dimensions staying predictable.

export const WRAPPED_EXPORT_SIZE = 1080

const COLORS = {
  background: '#151310',
  accent: '#f0a24c',
  text: '#ffffff',
  gold: '#c9a227',
}

// Same three gradient positions as the live card's CSS
// (wrapped-card-0/1/2 in WrappedStory.css), just redrawn with Canvas's
// own radial gradient API instead of inherited from a stylesheet.
const GRADIENT_VARIANTS = [
  { x: 0.3, y: 0.2, color: 'rgba(240, 162, 76, 0.22)' },
  { x: 0.7, y: 0.2, color: 'rgba(201, 162, 39, 0.22)' },
  { x: 0.5, y: 0.8, color: 'rgba(240, 162, 76, 0.2)' },
]

/** Waits for the page's web fonts to finish loading, so the export uses
 * Fraunces/Inter rather than silently falling back — but never blocks
 * the export indefinitely: if font loading stalls or the Font Loading
 * API isn't available, this gives up after a short timeout and the
 * export proceeds with whatever font the browser substitutes. */
export async function waitForFonts(timeoutMs = 1500) {
  if (typeof document === 'undefined' || !document.fonts) return
  try {
    await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, timeoutMs))])
  } catch {
    // Font loading itself errored — proceed with the fallback font
    // rather than failing the export over a cosmetic issue.
  }
}

/** Plain greedy word-wrap: Canvas has no built-in text wrapping (unlike
 * CSS), so this measures each candidate line with the canvas's own
 * current font before deciding where to break. */
export function wrapCanvasText(ctx, text, maxWidth) {
  const words = text.split(' ')
  const lines = []
  let current = ''

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (current && ctx.measureText(candidate).width > maxWidth) {
      lines.push(current)
      current = word
    } else {
      current = candidate
    }
  }
  if (current) lines.push(current)
  return lines
}

/** Draws one Wrapped card onto a new canvas and returns it. `cardIndex`
 * only selects which of the 3 gradient variants to use, matching the
 * live card's own `index % 3` — it never reads from the DOM. */
export function drawWrappedCard(card, cardIndex) {
  const canvas = document.createElement('canvas')
  canvas.width = WRAPPED_EXPORT_SIZE
  canvas.height = WRAPPED_EXPORT_SIZE
  const ctx = canvas.getContext('2d')
  const size = WRAPPED_EXPORT_SIZE

  ctx.fillStyle = COLORS.background
  ctx.fillRect(0, 0, size, size)

  const variant = GRADIENT_VARIANTS[((cardIndex % 3) + 3) % 3]
  const gradient = ctx.createRadialGradient(
    variant.x * size,
    variant.y * size,
    0,
    variant.x * size,
    variant.y * size,
    size * 0.75,
  )
  gradient.addColorStop(0, variant.color)
  gradient.addColorStop(1, COLORS.background)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  ctx.fillStyle = COLORS.accent
  ctx.font = '600 58px Fraunces, Georgia, serif'
  ctx.fillText(card.title, size / 2, size * 0.38, size * 0.82)

  ctx.fillStyle = COLORS.text
  ctx.font = '400 38px Inter, system-ui, sans-serif'
  const maxTextWidth = size * 0.8
  const lines = wrapCanvasText(ctx, card.body, maxTextWidth)
  const lineHeight = 52
  const startY = size * 0.48
  lines.forEach((line, i) => ctx.fillText(line, size / 2, startY + i * lineHeight))

  ctx.fillStyle = COLORS.gold
  ctx.font = '600 30px Fraunces, Georgia, serif'
  ctx.fillText('footprint', size / 2, size * 0.92)

  return canvas
}

/** Renders the card and triggers a PNG download. The same `<a
 * download>` mechanism works on desktop and Android; on iOS Safari,
 * blob-URL downloads have a documented history of inconsistent
 * support (opening the image instead of saving it directly) — rather
 * than guess which behavior the current version has, this uses the
 * one standard mechanism and lets the browser's own fallback (opening
 * the image, which the person can then save manually) take over where
 * an automatic download isn't honored, instead of adding a second,
 * separate code path for a browser quirk that's never been directly
 * observed in this project. */
export async function downloadWrappedCard(card, cardIndex, filename = 'footprint-wrapped.png') {
  await waitForFonts()
  const canvas = drawWrappedCard(card, cardIndex)

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Could not generate the image.'))
        return
      }
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      resolve(blob)
    }, 'image/png')
  })
}
