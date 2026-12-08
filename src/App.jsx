import { useEffect, useState } from 'react'
import { db } from './db'
import { generateMockEvents } from './mockEvents'
import ActivitySearch from './ActivitySearch'
import ConfirmDialog from './ConfirmDialog'
import ImportZone from './ImportZone'
import Stats from './Stats'
import WrappedStory from './WrappedStory'
import Hero from './Hero'
import Footer from './Footer'
import Hands from './Hands'
import './App.css'

function App() {
  const [count, setCount] = useState(null) // null while we haven't checked the database yet
  const [realCount, setRealCount] = useState(null) // events that aren't mock data
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState(null)
  // A plain counter, not the event count: reloading mock data always
  // produces the same number of events (150), so passing `count` as
  // Stats' refreshToken meant React saw the "same" value and skipped
  // re-rendering — the database changed underneath but Stats never
  // found out. This increments on every refresh, changed count or not.
  const [generation, setGeneration] = useState(0)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  function refreshCount() {
    db.events
      .count()
      .then(setCount)
      .catch((err) => setError(err.message))
    db.events
      .filter((e) => !e.extra?.mock)
      .count()
      .then(setRealCount)
      .catch((err) => setError(err.message))
    setGeneration((g) => g + 1)
  }

  useEffect(refreshCount, [])

  async function handleLoadMockData() {
    setAdding(true)
    setError(null)
    try {
      // Replace any previous mock batch rather than piling on top of it,
      // so clicking this again gives a fresh random dataset instead of
      // silently stacking. Real imported data is never touched here.
      await db.events.filter((e) => e.extra?.mock).delete()
      const events = generateMockEvents()
      await db.events.bulkPut(events)
      refreshCount()
    } catch (err) {
      setError(err.message)
    } finally {
      setAdding(false)
    }
  }

  async function handleConfirmDelete() {
    setConfirmingDelete(false)
    setError(null)
    try {
      await db.events.clear()
      refreshCount()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <Hands />
      <main className="app">
        <Hero />

      <section className="card" id="import">
        <h2>Import your data</h2>
        <p className="card-hint">
          No account connection, no API key, no login — just a file you download once
          from Google and drag in below. Nothing ever leaves this device.
        </p>
        <ol className="import-steps">
          <li>
            Go to{' '}
            <a className="card-link" href="https://takeout.google.com/" target="_blank" rel="noreferrer">
              Google Takeout
            </a>
            .
          </li>
          <li>
            Click <strong>Deselect all</strong> at the top — Takeout starts with
            every Google product checked.
          </li>
          <li>
            Find <strong>YouTube and YouTube Music</strong> in the list and check
            just that one.
          </li>
          <li>
            Click the <strong>All YouTube data included</strong> button underneath
            it (not "Multiple formats" — that one's just JSON vs. HTML, which
            Footprint reads either way), and uncheck everything except{' '}
            <strong>history</strong> — that's the only part Footprint reads.
            Leaving <strong>videos</strong> checked can turn a few-MB export into
            several gigabytes of your actual uploaded or recorded video files.
          </li>
          <li>
            Click through to create the export (.zip is fine). Google emails you a
            download link — sometimes in minutes, sometimes longer.
          </li>
        </ol>
        <p className="card-hint">Drag the file in below as-is, zipped or not.</p>
        <ImportZone onImported={refreshCount} />
      </section>

      <ActivitySearch refreshToken={generation} />

      <WrappedStory refreshToken={generation} />

      <Stats refreshToken={generation} />

      <section className="card card-secondary">
        <h2>No exports yet?</h2>
        <p className="card-hint">
          Try the app with generated sample data while you wait for your
          real exports to arrive.
        </p>

        {error && <p className="error">Something went wrong: {error}</p>}

        {count === null && !error ? (
          <p className="status">Loading…</p>
        ) : (
          <>
            <p className="status">
              {count === 0 ? 'No events yet.' : `${count} events loaded.`}
            </p>
            <button
              onClick={handleLoadMockData}
              disabled={adding || realCount > 0}
              title={realCount > 0 ? 'Delete your current data first to try sample data' : undefined}
            >
              {adding ? 'Loading…' : count > 0 ? 'Load a new random dataset' : 'Load mock data'}
            </button>
            {realCount > 0 && (
              <p className="card-hint">
                Delete your current data first (below) to try sample data — this
                keeps it from mixing with what you imported.
              </p>
            )}
          </>
        )}

        <div className="danger-zone">
          <p className="card-hint">
            Everything above is stored only in this browser. You can wipe it
            at any time — this clears mock data and anything you've
            imported, for good.
          </p>
          <button
            type="button"
            className="button-plain"
            onClick={() => setConfirmingDelete(true)}
            disabled={count === 0 || count === null}
          >
            Delete all my data
          </button>
        </div>
      </section>

        <Footer />
      </main>

      <ConfirmDialog
        open={confirmingDelete}
        title="Delete all data?"
        message="This removes everything imported and any mock data, and cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmingDelete(false)}
      />
    </>
  )
}

export default App
