import { groupCategoryMembers } from './analysis'
import './Stats.css'

const PLATFORM_LABELS = {
  youtube: 'YouTube',
  spotify: 'Spotify',
  netflix: 'Netflix',
  instagram: 'Instagram',
}

const DRILLDOWN_VISIBLE_LIMIT = 40

function formatDrilldownDate(timestamp) {
  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

/** Shows what actually makes up one interest category, calendar day,
 * timeline cell, or search result — the real titles behind the count,
 * grouped so a repeat view reads as "×3" instead of three
 * identical-looking rows. Nothing here is a summary or a guess: every
 * member line is a real event, or a real group of them.
 *
 * Each member normally carries its own `reason` (why it was classified
 * that way, or what time of day it happened) — Activity Search is the
 * one caller with no such reason, so the meta line falls back to the
 * group's most recent match date instead, rather than search results
 * disguising a timestamp as a classification reason. */
function CategoryDrilldown({ category, onClose }) {
  if (!category) return null

  const grouped = groupCategoryMembers(category.members)
  const visible = grouped.slice(0, DRILLDOWN_VISIBLE_LIMIT)
  const hiddenCount = grouped.length - visible.length

  return (
    <div className="category-drilldown">
      <div className="category-drilldown-header">
        <p>
          <strong>{category.label}</strong> — {category.count} event{category.count === 1 ? '' : 's'}
        </p>
        <button type="button" className="category-drilldown-close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      {grouped.length === 0 ? (
        <p className="status">No matching events.</p>
      ) : (
        <ul className="category-drilldown-list">
          {visible.map((member) => (
            <li key={`${member.title}|${member.creator ?? ''}`}>
              <div className="category-drilldown-title">
                {member.title}
                {member.count > 1 && <span className="category-drilldown-badge">×{member.count}</span>}
              </div>
              <div className="category-drilldown-meta">
                {member.creator ? `${member.creator} · ` : ''}
                {PLATFORM_LABELS[member.platform] ?? member.platform}
                {' · '}
                {member.reason ?? formatDrilldownDate(member.lastTimestamp)}
              </div>
            </li>
          ))}
        </ul>
      )}
      {hiddenCount > 0 && (
        <p className="category-drilldown-more">+{hiddenCount} more, not shown</p>
      )}
    </div>
  )
}

export default CategoryDrilldown
