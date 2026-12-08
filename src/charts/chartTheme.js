// Mirrors the CSS custom properties in App.css. Recharts needs real
// color values (it can't read CSS variables through getComputedStyle
// without extra plumbing), so these are kept in sync by hand.
export const CHART_COLORS = {
  gold: '#c9a227',
  accent: '#f0a24c',
  text: '#ffffff',
  textSecondary: '#adadad',
  muted: '#7d7d7d',
  grid: '#2a2219',
  tooltipBg: '#1d1510',
}

// A multi-color sequence for charts with more than one or two slices
// (a pie's categories, where a single gold/accent pair isn't enough to
// tell slices apart) — warm tones that stay in the app's amber theme
// rather than introducing unrelated hues.
export const CHART_PALETTE = [
  '#f0a24c', '#c9a227', '#e8c170', '#b8793a', '#8f5a2a', '#d9985c', '#a66b2e', '#f2b66b', '#c08552',
]

// Five discrete intensity levels (0 = no activity) rather than a
// continuous gradient — easier to tell apart at a glance, and avoids
// implying more precision than "a bit more than that other cell"
// actually means. Shared by every hand-built activity grid (Activity
// Calendar, the Weekly & Hourly Heatmap) so they stay visually
// consistent and a color never means something different between them.
export function intensityLevel(count, maxCount) {
  if (count === 0) return 0
  if (maxCount <= 1) return 4
  const ratio = count / maxCount
  if (ratio > 0.75) return 4
  if (ratio > 0.5) return 3
  if (ratio > 0.25) return 2
  return 1
}

// Shared Recharts <Tooltip> props so every chart's hover popup looks
// the same (dark card, gold border, matching the app's theme).
export const TOOLTIP_PROPS = {
  cursor: { fill: 'rgba(240, 162, 76, 0.08)' },
  contentStyle: {
    background: CHART_COLORS.tooltipBg,
    border: `1px solid rgba(240, 162, 76, 0.4)`,
    borderRadius: '0.5rem',
    color: CHART_COLORS.text,
    fontSize: '0.85rem',
  },
  labelStyle: { color: CHART_COLORS.text, fontWeight: 600 },
  itemStyle: { color: CHART_COLORS.textSecondary },
}
