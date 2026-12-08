// Descriptive statistics computed purely from the unified event format —
// never raw platform data — so these work the same regardless of which
// platform an event came from. Everything here is plain counting and
// sorting, not machine learning or anything backed by personality-
// prediction research; see the "Rough interest categories" labeling in
// the UI for why that distinction matters.

const YEAR_MS = 365 * 24 * 60 * 60 * 1000

/** Narrows events down to the most recent year of activity, relative to
 * the newest event rather than "now" (so this adapts to whenever the
 * export was actually taken). A real export can hold several years of
 * history — Google doesn't expire it — and without this, "year in
 * review" stats quietly become a lifetime average blending together
 * very different life phases, which looks wrong because it is: someone
 * looking for their current routine shouldn't see it diluted by middle
 * school. */
export function mostRecentYear(events) {
  if (events.length === 0) return events
  let latest = -Infinity
  for (const event of events) {
    if (event.timestamp > latest) latest = event.timestamp
  }
  const cutoff = latest - YEAR_MS
  return events.filter((event) => event.timestamp >= cutoff)
}

const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'of', 'to', 'in', 'on', 'for',
  'with', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'how', 'what',
  'why', 'when', 'where', 'who', 'which', 'this', 'that', 'these', 'those',
  'it', 'its', 'as', 'at', 'by', 'from', 'do', 'does', 'did', 'can',
  'could', 'will', 'would', 'should', 'i', 'you', 'your', 'me', 'my',
])

/** Ranks creators (channels/artists/shows) by how many "watch" events
 * they appear in. Some export formats (notably YouTube's HTML export)
 * never include creator info, so this also reports how many watch
 * events had no creator to count, rather than silently ignoring them.
 * Also reports the full distinct-channel count and total watch events
 * with a creator, so callers can describe a share like "40% of your
 * watch history" without re-deriving it from a list that's been
 * truncated to `limit`. */
export function topCreators(events, { limit = 10 } = {}) {
  const counts = new Map()
  let missingCreator = 0

  for (const event of events) {
    if (event.type !== 'watch') continue
    if (!event.creator) {
      missingCreator++
      continue
    }
    counts.set(event.creator, (counts.get(event.creator) ?? 0) + 1)
  }

  const allRanked = [...counts.entries()].sort((a, b) => b[1] - a[1])
  const ranked = allRanked.slice(0, limit).map(([creator, count]) => ({ creator, count }))
  const totalWithCreator = allRanked.reduce((sum, [, count]) => sum + count, 0)

  return { ranked, missingCreator, totalWithCreator, distinctCount: allRanked.length }
}

/** Counts word frequency across "search" event titles, for a keyword
 * word-cloud. Filters common stopwords and very short words so the
 * result is dominated by meaningful terms, not "the"/"how"/"a". */
export function topSearchKeywords(events, { limit = 20 } = {}) {
  const counts = new Map()

  for (const event of events) {
    if (event.type !== 'search') continue
    const words = event.title.toLowerCase().match(/[a-z0-9']+/g) ?? []
    for (const word of words) {
      if (word.length < 3 || STOPWORDS.has(word)) continue
      counts.set(word, (counts.get(word) ?? 0) + 1)
    }
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word, count]) => ({ word, count }))
}

/** Turns a topSearchKeywords() result into a plain-English sentence
 * naming the most common search term, or null if there's nothing to
 * describe yet. */
export function describeTopKeywords(keywords) {
  if (keywords.length === 0) return null
  const top = keywords[0]
  const timeWord = top.count === 1 ? 'time' : 'times'
  let sentence = `"${top.word}" is your most common search term, appearing ${top.count} ${timeWord}`
  if (keywords.length > 1) {
    sentence += `, ahead of "${keywords[1].word}" in second place`
  }
  return `${sentence}.`
}

/** Says whether the top search term is a recurring, specific interest
 * or whether searches are spread broadly across many topics, based on
 * how much of the shown keyword list the top term accounts for. */
export function describeSearchFocus(keywords) {
  if (keywords.length === 0) return null
  const totalShown = keywords.reduce((sum, k) => sum + k.count, 0)
  const topShare = Math.round((keywords[0].count / totalShown) * 100)
  if (topShare >= 25) {
    return `"${keywords[0].word}" alone makes up ${topShare}% of your most common search terms — that looks like a recurring, specific interest rather than scattered curiosity.`
  }
  return `No single term dominates — "${keywords[0].word}" is still only ${topShare}% of your most common search terms — so your searches look broad, touching a lot of different topics rather than circling back to one thing.`
}

const TIME_BUCKETS = [
  { label: 'Night Owl', hours: [22, 23, 0, 1, 2, 3, 4] },
  { label: 'Morning Person', hours: [5, 6, 7, 8, 9, 10, 11] },
  { label: 'Afternoon', hours: [12, 13, 14, 15, 16] },
  { label: 'Evening', hours: [17, 18, 19, 20, 21] },
]

/** Buckets events into which part of the day they happened, and
 * returns both the raw counts and which bucket had the most activity
 * (or null if there's no data yet). */
export function activityByTimeOfDay(events) {
  const counts = Object.fromEntries(TIME_BUCKETS.map((b) => [b.label, 0]))
  const hourOf = (event) => new Date(event.timestamp).getHours()

  for (const event of events) {
    const hour = hourOf(event)
    const bucket = TIME_BUCKETS.find((b) => b.hours.includes(hour))
    if (bucket) counts[bucket.label]++
  }

  const total = events.length
  let topLabel = null
  let topCount = 0
  for (const [label, count] of Object.entries(counts)) {
    if (count > topCount) {
      topLabel = label
      topCount = count
    }
  }

  return {
    counts,
    total,
    topLabel,
    topPercent: total > 0 ? Math.round((topCount / total) * 100) : 0,
  }
}

/** Says whether a time-of-day result is a strong pattern or close to
 * what you'd expect if activity were spread evenly across the four
 * buckets (25% each), rather than just repeating the percentage. */
export function describeTimeOfDayStrength({ topLabel, topPercent }) {
  if (topLabel === null) return null
  if (topPercent >= 50) {
    return `That's a strong pattern — over half of your activity falls in that one window, not spread evenly across the day.`
  }
  if (topPercent >= 32) {
    return `That's a moderate lean — more than the 25% you'd expect if activity were spread evenly across the four windows, but not overwhelming.`
  }
  return `That's a fairly even spread — ${topPercent}% is close to the 25% you'd expect if your activity were spread evenly across the day, so there's no strong time-of-day pattern here.`
}

// Deliberately hedged ("often lines up with", "the data can't tell
// which") rather than stated as fact — a time-of-day bucket is a
// correlation, not a diagnosis of why someone keeps that schedule.
const TIME_OF_DAY_MEANING = {
  'Night Owl': "Late-night activity like this often lines up with staying up after schoolwork or socializing winds down, or just a naturally later schedule — the data can't tell which.",
  'Morning Person': 'Morning-heavy activity like this often lines up with a routine built around the start of the day, like checking things before class or work.',
  'Afternoon': 'Afternoon-heavy activity like this often lines up with breaks between classes or work, or downtime right after.',
  'Evening': 'Evening-heavy activity like this often lines up with winding down once the day is mostly done.',
}

/** Turns a time-of-day bucket label into a hedged, plain-English guess
 * at what a routine like that might reflect, or null for a bucket this
 * has no guess for. */
export function describeTimeOfDayMeaning(topLabel) {
  return TIME_OF_DAY_MEANING[topLabel] ?? null
}

/** A plain "10pm-5am" window for a time-of-day bucket label. This
 * exists specifically because "Night Owl" here (10pm-5am) and Habit
 * Insights' late-night share (a stricter 11pm-4am) are genuinely
 * different windows and can report different percentages for the same
 * person — stating each one's own exact hours plainly, in place, is
 * enough to stop that from reading as the app contradicting itself;
 * neither needs to reference the other. */
export function describeTimeOfDayWindow(topLabel) {
  const bucket = TIME_BUCKETS.find((b) => b.label === topLabel)
  if (!bucket) return null
  const start = bucket.hours[0]
  const end = (bucket.hours[bucket.hours.length - 1] + 1) % 24
  return `${HOUR_LABELS[start]}-${HOUR_LABELS[end]}`
}

/** Says whether activityByTimeOfDay()'s busiest window also shows up as
 * a visible cluster in a scatter of individual events, or whether
 * activity looks scattered across the day instead — reuses the same
 * bucket result rather than re-deriving clustering from the raw points. */
export function describeScatterClustering({ topLabel, topPercent }) {
  if (topLabel === null) return null
  if (topPercent >= 50) {
    return `Clustered, not scattered: ${topPercent}% of these events fall in your ${topLabel} window, so you should see a visible band of dots there rather than an even spread.`
  }
  if (topPercent >= 32) {
    return `Somewhat clustered: there's a visible lean toward your ${topLabel} window (${topPercent}% of events), but plenty of dots fall outside it too.`
  }
  return `Pretty scattered: no single part of the day dominates (your busiest window is only ${topPercent}%), so the dots should look spread up and down the chart rather than banded.`
}

const INTEREST_CATEGORIES = [
  {
    label: 'Gaming',
    keywords: ['gameplay', 'gaming', 'playthrough', 'speedrun', 'walkthrough', "let's play", 'boss fight'],
  },
  {
    label: 'Education & Tutorials',
    keywords: ['tutorial', 'how to', 'explained', 'lecture', 'course', 'crash course', 'documentary'],
  },
  {
    label: 'Technology',
    keywords: ['review', 'unboxing', 'coding', 'programming', 'software', 'app', 'ai ', 'tech '],
  },
  {
    label: 'Sports',
    keywords: ['highlights', ' vs ', 'vs.', 'game recap', 'full game', 'championship', 'playoffs', 'press conference'],
  },
  {
    label: 'Music',
    keywords: [
      'official video', 'official audio', 'official music video', 'lyrics', 'album', 'remix',
      'live performance', 'acoustic', 'music video',
    ],
  },
  {
    label: 'News & Politics',
    keywords: ['news', 'breaking', 'politics', 'election'],
  },
  {
    label: 'Comedy & Entertainment',
    keywords: ['funny', 'prank', 'comedy', 'vlog', 'reaction'],
  },
]

// Some platforms carry no useful title text to keyword-match against —
// a Spotify song title tells you nothing about genre, for instance —
// but the platform itself already tells us the real category with more
// confidence than guessing from the title would. Used only when no
// keyword match was found, so a YouTube video that happens to be about
// music still gets tagged Music by its title. Deliberately has no entry
// for Instagram: likes/comments/follows are interactions, not content
// consumed, so they're excluded below rather than mapped to a guessed
// "Social Media" interest.
const PLATFORM_FALLBACK = {
  spotify: 'Music',
  netflix: 'TV & Movies',
}

// The event types that represent actually consuming content (as
// opposed to an interaction like a like/comment/follow), and so count
// toward an "interest". Spotify's events are "listen", not "watch".
const CONTENT_TYPES = new Set(['watch', 'search', 'listen'])

const GENERAL_LABEL = 'General'

/** The one, shared classification rule — used by categorizeInterests()
 * and interestsOverTime() alike, so the two can never quietly drift
 * apart into disagreeing about what category an event belongs to.
 * Returns null for events that aren't real content consumption (likes,
 * comments, follows), or { label, reason } where reason is always the
 * literal, true cause: the real keyword that matched, the platform
 * fallback that applied, or — for General — the honest "no match"
 * explanation. Nothing here is invented for explanatory purposes. */
function classifyEvent(event) {
  if (!CONTENT_TYPES.has(event.type)) return null

  const text = event.title.toLowerCase()
  const match = INTEREST_CATEGORIES.find((c) => c.keywords.some((k) => text.includes(k)))

  if (match) {
    const keyword = match.keywords.find((k) => text.includes(k))
    return { label: match.label, reason: `Title matched "${keyword}"` }
  }
  if (PLATFORM_FALLBACK[event.platform]) {
    return { label: PLATFORM_FALLBACK[event.platform], reason: `Classified by platform (${event.platform})` }
  }
  return { label: GENERAL_LABEL, reason: 'No matching keyword found' }
}

/** A simple keyword-matching heuristic over watched/searched/listened
 * titles — not backed by any personality or interest-prediction
 * research, just pattern matching Claude wrote (see classifyEvent()).
 *
 * Each ranked category also carries `members`: the actual events sorted
 * into it, each with its real classification reason. Genuine repeat
 * views (the same video watched twice) each keep their own entry, so a
 * member list's length always matches its category's count. */
export function categorizeInterests(events) {
  const labels = [...INTEREST_CATEGORIES.map((c) => c.label), ...Object.values(PLATFORM_FALLBACK), GENERAL_LABEL]
  const counts = new Map(labels.map((label) => [label, 0]))
  const members = new Map(labels.map((label) => [label, []]))
  let consideredTotal = 0

  for (const event of events) {
    const classified = classifyEvent(event)
    if (!classified) continue
    consideredTotal++

    counts.set(classified.label, counts.get(classified.label) + 1)
    members.get(classified.label).push({
      title: event.title,
      creator: event.creator,
      platform: event.platform,
      timestamp: event.timestamp,
      reason: classified.reason,
    })
  }

  const ranked = [...counts.entries()]
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => ({ label, count, members: members.get(label) }))

  return { ranked, consideredTotal }
}

const LOW_DATA_THRESHOLD = 5

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

function formatMonthLabel(key) {
  const [y, m] = key.split('-').map(Number)
  return `${MONTH_ABBR[m - 1]} ${y}`
}

/** Buckets events by calendar month and classifies each one with the
 * exact same rule categorizeInterests() uses (classifyEvent, shared by
 * both). Every month in range is included even when nothing happened —
 * a gap is real information, not something to silently skip — with
 * `total: 0` and no percentages (a percentage with a zero denominator
 * isn't a number, so this never invents one; the caller shows "No
 * recorded activity" instead). Months with 1-4 events are flagged
 * `lowData`: a plain, disclosed product threshold for readability, not
 * a claim of statistical significance. Each month's category counts
 * always sum to that month's total, and each percentage is computed
 * from that same month's total — never a different window's. */
export function interestsOverTime(events) {
  if (events.length === 0) return { months: [], categoryLabels: [] }

  const timestamps = events.map((e) => e.timestamp).sort((a, b) => a - b)
  const minMonth = startOfMonth(new Date(timestamps[0]))
  const maxMonth = startOfMonth(new Date(timestamps[timestamps.length - 1]))

  const buckets = new Map()
  for (let t = new Date(minMonth); t <= maxMonth; t.setMonth(t.getMonth() + 1)) {
    buckets.set(monthKey(t), { total: 0, counts: new Map(), members: new Map() })
  }

  const overallCounts = new Map()

  for (const event of events) {
    const classified = classifyEvent(event)
    if (!classified) continue

    const bucket = buckets.get(monthKey(new Date(event.timestamp)))
    if (!bucket) continue // outside the computed range; shouldn't happen, but never crash on it

    bucket.total++
    bucket.counts.set(classified.label, (bucket.counts.get(classified.label) ?? 0) + 1)
    if (!bucket.members.has(classified.label)) bucket.members.set(classified.label, [])
    bucket.members.get(classified.label).push({
      title: event.title,
      creator: event.creator,
      platform: event.platform,
      timestamp: event.timestamp,
      reason: classified.reason,
    })

    overallCounts.set(classified.label, (overallCounts.get(classified.label) ?? 0) + 1)
  }

  // Most-prominent-first, matching how every other ranked list in this
  // app orders categories — not alphabetical, which would be arbitrary.
  const categoryLabels = [...overallCounts.entries()].sort((a, b) => b[1] - a[1]).map(([label]) => label)

  const months = [...buckets.entries()].map(([key, bucket]) => {
    const counts = categoryLabels.map((label) => bucket.counts.get(label) ?? 0)
    const percentages = allocateIntegerPercentages(counts)
    return {
      month: key,
      label: formatMonthLabel(key),
      total: bucket.total,
      lowData: bucket.total > 0 && bucket.total < LOW_DATA_THRESHOLD,
      categories: categoryLabels.map((label, i) => ({
        label,
        count: counts[i],
        percent: percentages[i],
        members: bucket.members.get(label) ?? [],
      })),
    }
  })

  return { months, categoryLabels }
}

/** Rounds a set of counts to whole percentages that always sum to
 * exactly 100 (or to null for every entry, if the total is zero) — the
 * "largest remainder method": round every share down first, then hand
 * the few leftover points to whichever shares were closest to rounding
 * up. Independent per-category rounding (Math.round on each one alone)
 * can drift a month's stacked total to 99% or 101%, which is visibly
 * wrong on a 100%-stacked chart and overflows a fixed 0-100 axis. */
function allocateIntegerPercentages(counts) {
  const total = counts.reduce((sum, c) => sum + c, 0)
  if (total === 0) return counts.map(() => null)

  const exact = counts.map((c) => (c / total) * 100)
  const base = exact.map((e) => Math.floor(e))
  const remainders = exact.map((e, i) => e - base[i])
  const deficit = 100 - base.reduce((sum, b) => sum + b, 0)

  const byLargestRemainder = base
    .map((_, i) => i)
    .sort((a, b) => remainders[b] - remainders[a])

  const result = [...base]
  for (let i = 0; i < deficit; i++) {
    result[byLargestRemainder[i]]++
  }
  return result
}

/** Groups a category's members by title + creator, so a video watched
 * several times shows as one row with a ×N count instead of N
 * identical-looking rows — while every genuine repeat view is still
 * counted (the group counts always sum to members.length). Sorted by
 * most recent occurrence first. */
export function groupCategoryMembers(members) {
  const groups = new Map()

  for (const member of members) {
    const key = `${member.title}\u0000${member.creator ?? ''}`
    const existing = groups.get(key)
    if (existing) {
      existing.count++
      existing.lastTimestamp = Math.max(existing.lastTimestamp, member.timestamp)
    } else {
      groups.set(key, {
        title: member.title,
        creator: member.creator,
        platform: member.platform,
        reason: member.reason,
        count: 1,
        lastTimestamp: member.timestamp,
      })
    }
  }

  return [...groups.values()].sort((a, b) => b.lastTimestamp - a.lastTimestamp)
}

// A short, hand-picked list per category — not personalized or backed
// by any recommendation algorithm, just well-known names people into
// that category commonly enjoy. There's no backend here to generate
// real recommendations without sending someone's data off their
// device, so this is the honest alternative: a static list, labeled as
// exactly that in the UI. No entry for "General" — it's a catch-all,
// not a real taste, so there's nothing sensible to recommend from it.
//
// Each entry's `url` was individually verified (real search, not a
// handle guessed from the display name) — see PLAN.md, 2026-12-06, for
// the research behind every entry here. `url: null` means verification
// came back unresolved, ambiguous between multiple real channels, or
// found the name no longer maps to an active channel at all — those
// render as plain, non-clickable text rather than risk a wrong link.
const RECOMMENDATIONS = {
  Gaming: [
    { name: 'PewDiePie', url: 'https://www.youtube.com/@PewDiePie' },
    { name: 'Markiplier', url: 'https://www.youtube.com/@markiplier' },
    // A separate, unrelated "Summoning Sharks" (NHL) channel exists — not this one.
    { name: 'Summoning Salt', url: 'https://www.youtube.com/@summoningsalt' },
    // @dream is Dream's main channel; he also runs several side channels
    // (DreamXD, Dream Team, Dream Music, ...) — don't substitute one of those.
    { name: 'Dream', url: 'https://www.youtube.com/@dream' },
    { name: 'jacksepticeye', url: 'https://www.youtube.com/@jacksepticeye' },
  ],
  'Education & Tutorials': [
    { name: 'CrashCourse', url: 'https://www.youtube.com/@crashcourse' },
    // A separate "2veritasium" (behind-the-scenes) channel exists — not this one.
    { name: 'Veritasium', url: 'https://www.youtube.com/@veritasium' },
    { name: '3Blue1Brown', url: 'https://www.youtube.com/@3blue1brown' },
    // "Khan Academy Kids" (@khanacademykids) is a separate, different channel.
    { name: 'Khan Academy', url: 'https://www.youtube.com/@khanacademy' },
    { name: 'TED-Ed', url: 'https://www.youtube.com/@teded' },
  ],
  Technology: [
    // A decoy "@mkbhd102" (~3.8K subs) is NOT Marques Brownlee's real channel.
    { name: 'MKBHD', url: 'https://www.youtube.com/@mkbhd' },
    { name: 'Linus Tech Tips', url: 'https://www.youtube.com/@linustechtips' },
    { name: 'Fireship', url: 'https://www.youtube.com/@Fireship' },
    // A separate side channel "@ThePrimeTimeagen" exists — don't substitute it.
    { name: 'ThePrimeagen', url: 'https://www.youtube.com/@ThePrimeagen' },
    { name: 'Two Minute Papers', url: 'https://www.youtube.com/@twominutepapers' },
  ],
  Sports: [
    // Unresolved: multiple legitimate ESPN-family channels exist (main,
    // "ESPN Fans", a kids' spinoff) and it's unclear which this intended.
    { name: 'ESPN', url: null },
    // Separate "B/R Football" and "B/R Cartoons" channels exist — not this one.
    { name: 'Bleacher Report', url: 'https://www.youtube.com/@bleacherreport' },
    { name: 'NFL', url: 'https://www.youtube.com/@nfl' },
    // BTN's YouTube presence is fragmented into sport-specific channels
    // (@B1GFootball, @B1GMBB, ...) — @BTN is the verified main/umbrella one.
    { name: 'Big Ten Network', url: 'https://www.youtube.com/@BTN' },
    // Unresolved: no official "SEC Network"-branded channel could be found;
    // its TV content appears to be distributed via ESPN's platforms instead.
    // Needs a decision (replace or drop) — see PLAN.md, 2026-12-06.
    { name: 'SEC Network', url: null },
  ],
  Music: [
    { name: 'The Weeknd', url: 'https://www.youtube.com/@theweeknd' },
    { name: 'Harry Styles', url: 'https://www.youtube.com/@harrystyles' },
    { name: 'Billie Eilish', url: 'https://www.youtube.com/@billieeilish' },
    { name: 'Tame Impala', url: 'https://www.youtube.com/@tameimpala' },
    { name: 'Dua Lipa', url: 'https://www.youtube.com/@dualipa' },
  ],
  'News & Politics': [
    // "NPR Music" (@nprmusic) is a separate, larger channel — not this one.
    { name: 'NPR', url: 'https://www.youtube.com/@npr' },
    { name: 'PBS NewsHour', url: 'https://www.youtube.com/@PBSNewsHour' },
    { name: 'Vox', url: 'https://www.youtube.com/@vox' },
    { name: 'AP', url: 'https://www.youtube.com/@AssociatedPress' },
    { name: 'Reuters', url: 'https://www.youtube.com/@reuters' },
  ],
  'Comedy & Entertainment': [
    { name: 'Saturday Night Live', url: 'https://www.youtube.com/@saturdaynightlive' },
    { name: 'Dry Bar Comedy', url: 'https://www.youtube.com/@DryBarComedy' },
    // Unresolved: trackers consistently report @keyandpeele, but the page
    // itself couldn't be directly confirmed as live — check before linking.
    { name: 'Key & Peele', url: null },
    // Unresolved: CollegeHumor rebranded entirely to "Dropout" in Sept.
    // 2023 — no channel operates under the CollegeHumor name anymore.
    // Needs a decision (replace or drop) — see PLAN.md, 2026-12-06.
    { name: 'CollegeHumor', url: null },
    // Unresolved: almost certainly means The Tonight Show's channel, not a
    // personal Fallon channel, but the exact handle wasn't page-confirmed.
    { name: 'Jimmy Fallon', url: null },
  ],
  'TV & Movies': [
    { name: 'A24', url: 'https://www.youtube.com/@A24' },
    { name: 'Pitch Meeting', url: 'https://www.youtube.com/@PitchMeetings' },
    // A separate "Screen Rant Plus" channel exists — not this one.
    { name: 'Screen Rant', url: 'https://www.youtube.com/@ScreenRant' },
    { name: 'Netflix Is a Joke', url: 'https://www.youtube.com/@netflixisajoke' },
    // Unresolved: Fandango's YouTube presence is fragmented, and the large
    // trailers channel it used to run is now "Rotten Tomatoes Movieclips"
    // after a 2022 rebrand — not under the Fandango name anymore.
    { name: 'Fandango', url: null },
  ],
}

/** Every distinct creator (channel/artist/show) that appears anywhere in
 * the given events, normalized for matching against the hand-picked
 * RECOMMENDATIONS names. Deliberately not topCreators() — that's capped
 * to its `limit` (10 by default) for the Top Channels chart, so using it
 * here would let a channel someone watches only occasionally, but has
 * genuinely already seen, slip through as a "new" recommendation. This
 * looks at every event with a creator, of any type, so liking or
 * listening to someone also counts as already knowing them. */
export function allKnownCreators(events) {
  const known = new Set()
  for (const event of events) {
    if (event.creator) known.add(event.creator.trim().toLowerCase())
  }
  return known
}

/** Suggests a few channels/artists/shows for each of the viewer's top
 * couple of interest categories, skipping anything they already know
 * (per allKnownCreators() — their whole history, not just their top
 * creators) so it doesn't recommend something they already watch.
 * Reports *why* there's nothing to show, rather than a single generic
 * empty case: 'no-interests' when there was no real category to
 * recommend from in the first place (nothing classified, or only
 * General), vs. 'all-known' when there were categories to work with but
 * every name on their lists turned out to already be familiar. */
export function recommendationsFor({ interests, events, topCategories = 2, limit = 4 }) {
  const known = allKnownCreators(events)

  const candidates = interests.ranked.filter((r) => r.label !== GENERAL_LABEL && RECOMMENDATIONS[r.label])
  if (candidates.length === 0) {
    return { groups: [], reason: 'no-interests' }
  }

  const groups = candidates
    .slice(0, topCategories)
    .map(({ label, count }) => ({
      category: label,
      evidenceCount: count,
      suggestions: RECOMMENDATIONS[label]
        .filter((entry) => !known.has(entry.name.toLowerCase()))
        .slice(0, limit),
    }))
    .filter((entry) => entry.suggestions.length > 0)

  return { groups, reason: groups.length === 0 ? 'all-known' : null }
}

/** Turns a topCreators() result into a plain-English sentence describing
 * the top channel's share of watch history, or null if there's nothing
 * to describe yet. */
export function describeTopChannels({ ranked, totalWithCreator, distinctCount }) {
  if (ranked.length === 0) return null
  const top = ranked[0]
  const topShare = Math.round((top.count / totalWithCreator) * 100)
  const channelWord = distinctCount === 1 ? 'channel' : 'channels'
  let sentence = `You watched content from ${distinctCount} different ${channelWord}. ${top.creator} leads with ${topShare}% of your watch history`
  if (ranked.length > 1) {
    sentence += `, ahead of ${ranked[1].creator} in second place`
  }
  return `${sentence}.`
}

/** Says whether watch history is concentrated on a handful of favorite
 * channels or spread broadly across many, based on what share of
 * watch events the top 3 channels account for together. */
export function describeChannelConcentration({ ranked, totalWithCreator }) {
  if (ranked.length === 0 || totalWithCreator === 0) return null
  const topThreeShare = Math.round(
    (ranked.slice(0, 3).reduce((sum, c) => sum + c.count, 0) / totalWithCreator) * 100,
  )
  if (topThreeShare >= 60) {
    return `Your top 3 channels cover ${topThreeShare}% of your watch history — your viewing is concentrated on a small set of favorites rather than spread thin.`
  }
  if (topThreeShare >= 30) {
    return `Your top 3 channels cover ${topThreeShare}% of your watch history — you have some regulars, but a good share of your watching goes elsewhere too.`
  }
  return `Your top 3 channels only cover ${topThreeShare}% of your watch history — you're watching broadly across many channels rather than sticking to a few favorites.`
}

/** Turns a categorizeInterests() result into a plain-English sentence
 * describing the top one or two categories' share, or null if there's
 * nothing to describe yet. */
export function describeInterests({ ranked, consideredTotal }) {
  if (ranked.length === 0 || consideredTotal === 0) return null
  const top = ranked[0]
  const topShare = Math.round((top.count / consideredTotal) * 100)
  let sentence = `${top.label} makes up ${topShare}% of what you watched and searched for`
  if (ranked.length > 1) {
    const second = ranked[1]
    const secondShare = Math.round((second.count / consideredTotal) * 100)
    sentence += `, with ${second.label} next at ${secondShare}%`
  }
  return `${sentence}.`
}

/** Says whether categorizeInterests() shows a narrow focus or a broad
 * mix, based on the top category's share and how many other categories
 * make up a meaningful (10%+) share of their own. */
export function describeInterestFocus({ ranked, consideredTotal }) {
  if (ranked.length === 0 || consideredTotal === 0) return null
  const topShare = Math.round((ranked[0].count / consideredTotal) * 100)
  const significantCount = ranked.filter((r) => r.count / consideredTotal >= 0.1).length
  if (topShare >= 50) {
    return `This is a narrow focus — ${ranked[0].label} alone is over half of what you watched and searched for, with everything else a distant second.`
  }
  if (significantCount <= 2) {
    return `This is fairly narrow — only ${significantCount === 1 ? 'one category' : 'two categories'} make up a meaningful share, with everything else a small sliver.`
  }
  return `This is a broad mix — ${significantCount} different categories each make up a meaningful share, rather than one or two dominating.`
}

const HOUR_LABELS = [
  '12am', '1am', '2am', '3am', '4am', '5am', '6am', '7am', '8am', '9am', '10am', '11am',
  '12pm', '1pm', '2pm', '3pm', '4pm', '5pm', '6pm', '7pm', '8pm', '9pm', '10pm', '11pm',
]

/** A short "2:30pm" style time label, built from HOUR_LABELS so it
 * matches the hour-of-day styling used everywhere else in this file. */
function formatTimeOfDay(date) {
  const label = HOUR_LABELS[date.getHours()]
  const period = label.slice(-2)
  const hourNum = label.slice(0, -2)
  return `${hourNum}:${String(date.getMinutes()).padStart(2, '0')}${period}`
}

/** A true histogram of activity by hour of day (24 bins), for a more
 * granular companion to activityByTimeOfDay()'s four broad buckets. */
export function hourlyHistogram(events) {
  const counts = new Array(24).fill(0)
  for (const event of events) {
    counts[new Date(event.timestamp).getHours()]++
  }
  return counts.map((count, hour) => ({ hour, label: HOUR_LABELS[hour], count }))
}

const DAY_MS = 24 * 60 * 60 * 1000
const MONTH_ABBR = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]

function dayKey(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function startOfWeek(date) {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  const sinceMonday = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - sinceMonday)
  return d
}

function formatDateLabel(key, unit) {
  const [, m, d] = key.split('-').map(Number)
  const label = `${MONTH_ABBR[m - 1]} ${d}`
  return unit === 'week' ? `Week of ${label}` : label
}

/** Buckets every event into a chronological day-by-day or week-by-week
 * count (picking weeks once the date range is long enough that daily
 * bars would be too thin to read), filling gaps with zero so a line
 * chart doesn't skip over quiet stretches. Returns points in order,
 * plus which single bucket had the most activity. */
export function activityOverTime(events) {
  if (events.length === 0) {
    return { points: [], unit: 'day', busiest: null, rangeDays: 0 }
  }

  const timestamps = events.map((e) => e.timestamp).sort((a, b) => a - b)
  const minDate = new Date(timestamps[0])
  const maxDate = new Date(timestamps[timestamps.length - 1])
  const rangeDays = Math.max(1, Math.round((maxDate - minDate) / DAY_MS))
  const unit = rangeDays <= 90 ? 'day' : 'week'

  const counts = new Map()
  if (unit === 'day') {
    for (let t = new Date(minDate); t <= maxDate; t.setDate(t.getDate() + 1)) {
      counts.set(dayKey(t), 0)
    }
    for (const event of events) {
      const key = dayKey(new Date(event.timestamp))
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
  } else {
    const end = startOfWeek(maxDate)
    // Steps via setDate (local, DST-aware) rather than adding
    // 7 * DAY_MS — raw millisecond arithmetic drifts by an hour across
    // a daylight-saving transition, which shifts the computed calendar
    // day by one and splits a single week into two bogus buckets.
    for (let t = startOfWeek(minDate); t <= end; t.setDate(t.getDate() + 7)) {
      counts.set(dayKey(t), 0)
    }
    for (const event of events) {
      const key = dayKey(startOfWeek(new Date(event.timestamp)))
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
  }

  const points = [...counts.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, count]) => ({ date, label: formatDateLabel(date, unit), count }))

  let busiest = points[0]
  for (const point of points) {
    if (point.count > busiest.count) busiest = point
  }

  return { points, unit, busiest, rangeDays }
}

/** Turns an activityOverTime() result into a plain-English sentence
 * naming the date range and the single busiest bucket, or null if
 * there's nothing to describe yet. */
export function describeActivityOverTime({ points, unit, busiest, rangeDays }) {
  if (points.length === 0 || !busiest) return null
  const span = unit === 'week' ? `${points.length} weeks` : `${rangeDays} days`
  const unitWord = unit === 'week' ? 'week' : 'day'
  return `Your activity spans ${span}, from ${points[0].label} to ${points[points.length - 1].label}. Your busiest ${unitWord} was ${busiest.label}, with ${busiest.count} events.`
}

/** Says whether activityOverTime() looks like a steady routine or a
 * one-off spike, by comparing the busiest bucket to the average —
 * a big outlier usually means a specific event (a binge, a trip), not
 * an everyday pattern. */
export function describeActivityShape({ points, busiest, unit }) {
  if (points.length === 0 || !busiest) return null
  const total = points.reduce((sum, p) => sum + p.count, 0)
  const average = total / points.length
  const ratio = average > 0 ? busiest.count / average : 0
  const unitWord = unit === 'week' ? 'week' : 'day'
  if (ratio >= 3) {
    return `This is bursty, not steady: your busiest ${unitWord} (${busiest.label}, ${busiest.count} events) ran about ${ratio.toFixed(1)}x your typical ${unitWord}. A spike like that usually points to a specific event — a binge, a trip, a busy week — rather than your everyday routine.`
  }
  if (ratio >= 1.5) {
    return `There's a moderate peak: your busiest ${unitWord} (${busiest.label}) ran about ${ratio.toFixed(1)}x your typical pace, but the rest of the year looks fairly steady rather than one huge outlier.`
  }
  return `Your activity is fairly steady across the year — no single ${unitWord} stands far above the rest, which looks more like a consistent routine than occasional binges.`
}

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Buckets events by day of week (Monday-first, matching startOfWeek()
 * above), as a companion to the hour-of-day breakdown — which days are
 * busiest, not just which hours. Always returns all 7 days in order,
 * zero-filled, so a bar chart never skips a day with no activity. */
export function activityByDayOfWeek(events) {
  const counts = WEEKDAY_LABELS.map((label) => ({ label, count: 0 }))
  for (const event of events) {
    const jsDay = new Date(event.timestamp).getDay() // 0 = Sunday, ..., 6 = Saturday
    const mondayFirstIndex = (jsDay + 6) % 7
    counts[mondayFirstIndex].count++
  }
  return counts
}

/** Compares average daily activity on weekdays vs. weekends, normalized
 * by how many of each kind of day actually fall in the event range —
 * raw totals would be misleading on their own, since any stretch of
 * time has more weekdays than weekend days. */
export function weekdayVsWeekendActivity(events) {
  if (events.length === 0) {
    return { weekdayTotal: 0, weekendTotal: 0, weekdayDays: 0, weekendDays: 0, weekdayAvg: 0, weekendAvg: 0 }
  }

  const timestamps = events.map((e) => e.timestamp).sort((a, b) => a - b)
  const minDate = new Date(timestamps[0])
  minDate.setHours(0, 0, 0, 0)
  const maxDate = new Date(timestamps[timestamps.length - 1])
  maxDate.setHours(0, 0, 0, 0)

  let weekdayDays = 0
  let weekendDays = 0
  // setDate (local, DST-aware) rather than raw millisecond stepping —
  // see activityOverTime() above for why that matters.
  for (let t = new Date(minDate); t <= maxDate; t.setDate(t.getDate() + 1)) {
    const jsDay = t.getDay()
    if (jsDay === 0 || jsDay === 6) weekendDays++
    else weekdayDays++
  }

  let weekdayTotal = 0
  let weekendTotal = 0
  for (const event of events) {
    const jsDay = new Date(event.timestamp).getDay()
    if (jsDay === 0 || jsDay === 6) weekendTotal++
    else weekdayTotal++
  }

  return {
    weekdayTotal,
    weekendTotal,
    weekdayDays,
    weekendDays,
    weekdayAvg: weekdayDays > 0 ? weekdayTotal / weekdayDays : 0,
    weekendAvg: weekendDays > 0 ? weekendTotal / weekendDays : 0,
  }
}

/** Turns weekdayVsWeekendActivity() into a sentence, or null if there
 * isn't at least one of each kind of day to compare fairly. */
export function describeWeekdayVsWeekend({ weekdayAvg, weekendAvg, weekdayDays, weekendDays }) {
  if (weekdayDays === 0 || weekendDays === 0) return null
  if (weekdayAvg === 0 && weekendAvg === 0) return null

  const higherIsWeekend = weekendAvg > weekdayAvg
  const higherAvg = higherIsWeekend ? weekendAvg : weekdayAvg
  const lowerAvg = higherIsWeekend ? weekdayAvg : weekendAvg
  const ratio = lowerAvg > 0 ? higherAvg / lowerAvg : null

  if (ratio !== null && ratio < 1.15) {
    return `You're about equally active on weekdays and weekends — ${weekdayAvg.toFixed(1)} events/day on weekdays vs ${weekendAvg.toFixed(1)} on weekends.`
  }
  const higherLabel = higherIsWeekend ? 'weekends' : 'weekdays'
  const lowerLabel = higherIsWeekend ? 'weekdays' : 'weekends'
  return `You're more active on ${higherLabel} — ${higherAvg.toFixed(1)} events/day on average, compared to ${lowerAvg.toFixed(1)} on ${lowerLabel}.`
}

const LATE_NIGHT_START_HOUR = 23 // 11pm
const LATE_NIGHT_END_HOUR = 4 // 4am, exclusive

/** Share of events recorded in a late-night window (11pm-4am by
 * default, wrapping past midnight). This only describes WHEN an event
 * was recorded, never whether the user was asleep or awake — exports
 * don't carry that, so this never claims anything about sleep. */
export function lateNightActivity(
  events,
  { startHour = LATE_NIGHT_START_HOUR, endHour = LATE_NIGHT_END_HOUR } = {},
) {
  if (events.length === 0) return { count: 0, total: 0, percent: 0, startHour, endHour }

  let count = 0
  for (const event of events) {
    const hour = new Date(event.timestamp).getHours()
    const inWindow =
      startHour > endHour ? hour >= startHour || hour < endHour : hour >= startHour && hour < endHour
    if (inWindow) count++
  }

  return { count, total: events.length, percent: Math.round((count / events.length) * 100), startHour, endHour }
}

/** Turns lateNightActivity() into a sentence. Phrased only in terms of
 * when activity was recorded — see lateNightActivity()'s note on why
 * this never describes sleep. */
export function describeLateNightActivity({ total, percent, startHour, endHour }) {
  if (total === 0) return null
  const window = `${HOUR_LABELS[startHour]}-${HOUR_LABELS[endHour]}`
  if (percent < 5) return `Very little of your activity (${percent}%) happens late at night (${window}).`
  if (percent < 15) return `A small share of your activity (${percent}%) happens late at night (${window}).`
  return `A notable share of your activity — ${percent}% — happens late at night (${window}).`
}

/** Buckets events into a 7×24 grid — weekday (Monday-first, matching
 * activityByDayOfWeek) by hour of day (matching hourlyHistogram) — to
 * show the overlap neither single-axis breakdown can reveal on its own:
 * WHEN during the week activity actually clusters, not just which day
 * or which hour independently. Local time throughout, same convention
 * as every other function in this file — never UTC. */
export function weeklyHourlyHeatmap(events) {
  const grid = WEEKDAY_LABELS.map((weekday) => ({
    weekday,
    hours: HOUR_LABELS.map((label, hour) => ({ weekday, hour, label, count: 0 })),
  }))

  for (const event of events) {
    const date = new Date(event.timestamp)
    const mondayFirstIndex = (date.getDay() + 6) % 7
    grid[mondayFirstIndex].hours[date.getHours()].count++
  }

  let maxCount = 0
  for (const row of grid) {
    for (const cell of row.hours) {
      if (cell.count > maxCount) maxCount = cell.count
    }
  }

  return { grid, maxCount }
}

/** Turns weeklyHourlyHeatmap() into a sentence naming the busiest
 * weekday+hour combination — count only, never a duration or
 * behavioral claim the data can't support. Multiple combinations can
 * genuinely tie for busiest, so this says so explicitly instead of
 * arbitrarily picking one and implying it's uniquely the busiest. */
export function describeWeeklyHourlyHeatmap({ grid, maxCount }) {
  if (maxCount === 0) return null

  const busiest = []
  for (const row of grid) {
    for (const cell of row.hours) {
      if (cell.count === maxCount) busiest.push(`${row.weekday} at ${cell.label}`)
    }
  }

  if (busiest.length === 1) {
    return `Your busiest time is ${busiest[0]}, with ${maxCount} events.`
  }
  if (busiest.length <= 4) {
    const last = busiest[busiest.length - 1]
    const rest = busiest.slice(0, -1)
    return `Your busiest times are tied: ${rest.join(', ')} and ${last}, each with ${maxCount} events.`
  }
  return `Your busiest times are tied across ${busiest.length} different weekday-hour combinations, each with ${maxCount} events.`
}

/** Buckets events into one entry per calendar day across the full
 * range of the given events — always daily, unlike activityOverTime()
 * which switches to weekly once the range gets long, because a
 * calendar grid needs every day, not a readable line. Days are grouped
 * into Monday-first weeks with leading/trailing null padding cells so
 * the grid forms complete 7-row columns, GitHub-contribution-graph
 * style. Each real day carries its own events as `members`, so a click
 * can feed straight into CategoryDrilldown unchanged. */
export function activityCalendar(events) {
  if (events.length === 0) return { weeks: [], days: [], maxCount: 0 }

  const timestamps = events.map((e) => e.timestamp).sort((a, b) => a - b)
  const minDate = new Date(timestamps[0])
  minDate.setHours(0, 0, 0, 0)
  const maxDate = new Date(timestamps[timestamps.length - 1])
  maxDate.setHours(0, 0, 0, 0)

  const dayMap = new Map()
  const days = []
  for (let t = new Date(minDate); t <= maxDate; t.setDate(t.getDate() + 1)) {
    const key = dayKey(t)
    const day = {
      date: key,
      label: formatDateLabel(key, 'day'),
      weekday: (t.getDay() + 6) % 7, // Monday-first: 0 = Mon ... 6 = Sun
      month: t.getMonth(),
      count: 0,
      members: [],
    }
    dayMap.set(key, day)
    days.push(day)
  }

  for (const event of events) {
    const eventDate = new Date(event.timestamp)
    const day = dayMap.get(dayKey(eventDate))
    if (!day) continue
    day.count++
    day.members.push({
      title: event.title,
      creator: event.creator,
      platform: event.platform,
      timestamp: event.timestamp,
      // CategoryDrilldown (reused here unchanged) shows this as the
      // member's third meta detail — there's no classification reason
      // for a calendar day, so this is the time of day instead, which
      // is the genuinely useful equivalent in this context.
      reason: formatTimeOfDay(eventDate),
    })
  }

  const maxCount = days.reduce((max, d) => Math.max(max, d.count), 0)

  const leadingPad = days[0].weekday
  const trailingPad = 6 - days[days.length - 1].weekday
  const cells = [
    ...Array.from({ length: leadingPad }, () => null),
    ...days,
    ...Array.from({ length: trailingPad }, () => null),
  ]

  const weeks = []
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7))
  }

  return { weeks, days, maxCount }
}

/** A plain-English summary of an activityCalendar() result: how many
 * days had any recorded activity, and which single day was busiest —
 * the two facts a calendar heatmap is actually showing, spelled out for
 * anyone who'd rather read a sentence than scan a grid. */
export function describeActivityCalendar({ days }) {
  const activeDays = days.filter((d) => d.count > 0)
  if (activeDays.length === 0) return null

  const busiest = activeDays.reduce((max, d) => (d.count > max.count ? d : max), activeDays[0])
  const percent = Math.round((activeDays.length / days.length) * 100)
  return `You were active on ${activeDays.length} of ${days.length} days (${percent}%), with your busiest day on ${busiest.label} at ${busiest.count} event${busiest.count === 1 ? '' : 's'}.`
}

/** One point per event (date × hour of day), for a scatter plot of when
 * activity actually happens across the year. Large datasets are
 * downsampled to maxPoints — evenly across the full chronological
 * range, not just the first N — so the chart stays responsive, with
 * `sampled` reported so the UI can say so. */
export function eventTimeScatter(events, { maxPoints = 1200 } = {}) {
  if (events.length === 0) return { points: [], sampled: false, totalCount: 0 }

  const sorted = [...events].sort((a, b) => a.timestamp - b.timestamp)
  const sampled = sorted.length > maxPoints
  const chosen = sampled
    ? Array.from({ length: maxPoints }, (_, i) => sorted[Math.floor((i * sorted.length) / maxPoints)])
    : sorted

  const points = chosen.map((event) => {
    const date = new Date(event.timestamp)
    return {
      timestamp: event.timestamp,
      hour: date.getHours() + date.getMinutes() / 60,
      dateLabel: formatDateLabel(dayKey(date), 'day'),
    }
  })

  return { points, sampled, totalCount: sorted.length }
}

/** Finds events whose title or creator contains the query (plain,
 * case-insensitive substring match — no operators, no ranking). Unlike
 * every stat above, this deliberately searches the FULL imported
 * history, not mostRecentYear()'s scope: the point of search is finding
 * something specific you remember, which could be from any time, not
 * summarizing a recent routine. Returns raw matching events (not
 * grouped) — grouping repeat views of the same title+creator is
 * CategoryDrilldown's job via groupCategoryMembers(), same as every
 * other caller, so this function only does the one thing specific to
 * search: filtering. An empty (or whitespace-only) query returns no
 * results rather than the entire history. */
export function searchEvents(events, query) {
  const trimmed = query.trim().toLowerCase()
  if (trimmed === '') return []

  return events
    .filter((event) => {
      const title = (event.title ?? '').toLowerCase()
      const creator = (event.creator ?? '').toLowerCase()
      return title.includes(trimmed) || creator.includes(trimmed)
    })
    .map((event) => ({
      title: event.title,
      creator: event.creator,
      platform: event.platform,
      timestamp: event.timestamp,
    }))
}
