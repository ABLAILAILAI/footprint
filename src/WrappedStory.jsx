import { useEffect, useState } from 'react'
import { db } from './db'
import { activityCalendar, categorizeInterests, describeActivityCalendar, mostRecentYear, topCreators } from './analysis'
import { downloadWrappedCard } from './wrappedImage'
import './WrappedStory.css'

// First, smallest version of "Digital Wrapped" — static cards only, no
// animation library. Deliberately reuses the exact same functions (and
// the same mostRecentYear() scope) the Calendar/Channels/Interests
// tabs already use, rather than recomputing anything, so a card here
// can never quietly disagree with the tab that shows the same fact —
// that was the specific risk Haoran asked about before approving this.
function buildCards({ calendar, creators, interests }) {
  const cards = []

  const calendarText = describeActivityCalendar(calendar)
  cards.push({
    title: 'Your busiest day',
    body: calendarText ?? "We don't have enough activity yet to find your busiest day.",
  })

  const topCreator = creators.ranked[0]
  cards.push({
    title: 'Your top channel',
    body: topCreator
      ? `You watched ${topCreator.creator} the most — ${topCreator.count} times.`
      : "We don't have enough watch history with a channel name yet.",
  })

  const topInterest = interests.ranked[0]
  cards.push({
    title: 'Your top interest',
    body: topInterest
      ? `${topInterest.label} was your biggest interest this year — ${topInterest.count} events.`
      : "We don't have enough data yet to find a top interest.",
  })

  return cards
}

function WrappedStory({ refreshToken }) {
  const [status, setStatus] = useState('loading') // 'loading' | 'empty' | 'ready' | 'error'
  const [error, setError] = useState(null)
  const [cards, setCards] = useState([])
  const [index, setIndex] = useState(0)
  // Only affects which way the next card animates in (left vs right) —
  // purely presentational, same data and same index logic either way.
  const [direction, setDirection] = useState('next')
  const [downloadState, setDownloadState] = useState('idle') // 'idle' | 'working' | 'error'

  async function handleDownload() {
    setDownloadState('working')
    try {
      await downloadWrappedCard(cards[index], index)
      setDownloadState('idle')
    } catch {
      setDownloadState('error')
    }
  }

  function goTo(nextIndex, dir) {
    setDirection(dir)
    setIndex(nextIndex)
  }

  // Jumping straight to a dot still has a direction, for the same
  // reason Back/Next do: forward if the target is later, backward if
  // it's earlier, so the animation never looks like it moved the wrong
  // way. Clicking the dot that's already active is a no-op.
  function goToCard(targetIndex) {
    if (targetIndex === index) return
    goTo(targetIndex, targetIndex > index ? 'next' : 'back')
  }

  useEffect(() => {
    setIndex(0)
    // A fresh dataset's first card should never inherit a stale
    // slide-in direction left over from whatever the user last
    // clicked on the previous dataset.
    setDirection('next')
    db.events
      .toArray()
      .then((allEvents) => {
        if (allEvents.length === 0) {
          setStatus('empty')
          return
        }
        const events = mostRecentYear(allEvents)
        setCards(
          buildCards({
            calendar: activityCalendar(events),
            creators: topCreators(events),
            interests: categorizeInterests(events),
          }),
        )
        setStatus('ready')
      })
      .catch((err) => {
        setError(err.message)
        setStatus('error')
      })
  }, [refreshToken])

  if (status === 'loading' || status === 'empty') return null

  return (
    <section className="card" id="wrapped">
      <h2>Your year, wrapped</h2>
      {status === 'error' ? (
        <p className="error">Couldn't build your story: {error}</p>
      ) : (
        <>
          <div
            // key forces React to remount the card on every index change,
            // which is what restarts the CSS entrance animation below —
            // no animation library involved, just a plain keyframe that
            // reruns on mount.
            key={index}
            className={`wrapped-card wrapped-card-${index % 3} wrapped-card-in-${direction}`}
          >
            <h3>{cards[index].title}</h3>
            <p>{cards[index].body}</p>
          </div>
          <div className="wrapped-dots" role="group" aria-label="Jump to a card">
            {cards.map((card, i) => (
              <button
                key={i}
                type="button"
                className={`wrapped-dot${i === index ? ' wrapped-dot-active' : ''}`}
                aria-label={`Card ${i + 1} of ${cards.length}: ${card.title}`}
                aria-current={i === index ? 'true' : undefined}
                onClick={() => goToCard(i)}
              />
            ))}
          </div>
          <div className="wrapped-controls">
            <button
              type="button"
              onClick={() => goTo(index - 1, 'back')}
              disabled={index === 0}
            >
              Back
            </button>
            <span className="wrapped-counter">
              {index + 1} of {cards.length}
            </span>
            <button
              type="button"
              onClick={() => goTo(index + 1, 'next')}
              disabled={index === cards.length - 1}
            >
              Next
            </button>
          </div>
          <div className="wrapped-download-row">
            <button
              type="button"
              className="wrapped-download-button"
              onClick={handleDownload}
              disabled={downloadState === 'working'}
            >
              {downloadState === 'working' ? 'Generating…' : 'Download Image'}
            </button>
            {downloadState === 'error' && (
              <p className="error">Couldn't generate the image. Try again.</p>
            )}
          </div>
        </>
      )}
    </section>
  )
}

export default WrappedStory
