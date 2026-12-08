import { CHART_PALETTE } from './chartTheme'
import { packBubbles, scaleRadii } from './interestUniverseLayout'

// Which layout actually renders is decided in CSS (a media query shows
// exactly one of `.universe-packed` / `.universe-stacked-wrap`), not
// here — that stays correct across any resize, at any point, with no JS
// width measurement needed at all.
//
// `backgroundColor` (not the `background` shorthand) is deliberate on
// every planet's inline style: the shorthand would reset every other
// `background-*` sub-property, silently wiping out the planetary
// gradient layered on top of it in CSS. Keeping color here and the
// gradient in CSS means a category's color identity (JS, data-driven)
// and its "looks like a planet" treatment (CSS, purely decorative)
// can't accidentally fight each other.
function InterestUniverseStat({ categories, onItemClick, selectedCategory }) {
  const radii = scaleRadii(categories.map((c) => c.count))
  const items = categories.map((c, i) => ({ ...c, radius: radii[i], color: CHART_PALETTE[i % CHART_PALETTE.length] }))
  const { bubbles, width, height } = packBubbles(items)

  function handleKeyDown(event, label) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onItemClick(label)
    }
  }

  return (
    <div className="universe-wrap">
      <div className="universe-packed" style={{ width, height }}>
        <div className="universe-backdrop" aria-hidden="true" />
        {bubbles.map((bubble) => (
          <div
            key={bubble.label}
            className={`universe-bubble${selectedCategory === bubble.label ? ' universe-bubble-selected' : ''}`}
            style={{
              width: bubble.radius * 2,
              height: bubble.radius * 2,
              left: bubble.x - bubble.radius,
              top: bubble.y - bubble.radius,
              backgroundColor: bubble.color,
            }}
            role="button"
            tabIndex={0}
            onClick={() => onItemClick(bubble.label)}
            onKeyDown={(e) => handleKeyDown(e, bubble.label)}
            aria-label={`${bubble.label}: ${bubble.count} event${bubble.count === 1 ? '' : 's'}`}
          >
            <span className="universe-bubble-label">{bubble.label}</span>
          </div>
        ))}
      </div>

      {/* Same data, same onClick/onKeyDown/aria-label as the packed
          view above — only the arrangement differs, so a narrow screen
          still gets planet-like circles to tap, in a grid of cards
          instead of a 2D packed canvas, rather than falling back to a
          plain settings-style list. */}
      <div className="universe-stacked-wrap">
        <div className="universe-backdrop" aria-hidden="true" />
        <ul className="universe-stacked">
          {items.map((item) => (
            <li key={item.label}>
              <div
                className={`universe-card${selectedCategory === item.label ? ' universe-card-selected' : ''}`}
                role="button"
                tabIndex={0}
                onClick={() => onItemClick(item.label)}
                onKeyDown={(e) => handleKeyDown(e, item.label)}
                aria-label={`${item.label}: ${item.count} event${item.count === 1 ? '' : 's'}`}
              >
                <span
                  className="universe-card-planet"
                  style={{
                    width: item.radius,
                    height: item.radius,
                    backgroundColor: item.color,
                  }}
                />
                <span className="universe-card-label">{item.label}</span>
                <span className="universe-card-count">{item.count}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export default InterestUniverseStat
