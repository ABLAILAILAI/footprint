import { useState } from 'react'
import { CHART_COLORS, intensityLevel } from './chartTheme'
import IntensityLegend from './IntensityLegend'

const WEEKDAY_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun']
const MONTH_ABBR = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]

// No chart library fits a GitHub-style calendar grid, so this is a
// small hand-built CSS layout instead — each week is its own flex
// column (month label on top, 7 day cells below), scrolling
// horizontally as a unit so the month label and its days can never
// drift out of alignment with each other.
function ActivityCalendarStat({ weeks, maxCount, onDayClick }) {
  const [hovered, setHovered] = useState(null)
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 })

  let lastShownMonth = null

  return (
    <div className="calendar-wrap">
      <div className="calendar-weekday-labels">
        {WEEKDAY_LABELS.map((label, i) => (
          <div className="calendar-weekday-label" key={i}>
            {label}
          </div>
        ))}
      </div>
      <div
        className="calendar-scroll"
        onMouseMove={(e) => setMousePos({ x: e.clientX, y: e.clientY })}
      >
        {weeks.map((week, weekIndex) => {
          const firstRealDay = week.find((d) => d)
          let monthLabel = ''
          if (firstRealDay && firstRealDay.month !== lastShownMonth) {
            monthLabel = MONTH_ABBR[firstRealDay.month]
            lastShownMonth = firstRealDay.month
          }

          return (
            <div className="calendar-week-col" key={weekIndex}>
              <div className="calendar-month-label">{monthLabel}</div>
              <div className="calendar-week">
                {week.map((day, dayIndex) => (
                  <div
                    key={dayIndex}
                    className={`calendar-day calendar-day-level-${day ? intensityLevel(day.count, maxCount) : 'pad'}`}
                    role={day ? 'button' : undefined}
                    tabIndex={day ? 0 : undefined}
                    onClick={
                      day
                        ? () => {
                            // Touch devices never fire mouseleave after a
                            // tap, so without this the hover tooltip would
                            // stay stuck on screen after tapping a day.
                            setHovered(null)
                            onDayClick(day)
                          }
                        : undefined
                    }
                    onKeyDown={
                      day
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') onDayClick(day)
                          }
                        : undefined
                    }
                    onMouseEnter={day ? () => setHovered(day) : undefined}
                    onMouseLeave={() => setHovered(null)}
                    aria-label={day ? `${day.label}: ${day.count} events` : undefined}
                  />
                ))}
              </div>
            </div>
          )
        })}
      </div>
      <IntensityLegend levelClassPrefix="calendar-day" />
      {hovered && (
        <div
          className="calendar-tooltip"
          style={{ left: mousePos.x + 14, top: mousePos.y + 14 }}
        >
          <strong style={{ color: CHART_COLORS.text }}>{hovered.label}</strong>
          <div>{hovered.count} event{hovered.count === 1 ? '' : 's'}</div>
        </div>
      )}
    </div>
  )
}

export default ActivityCalendarStat
