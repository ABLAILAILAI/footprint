import { useEffect, useMemo, useState } from 'react'
import CategoryDrilldown from './CategoryDrilldown'
import { db } from './db'
import { searchEvents } from './analysis'
import './ActivitySearch.css'

const DEBOUNCE_MS = 200

// A cross-cutting utility, not another analytics tab: it searches the
// FULL imported history (see searchEvents()), which is broader than
// "Your interests" ever scopes to, so it lives as its own card rather
// than nested inside Stats. Loads events itself, the same
// db.events.toArray() + refreshToken pattern Stats already uses,
// rather than threading events down from a shared parent — keeps this
// fully decoupled from Stats' own tab/chart-type state, so typing here
// never resets whatever the user was looking at there.
function ActivitySearch({ refreshToken }) {
  const [events, setEvents] = useState([])
  const [status, setStatus] = useState('loading') // 'loading' | 'empty' | 'ready' | 'error'
  const [error, setError] = useState(null)
  const [inputValue, setInputValue] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')

  useEffect(() => {
    db.events
      .toArray()
      .then((allEvents) => {
        setEvents(allEvents)
        setStatus(allEvents.length === 0 ? 'empty' : 'ready')
      })
      .catch((err) => {
        setError(err.message)
        setStatus('error')
      })
  }, [refreshToken])

  // The input itself updates instantly so typing never feels laggy;
  // only the actual (potentially large) filter + re-render is delayed,
  // so it reruns once per pause in typing, not once per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(inputValue), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [inputValue])

  const trimmedQuery = debouncedQuery.trim()
  const results = useMemo(
    () => (trimmedQuery === '' ? [] : searchEvents(events, trimmedQuery)),
    [events, trimmedQuery],
  )

  // Nothing imported yet — a search box with nothing to search is just
  // noise before the first import or mock dataset.
  if (status === 'loading' || status === 'empty') return null

  return (
    <section className="card" id="search">
      <h2>Search your activity</h2>
      {status === 'error' ? (
        <p className="error">Couldn't load your data to search: {error}</p>
      ) : (
        <>
          <input
            type="search"
            className="search-input"
            aria-label="Search your activity"
            placeholder="Search your videos…"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
          />
          {trimmedQuery !== '' && (
            <CategoryDrilldown
              category={{
                label: `Results for "${trimmedQuery}"`,
                count: results.length,
                members: results,
              }}
              onClose={() => setInputValue('')}
            />
          )}
        </>
      )}
    </section>
  )
}

export default ActivitySearch
