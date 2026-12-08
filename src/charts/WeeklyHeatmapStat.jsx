import { useMemo, useState } from 'react'
import { CHART_COLORS, intensityLevel } from './chartTheme'
import IntensityLegend from './IntensityLegend'

// Only label every 3rd hour column (same "sparse landmark labels"
// approach as the Activity Calendar's month labels) — labeling all 24
// would overlap at a cell width narrow enough to fit a full week on
// screen.
function hourHeaderLabel(hour, label) {
  return hour % 3 === 0 ? label : ''
}

function cellKey(cell) {
  return `${cell.weekday}-${cell.hour}`
}

// A hand-built 7×24 grid — no chart library has a clean day-by-hour
// matrix type, so this follows the Activity Calendar's approach:
// weekday labels fixed on the left, the grid itself scrolling
// horizontally as one unit so the hour header and its columns can
// never drift out of alignment with each other.
//
// Unlike the Calendar, a cell here has no secondary action (no
// drill-down — a single weekday+hour combination can span many
// different calendar days across the whole year, so a flat member list
// wouldn't be very useful) — tapping a cell just shows/toggles its own
// tooltip. Tapping the same active cell again hides it, tapping a
// different cell replaces it, and tapping anywhere else in the grid
// (not on a cell) clears it — so a touch device always has an explicit
// way to dismiss it rather than it getting stuck on screen.
//
// Hover and tap are wired up as genuinely separate interaction models,
// gated on `(hover: hover)`, rather than both driving the same click
// handler — a touch tap turned out to *also* synthesize a mouseenter
// right before its click (confirmed by probing the raw DOM events), so
// a single click handler that toggled "off if already active" saw its
// own just-synthesized hover state and immediately cancelled itself
// out, and the tooltip never appeared. Checking real hover capability
// first avoids needing to untangle that after the fact.
function WeeklyHeatmapStat({ grid, maxCount }) {
  const [active, setActive] = useState(null)
  const supportsHover = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches,
    [],
  )

  function activate(cell, event) {
    const rect = event.currentTarget.getBoundingClientRect()
    setActive({ cell, left: rect.right + 8, top: rect.top })
  }

  function toggle(cell, event) {
    const rect = event.currentTarget.getBoundingClientRect()
    setActive((prev) =>
      prev && prev.cell.weekday === cell.weekday && prev.cell.hour === cell.hour
        ? null
        : { cell, left: rect.right + 8, top: rect.top },
    )
  }

  return (
    <div className="heatmap-wrap">
      <div className="heatmap-weekday-labels">
        <div className="heatmap-weekday-label-spacer" />
        {grid.map((row) => (
          <div className="heatmap-weekday-label" key={row.weekday}>
            {row.weekday}
          </div>
        ))}
      </div>
      <div className="heatmap-scroll" onClick={() => setActive(null)}>
        <div className="heatmap-hour-header">
          {grid[0].hours.map((cell) => (
            <div className="heatmap-hour-label" key={cell.hour}>
              {hourHeaderLabel(cell.hour, cell.label)}
            </div>
          ))}
        </div>
        {grid.map((row) => (
          <div className="heatmap-row" key={row.weekday}>
            {row.hours.map((cell) => (
              <div
                key={cellKey(cell)}
                className={`heatmap-cell calendar-day-level-${intensityLevel(cell.count, maxCount)}`}
                role="button"
                tabIndex={0}
                aria-label={`${cell.weekday} at ${cell.label}: ${cell.count} event${cell.count === 1 ? '' : 's'}`}
                onMouseEnter={supportsHover ? (e) => activate(cell, e) : undefined}
                onMouseLeave={supportsHover ? () => setActive(null) : undefined}
                onClick={(e) => {
                  e.stopPropagation()
                  if (!supportsHover) toggle(cell, e)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    e.stopPropagation()
                    toggle(cell, e)
                  }
                }}
              />
            ))}
          </div>
        ))}
      </div>
      <IntensityLegend levelClassPrefix="calendar-day" />
      {active && (
        <div className="calendar-tooltip" style={{ left: active.left, top: active.top }}>
          <strong style={{ color: CHART_COLORS.text }}>
            {active.cell.weekday} at {active.cell.label}
          </strong>
          <div>
            {active.cell.count} event{active.cell.count === 1 ? '' : 's'}
          </div>
        </div>
      )}
    </div>
  )
}

export default WeeklyHeatmapStat
