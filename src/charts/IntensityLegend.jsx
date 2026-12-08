// Shared "Less → More" key for the 5-level intensity scale used by
// every hand-built activity grid (see intensityLevel() in
// chartTheme.js) — reuses the exact same `*-level-N` color classes the
// grid itself uses, so the legend can never drift out of sync with
// what the colors actually mean. `levelClassPrefix` picks which grid's
// classes to borrow (e.g. "calendar-day" for `.calendar-day-level-2`).
function IntensityLegend({ levelClassPrefix }) {
  return (
    <div className="intensity-legend" aria-hidden="true">
      <span className="intensity-legend-label">Less</span>
      {[0, 1, 2, 3, 4].map((level) => (
        <div key={level} className={`intensity-legend-swatch ${levelClassPrefix}-level-${level}`} />
      ))}
      <span className="intensity-legend-label">More</span>
    </div>
  )
}

export default IntensityLegend
