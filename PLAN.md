# Project Plan

<!-- Claude keeps this file current; see "Keeping PLAN.md" in CLAUDE.md. -->

## The App

Footprint is a privacy-first web app, for Haoran's own use: it turns data
exports the user requests themselves from platforms like YouTube, Spotify,
Netflix, and Instagram into an animated, story-style "year in review" report.
Everything is parsed and analyzed 100% in the browser — nothing is ever
uploaded — because these platforms don't offer usable APIs for this, and
"your data never leaves your device" is the core premise.

## Done

- 2026-10-15: M4 — YouTube parser, in both formats Google actually
  delivers (`src/parsers/youtubeJson.js` and `youtubeHtml.js`, sharing
  common logic in `youtubeShared.js`). Built and verified against
  Haoran's real downloaded Takeout export, not just invented samples —
  see Problems for what that caught. Both skip ad impressions (entries
  formatted exactly like real watches, flagged only by a hidden
  "From Google Ads" detail — found by inspecting the real file) so they
  don't pollute stats. 15 automated tests; also ran directly against
  Haoran's real `search-history.html` (5517 entries): parsed 5033 events
  (5034 search, 34 watch) and correctly skipped the 484 ad entries, with
  no crash and no console errors. Haoran then confirmed it himself by
  actually dragging the real zip onto the import box (not tap-to-browse) —
  got the same "YouTube: 5033 events (484 skipped)" result, which also
  finally confirms the real drag gesture works (pending since M3).
- 2026-10-20: M4 re-verified against the live production site
  (ablailailai.github.io/footprint, not just local dev) with all 6 real
  Takeout zip parts. Part 1 matched the earlier dev-server result exactly
  (5033 events, 484 skipped); Part 2 — a different real file, never
  tested before — parsed cleanly too (1762 events, 652 skipped); Parts
  3-5 were correctly tagged "Unrecognized file" (they're other YouTube
  data like playlists/library, not watch/search history) instead of
  crashing or mismatching. Good real-world confidence in both the
  parser and the deployed build.
- 2026-10-14: Visual polish pass — the import box and the mock-data tool
  now live in distinct, consistently-styled cards with section headers
  explaining what each is for, instead of being bare, unlabeled blocks.
  No functional changes; checked at both desktop and phone width, and
  Haoran confirmed it looks right.
- 2026-10-14: M3 — drag-and-drop/tap-to-browse import box
  (`src/ImportZone.jsx`) with platform auto-detection by filename/structure
  (`src/detectPlatform.js`, works on standalone files and inside zips via
  JSZip). Covered by 7 automated tests (`npm test`); the click-to-browse
  path was also verified live in the browser. The actual drag-and-drop
  gesture itself is still unverified by Haoran — see Problems.
- 2026-10-13: M1 — Vite + React (JavaScript) project scaffolded, minimal
  Footprint placeholder page, GitHub Actions workflow to build and deploy to
  GitHub Pages on every push to `main`. Verified locally with `npm run dev`.
- 2026-10-13: M2 — unified event format (`src/db.js`), a mock data generator
  (`src/mockEvents.js`) standing in for real parsers, and local storage via
  Dexie/IndexedDB. A "Load mock data" button adds a batch of fake
  YouTube/Spotify/Netflix/Instagram events and shows the total count;
  Haoran confirmed clicking it repeatedly keeps adding to the count, and
  refreshing the page keeps the same number instead of resetting to 0 —
  proving it's reading from IndexedDB, not just React state.
- 2026-10-26: Redesigned app shell (hero section, Import card, mock-data
  section, delete-all-data control) replacing the earlier bare layout.
- 2026-10-27: M7 (stats engine, `src/analysis.js`) and M8 (interactive
  charts, Recharts + `src/charts/`) landed together — a tabbed `Stats.jsx`
  (Activity, Channels, Keywords, Active times, Interests), each chart with
  "ask a question" recommendations. Same day: mock data no longer stacks
  on reload (now tagged and replaced instead of appended), a guard against
  oversized zip imports, a more discoverable/keyboard-accessible tab bar,
  distinctive serif headings, and all stats scoped to the most recent year
  instead of a lifetime average.
- 2026-10-27: Fixed the real bug behind "the reload button doesn't work,"
  reported by Haoran as "it doesnt actually load new dataset if I click
  the button": `Stats`'s refresh signal was the event count, which mock
  data always regenerates to exactly 150 — so React never saw a change
  and skipped re-rendering. Fixed with a dedicated always-incrementing
  counter instead of the count.
- 2026-11-08: Import card rewritten in plain language after a classmate's
  demo showed it read like it needed an API key or a Google login — now
  explains the real Google Takeout steps directly. Native
  `window.confirm()` for "Delete all my data" replaced with a themed,
  testable `ConfirmDialog` (see Decisions), and `@testing-library/react`
  wired up for component tests.
- 2026-11-08: "Your interests" expanded with three features built in
  sequence, sharing one `CategoryDrilldown` component: Category
  Drill-down (clicking a category lists the real titles/creators behind
  it, with the literal, non-invented reason each was classified that
  way); Interest Timeline (month-by-month category breakdown, Count/
  Percent toggle, a disclosed "Limited Data" indicator for low-activity
  months — a product threshold, not a statistical claim); and a
  GitHub-style Activity Calendar heatmap (hand-built — no chart library
  fits a day grid) showing every tracked day, including Instagram
  engagement. Caught and fixed a real Recharts rounding bug along the
  way — see Problems, 2026-11-09.
- 2026-11-10: Added Playwright as a second test layer specifically for
  touch-vs-mouse interaction bugs Vitest's simulated DOM and even a real
  mouse-driven browser can't catch — see Problems, 2026-11-09, for the
  Activity Calendar bug it was built to catch, and the false-positive
  test attempt that happened along the way.
- 2026-12-06: Improvement cycle for the existing "For you" channel
  recommendations feature (My Interests → For you), proposed by Haoran
  as a new "Personalized YouTube Channel Recommendations" idea; Claude's
  repo inspection found most of it already built (`recommendationsFor()`
  in `analysis.js`, shipped since before this entry), so this was scoped
  down to three targeted fixes rather than a new feature, per Haoran's
  explicit approval:
  1. The "already watched" exclusion only ever checked the viewer's top
     10 creators (`topCreators()`'s default limit) — a channel watched
     occasionally but outside the top 10 could still get recommended as
     if new. Fixed with a new `allKnownCreators()` (checks every event
     with a creator, any type, not just "watch", so liking/listening to
     someone also counts as already knowing them) and `recommendationsFor`
     now takes `events` directly instead of a pre-computed `creators`
     object. Independent decision: did not touch the shared
     `topCreators(events)` call or its default limit, since that same
     `creators` value also feeds the Channels tab's own chart — the
     fix is additive and isolated, not a change to what Channels shows.
  2. Each recommended category now shows its real evidence count (e.g.
     "Based on 42 tv & movies-related events in your imported history"),
     reusing `categorizeInterests()`'s existing per-category `count` —
     no new calculation needed, it was already being computed and simply
     wasn't surfaced in this one place.
  3. Split the single "Not enough data yet." empty state into two:
     `recommendationsFor()` now returns `{ groups, reason }` with
     `reason` either `'no-interests'` (nothing classified, or only
     General) or `'all-known'` (had real categories, but every name on
     their lists turned out to already be familiar) — distinct copy in
     the UI for each, instead of one generic message covering both.
  4. Evaluated, per Haoran's explicit ask, whether clickable channel
     links are feasible without inventing URLs: the curated catalog
     (`RECOMMENDATIONS` in `analysis.js`) is 40 plain name strings, no
     channel IDs or handles at all, and names aren't guaranteed unique
     (e.g. generic ones like "ESPN"), so there's nothing reliable to
     link to without manually verifying each entry's real channel ID —
     deliberately not done here, left for a later iteration if wanted.
  6 new unit tests (142 total passing): excluding a channel outside the
  top 10, name normalization (case + whitespace), the evidence count,
  and both empty-state reasons kept distinct from each other and from
  the pre-existing "omits a category once exhausted" / "skips General"
  behavior, which still pass unchanged. Build clean. Checked live in the
  browser at desktop and 375px — evidence lines render correctly, and
  Music correctly dropped from 4 suggestions to 2 once the wider,
  full-history exclusion started catching mock-data artists the old
  top-10-only check had missed. Not yet tried by Haoran himself. No
  backend, API, or paid service introduced, per the explicit constraint;
  the Channels chart, interest categories, and Two-Level Navigation are
  all unchanged.
- 2026-12-06: Made "For you" recommendations clickable, after a dedicated
  research pass verified each of the 40 curated catalog entries
  individually (real web search per channel, cross-referencing Social
  Blade/vidIQ/Wikipedia plus direct page fetches — never a handle
  guessed from a display name). **34 of 40 received a working link**:
  Gaming (all 5), Education & Tutorials (all 5), Technology (all 5),
  Music (all 5), News & Politics (all 5), TV & Movies (4 of 5), Sports
  (3 of 5), Comedy & Entertainment (2 of 5). Each entry in
  `RECOMMENDATIONS` (`analysis.js`) is now `{ name, url }`; a `null` url
  renders as plain, non-clickable text, same as before this change —
  there's no code path that can construct a link that wasn't manually
  verified. Several verified entries carry an inline comment noting a
  real same-name decoy or sub-channel the research ruled out (MKBHD vs.
  a decoy "@mkbhd102", Veritasium vs. its own "2veritasium" BTS channel,
  NPR vs. the separate, larger "NPR Music," ThePrimeagen vs. his own
  "ThePrimeTimeagen," Big Ten Network's sport-specific sub-channels,
  and others), so a future edit doesn't accidentally swap in the wrong
  channel.
  - **6 entries remain unresolved, left as plain text, not guessed:**
    **ESPN** (multiple legitimate ESPN-family channels; unclear which
    was intended), **SEC Network** (no official channel found under
    that name at all — its content appears to live inside ESPN's
    platforms instead), **Key & Peele** (handle consistently reported
    by trackers but not independently page-confirmed — one quick manual
    check away from resolved), **CollegeHumor** (rebranded entirely to
    "Dropout" in Sept. 2023 — no channel operates under this name
    anymore), **Jimmy Fallon** (almost certainly means The Tonight
    Show's channel, not independently confirmed), **Fandango**
    (fragmented YouTube presence; the big trailers channel it used to
    run is now "Rotten Tomatoes Movieclips" after a 2022 rebrand).
    SEC Network and CollegeHumor in particular are more "replace or
    drop" than "just needs a link" — flagged for Haoran's decision, not
    changed without it.
  - UI: a verified suggestion renders as a real `<a>` (not a synthetic
    click handler) with the existing chip's exact visual shape, plus
    accent color, a small "↗" marker, and an underline on hover/focus —
    `target="_blank" rel="noopener noreferrer"` so the opened tab can't
    reach back into Footprint, and an `aria-label` stating it opens in a
    new tab. An unverified suggestion is unchanged from before: a plain
    `<span>`, same as every suggestion was prior to this cycle.
  - Nothing about `recommendationsFor()`'s evidence text, exclusion
    logic, category grouping, or ordering changed — only an optional
    `url` added alongside each already-existing name.
  - 2 new unit tests (144 total passing): a verified entry exposes its
    real URL, and Sports' two unresolved entries (ESPN, SEC Network)
    correctly carry `url: null` while its verified ones don't. 3 new
    Playwright tests (20 total passing): every rendered link has a safe
    `href`/`target`/`rel`/`aria-label` (checked generically, not pinned
    to one specific channel, since mock data's random draw means which
    categories/suggestions appear varies run to run — confirmed stable
    across 5 repeated runs), a link is natively keyboard-focusable as a
    real `<a>` element, and any plain-text chip present stays a `<span>`,
    never a link. Build clean, lint shows only pre-existing warnings
    unrelated to this change. Checked live at desktop and 375px.
  - Not yet tried by Haoran himself. What's worth his own look: whether
    a couple of real links (e.g. A24, PewDiePie) actually land on the
    intended channel on his own machine, since no amount of research
    fully substitutes for a human eyeballing the destination once.
- 2026-12-07: Interest Universe, Phase 1 (bubbles only, no connections —
  Phase 2 needs its own separate approval, see Future roadmap below).
  A new "Universe" option in the existing Interests sub-tab's chart
  toggle (alongside Bar/Pie/Over time) — same data, same drill-down,
  not a new tab. Reuses `categorizeInterests()` and the existing
  `CategoryDrilldown`/`selectedCategory`/`toggleCategory` plumbing
  completely unchanged; the only genuinely new code is the layout
  itself.
  - New pure module `charts/interestUniverseLayout.js`: `scaleRadii()`
    maps counts to bubble radii by √count (not count directly — radius
    scaling linearly with count would make a 4x-count category look
    16x bigger by area, since area grows with the square of radius),
    normalized between a floor (so the smallest category stays legible
    and tappable) and a cap (so one dominant category can't swallow the
    canvas) — handling the single-category and all-equal-counts cases
    explicitly rather than dividing by zero. `packBubbles()` places
    circles via a deterministic expanding-spiral search (largest first,
    anchored at center) — no physics, no randomness, so the same data
    always produces the same arrangement, confirmed directly by a test
    that runs it twice and asserts identical output.
  - Independent decision: no connecting lines between bubbles in this
    phase, per Haoran's explicit Phase 1 scope — bubbles only.
  - Independent decision: desktop-vs-mobile layout is chosen by a plain
    CSS media query (`.universe-packed` vs. `.universe-stacked`), not a
    JS width measurement — this codebase has no existing precedent for
    the latter, and CSS reacts correctly to a resize regardless of when
    it happens relative to the component mounting, which a one-time JS
    check at mount wouldn't. Below 640px, the packed canvas is replaced
    by a vertical list (bubble + full label + count per row) rather
    than shrinking the same layout down — avoids ever cramming a label
    or a touch target below a usable size.
  - Independent decision: bubbles are absolutely-positioned HTML `<div>`
    elements (not SVG), following the same accessible pattern the
    Activity Calendar's day cells already use (`role="button"`,
    `tabIndex`, `onKeyDown` for Enter/Space, `aria-label`) — kept fully
    consistent with how this codebase already makes hand-built charts
    accessible, rather than introducing SVG `<circle>`/`<text>` as a
    second, different technique.
  - Visual design: a faint decorative starfield behind the bubbles
    (`aria-hidden`, several low-opacity radial-gradient dots — pure CSS,
    no new dependency), bubble colors from the existing `CHART_PALETTE`
    (the same colors already used for the Timeline legend, so a
    category's color is visually consistent across views), a subtle
    scale-up + glow on hover/focus (respecting
    `prefers-reduced-motion`), and a persistent ring around whichever
    bubble is currently drilled into.
  - 13 new unit tests for the layout module (157 total passing):
    empty/single/equal-count edge cases, radius always within bounds,
    √-scaling verified directly against the linear-scaling case it's
    meant to avoid, no pairwise overlap across both an uneven
    distribution (one dominant category) and an all-equal one,
    determinism (same input twice → identical output byte-for-byte),
    and every bubble staying within the layout's own reported bounds.
    5 new Playwright tests (25 total passing, stable across 5 repeated
    runs despite mock data's randomness): clicking a bubble opens the
    correct category's drill-down (verified by comparing the bubble's
    own `aria-label` against the drill-down header, not a hardcoded
    name), the same via keyboard Enter after focusing the bubble,
    clicking the same bubble twice closes the drill-down again (same
    toggle behavior Bar/Pie already have), no two bubbles overlap on
    screen (checked against real rendered bounding boxes, not just
    trusting the layout math), and the mobile list still opens the
    correct drill-down. Build clean, lint unchanged. Checked live:
    desktop (8-category mock dataset, one clearly dominant), 375px and
    320px (full list, no truncation), and the true empty-data case
    (whole section hides, same as every other view, no crash).
  - Not yet tried by Haoran himself. What's worth his own look: whether
    the visual feels genuinely "impressive" rather than just a bubble
    chart, since that's a judgment call no amount of testing can make
    for him — and whether a single, very sparse category (verified only
    at the unit-test level, not visually, since mock data didn't
    happen to produce that exact shape) looks reasonable in practice.
- 2026-12-07: Interest Universe visual improvement cycle, after Haoran's
  own design review of Phase 1 found it "functional, but hasn't fully
  achieved the visual identity we wanted" — specifically, that it still
  read as a conventional bubble chart (a faint starfield that turned
  out to be essentially invisible on inspection, flat solid-color
  circles with no sense of depth) and that the mobile layout abandoned
  the "universe" concept entirely (a plain settings-style list). Three
  changes, all visual, with the underlying data/size/position/
  interaction logic from Phase 1 completely untouched:
  1. **Planetary dimensionality**: every bubble/planet gets a shared
     CSS gradient recipe (soft highlight near one edge, a darker shadow
     near the opposite edge) layered over its existing per-category
     flat color via `background-image`, not replacing it — so planets
     now read with real depth instead of flat color. Required switching
     the inline style from the `background` shorthand to
     `backgroundColor` specifically, since the shorthand would have
     silently wiped out the CSS gradient layered on top of it.
  2. **A visible cosmic backdrop**: the old starfield (6 faint, uniform
     dots) is replaced with 10 stars varying in size and opacity, on a
     darker background — confirmed genuinely visible this time by
     zooming into a live screenshot before and after, not just assumed.
     Shared by both layouts, so mobile gets the same atmosphere as
     desktop.
  3. **Mobile redesigned as a grid of planetary cards**, not a list: a
     2-column grid, each card holding its own gradient-shaded planet
     icon above its label and count — same `onClick`/`onKeyDown`/
     `aria-label` wiring as before, just rearranged visually. The whole
     card is the tap target, not just the small icon.
  - **A real bug, found and fixed before calling this done**: the
    mobile grid's columns used a bare `1fr`, whose default minimum size
    is its content's min-content width — this let a large planet's
    column grow past its container instead of shrinking to fit,
    measured directly at 320px as a 9px page-level horizontal overflow
    and a 7px real overlap between two adjacent planets, not just a
    theoretical risk. Fixed with `minmax(0, 1fr)` (lets tracks shrink
    below content size) and, independently, reverted an increased
    mobile planet-size multiplier back to the original, already-correct
    value, plus a hard CSS `max-width`/`max-height` cap on the planet
    icon as a safety net against this class of bug regardless of future
    size-range tuning. Re-verified directly via `getBoundingClientRect`
    pairwise-overlap and `scrollWidth`-vs-`clientWidth` checks at both
    320px and 375px, not just a visual glance, before and after the fix.
  - Independent decisions: used a shared gradient rule for both the
    packed canvas's bubbles and the mobile grid's planet icons (one
    recipe, not two), and kept the planet-size *value* itself completely
    unchanged from Phase 1 (`scaleRadii()` untouched) — only how large
    the mobile version renders that same value was ever in question, and
    that's now back to its original, already-correct scale.
  - Verified: all 157 unit tests and 25/25 Playwright e2e tests still
    pass unchanged (confirming the drill-down, keyboard interaction, and
    Phase 1's own overlap/determinism guarantees are genuinely intact,
    not just visually similar), build clean, lint unchanged. Checked
    live at desktop, 375px, and 320px, including the overlap/overflow
    bug above and its fix specifically.
  - Not yet tried by Haoran himself. What's worth his own look: whether
    the mobile card grid actually delivers on "still feels like an
    exploration of planets" for him specifically, since the Phase 1
    review showed his judgment caught a real gap my own testing had
    missed (the invisible starfield) — the same kind of thing automated
    checks can't substitute for.
- 2026-12-07: One explanatory caption added above Interest Universe
  ("Planet size represents the number of activity events in each
  interest."), same wording on both desktop and mobile, after Haoran
  raised a real ambiguity in review: the mobile grid's uniform card
  size could lead someone to read rank/position as the signal and not
  register that the planet's own size is independently meaningful,
  even though the underlying size math was never actually wrong. No
  change to sizing, layout, gradients, or interactions — text only.
  157 unit tests and 25/25 e2e tests still pass unchanged, build clean.
  Checked live at desktop and 375px; clicking/tapping a planet still
  opens the correct drill-down.

## Next

**Ready to try — built and verified by Claude, not yet confirmed by Haoran:**

- Habit Insights panel (new "Habits" tab, right after Calendar): two
  insight sentences synthesized from data the app already computes — a
  weekday-vs-weekend comparison (normalized by how many of each kind of
  day actually occurred, not raw totals, since any stretch has more
  weekdays than weekend days) and a late-night-activity share (11pm-4am,
  phrased only in terms of when activity was recorded — never about
  sleep, which exports don't show). Combines the "Late-Night Activity"
  and "Weekday vs. Weekend" ideas from the My Habits list into one panel
  rather than two separate tabs, per Haoran's approval 2026-11-11.
  Deliberately left out busiest-day/peak-hour, since those are already
  shown (as charts, without prose) under the existing Activity/Active
  Times tabs. 10 new unit tests (110 total passing), build clean,
  checked live at both desktop and mobile width.

- Weekly & Hourly Heatmap (new "Heatmap" tab, right after Habits): a
  7×24 day-of-week × hour-of-day grid, confirmed against the existing
  code to surface overlap neither single-axis chart can show on its own
  ("By hour" lives under Active Times, "By day of week" lives under
  Timeline — different tabs, so neither alone can say whether a Friday
  peak and an evening peak are the same events). Reuses the Activity
  Calendar's 5-level intensity scale and hand-built-grid approach
  exactly (shared `intensityLevel()` helper extracted to `chartTheme.js`
  so both stay in sync); adds a shared "Less → More" legend component
  (`IntensityLegend`), also backported to the Calendar per Haoran's
  request, with no other change to Calendar's own behavior. Busiest-cell
  summary sentence explicitly names and counts ties rather than picking
  one arbitrarily. 9 new unit tests (119 total passing), a 3-test
  Playwright touch suite, build clean, checked live at desktop and
  mobile width. Not yet tried by Haoran himself. A real touch bug was
  found and fixed building this — see Problems, 2026-11-11.
- Activity Search (new "Search your activity" card, between Import and
  Your Interests — not another analytics tab, since searching spans the
  full history, broader than "Your interests" ever scopes to). Reuses
  `CategoryDrilldown`/`groupCategoryMembers` unchanged in behavior for
  everything except: `CategoryDrilldown` now shows a real match date
  (`toLocaleDateString`) when a member has no `reason`, instead of ever
  disguising a timestamp as a classification reason — the one case this
  applies to is Search, since every other caller (categories, calendar
  days, timeline cells) always supplies a real reason, unchanged. Also
  extracted `CategoryDrilldown` out of `Stats.jsx` into its own file so
  a sibling component could reuse it without importing from `Stats.jsx`
  directly. Deliberately searches the full imported history, not
  `mostRecentYear()`'s scope — a real, flagged deviation from every
  other stat, since finding something you remember could mean any time.
  MVP scope only: free-text title/creator substring match, grouped
  repeats, most-recent-match date, chronological order, clear
  empty-query vs. no-matches states, 200ms debounce. No date-range
  filter, category tags, or extra sort options yet, per Haoran's
  explicit scope call. 11 new unit tests (127 total passing) covering
  title/creator/case-insensitivity/no-match/empty-query/full-history/
  repeat-grouping/accurate-most-recent-timestamp, plus one generous
  (500ms-bounded) test against 20,000 synthetic events as a performance
  regression guard. Performance was measured directly, not assumed:
  `searchEvents()` against synthetic datasets ran in 0.3ms at 1,000
  events, 1.4ms at 10,000, 6.1ms at 50,000, and 15.2ms at 100,000 —
  effectively instant at any realistic (or unrealistic) import size.
  Build clean, checked live at desktop and mobile width, confirmed no
  regression to the Calendar's own drill-down (still shows real
  time-of-day reasons, never a date). Not yet tried by Haoran himself.

- Four small UX fixes from the 2026-11-11 UX audit, all label/copy-only,
  no logic changes:
  1. Renamed the "Timeline" tab to "Daily Pattern" — it showed a
     time-of-day scatter and a day-of-week chart, which had nothing to
     do with the actual Interest Timeline (the "Over time" option
     inside the Interests tab) despite the name collision.
  2. Shortened the search placeholder to "Search your videos…" — the
     old one ("Search by video title or channel…") was clipping on a
     375px-wide screen.
  3. Made Active Times' "Night Owl" window explicit: "You're a Night
     Owl (10pm-5am) — ...". Inspected the real boundaries first rather
     than guessing — Active Times' "Night Owl" bucket is hours
     22-23,0-4 (10pm-5am, 7 hours); Habit Insights' late-night share is
     hours 23,0-3 (11pm-4am, 5 hours) and already stated its own window
     in its sentence. They're genuinely different, deliberately —
     stating each one's own hours plainly (new `describeTimeOfDayWindow()`
     helper) was enough; no cross-reference between tabs needed, and no
     calculation changed.
  4. Renamed the Keywords tab's heading from "Search keyword cloud" to
     "What you searched for" — "search" was doing two unrelated jobs
     on the same page (your past search queries vs. the new Activity
     Search tool).

  3 new unit tests (130 total passing), build and e2e suite still
  clean, checked live at desktop and mobile width. Not yet tried by
  Haoran himself.

- Two-level navigation (the "simplified Option B" from the 2026-11-11
  navigation proposal): a primary row of 3 sections (Overview, My
  Habits, My Interests) above a secondary row scoped to whichever
  section is active, instead of one flat 10-tab bar. Purely a
  navigation-layer change — the `TABS` array, every tab's id, and all
  per-tab state (`chartTypeFor`, `openQuestions`, every selection) are
  completely unchanged; a new `GROUPS` array just maps existing ids
  into 3 sections. Switching sections remembers the last-viewed tab in
  each one (verified: My Habits → Heatmap → My Interests → back to My
  Habits lands back on Heatmap, not reset to Calendar) rather than
  resetting on every switch. Overview (a group of one) skips the
  secondary row entirely and shows Activity directly, per Haoran's
  explicit call not to render a redundant one-item sub-nav.
  Accessibility: kept the existing `tablist`/`tab`/arrow-key pattern
  for the secondary row exactly as it was (just scoped to the active
  group's subset), and deliberately did NOT nest a second `tablist`
  for the primary row — it's a plain button group (same `role="group"`
  pattern `ChartTypeToggle` already used elsewhere in this file), since
  real nested tablists are a known confusing pattern for screen
  readers and the primary row's actual behavior (switch what the
  second row shows) isn't really "selecting a tab" in the first place.
  Caught and fixed one real mobile bug before calling this done: the
  primary row's first version (left-aligned, generous padding) wrapped
  "My Interests" onto its own line at 375px width — fixed with
  equal-width (`flex: 1`) buttons, confirmed by re-checking at mobile
  width afterward rather than assuming the fix worked. Existing e2e
  tests for Calendar and the Heatmap needed a one-line update each
  (click "My Habits" before their tab, since those views aren't
  reachable without it anymore) — not a regression in those features,
  just their test setup catching up to the new navigation path. 3 new
  Playwright tests for the navigation behavior itself (state
  preservation across group switches, Overview's no-secondary-row
  case, all 10 views still reachable). 130 unit tests still passing
  (no new ones needed there — this was a navigation-layer change with
  no new computational logic), 7/7 e2e passing, build clean, checked
  live at desktop and mobile width including keyboard arrow-key
  navigation at both levels. Not yet tried by Haoran himself.

- Digital Wrapped, first (static) version — built during the CS 124
  "Ask What Would Change" lesson, 2026-11-12, as the deliberately
  smallest checkable piece of Haoran's own idea: a "Your year, wrapped"
  card with 3 static story cards (busiest day, top channel, top
  interest) and plain Next/Back buttons. No animation library — Haoran
  explicitly chose this scope specifically to see whether the idea was
  worth animating before installing one. Reuses `activityCalendar`,
  `topCreators`, `categorizeInterests` and the same `mostRecentYear()`
  scope exactly as the Calendar/Channels/Interests tabs already do,
  rather than recomputing anything — this was Haoran's own explicit
  condition, after flagging the risk that a Wrapped card could silently
  show a different number than the matching tab. Verified live, not
  assumed: each card's text was checked character-for-character against
  its tab (Calendar's busiest-day sentence, Channels' top bar, Interests'
  top bar) and matched exactly; checked at mobile width; checked the
  true empty-data case (deleting all data correctly hides the whole
  section, same pattern as Activity Search). Not checked: a genuinely
  sparse-but-nonzero dataset exercising each card's own "not enough
  data" fallback text — that fallback exists and is simple enough to
  trust by reading it, but wasn't exercised live. 130 unit tests
  unaffected (no new pure logic — this only reuses existing functions),
  7/7 e2e still passing, build clean. Remaining, deliberately left for
  after the lesson, per Haoran's own stated plan: having a classmate
  try the static cards before deciding whether animations are worth
  adding at all.

- 2026-11-19: Stability and UX Fixes cycle — a focused pass fixing
  problems found during a product review, not new features. All six
  items Haoran approved:
  1. Fixed a real bug, verified live before fixing it: Wrapped's
     slide-in direction wasn't reset when a new dataset loaded, so the
     first card of a fresh dataset could inherit a stale "enter from
     the left" animation from whatever the user last clicked on the
     previous one. Now resets alongside the index in the same effect.
  2. Fixed navigation at 320px: the primary row's longest label ("My
     Habits") no longer wraps onto two lines while the other two stay
     on one (smaller font/padding at that width, same 3-button layout);
     the secondary row's horizontal-scroll fade is now visibly stronger
     at narrow widths, so a cut-off tab reads as "scroll for more"
     rather than looking broken.
  3. Fixed Wrapped's "X of Y" counter wrapping onto two lines at 320px
     (smaller gap/padding in the same narrow-width breakpoint).
  4. Made Wrapped's progress dots real, keyboard-accessible buttons —
     clicking or tabbing to one jumps straight to that card, with a
     proper `aria-label` and `aria-current`, and the jump's slide
     direction is forward/backward depending on whether the target
     card is later or earlier, consistent with Back/Next.
  5. Added 5 new Playwright tests for Wrapped specifically (it had
     zero before this): Next/Back content preservation, dot
     navigation, keyboard activation, the direction-reset bug as an
     explicit regression test (confirmed it fails without the fix,
     same as every other regression test in this project), and basic
     navigation at 320px.
  6. Extracted `TABS`/`GROUPS`/`groupIdFor`/`tabsForGroup` out of
     `Stats.jsx` into their own `statsConfig.js`, specifically so a new
     `statsConfig.test.js` could assert every `TABS` id appears in
     exactly one `GROUPS` entry — a future tab added to `TABS` and
     forgotten in `GROUPS` now fails a test instead of silently
     becoming unreachable. Confirmed the test actually catches this:
     temporarily removed "heatmap" from its group and watched the test
     fail with a clear message, before restoring it.

  132 unit tests passing (130 + 2 new for the coverage guard), 12/12
  e2e passing (7 existing + 5 new), build clean. Checked live at
  desktop, 375px, and 320px — including dot navigation and the
  direction-reset fix, confirmed via direct DOM inspection, not just
  visually. One screenshot briefly looked like the Wrapped card had
  gone blank after a dot click; re-checking confirmed it was the
  screenshot tool catching a single frame mid-entrance-animation, not
  a real bug — the DOM content and computed styles were correct the
  whole time. Not yet tried by Haoran himself. The animation's actual
  feel is still his to judge, per his own standing note — nothing
  about that changed in this cycle.

- 2026-11-19: Share Wrapped as an Image — a "Download Image" button on
  Digital Wrapped, exporting the currently-selected card as a 1080×1080
  PNG. Deliberately renders from the same card data (`title`/`body`)
  the live UI already uses via native Canvas 2D (new `wrappedImage.js`)
  — never reads from the DOM, never recomputes a statistic, and never
  screenshots the live element, which was a conscious choice over the
  alternative (rasterizing the live DOM via an SVG `foreignObject`):
  that approach is a known source of "tainted canvas" `SecurityError`s
  in Safari specifically with cross-origin web fonts, which is exactly
  our situation (Fraunces/Inter both load from Google Fonts). Redrawing
  from data instead means the CSS entrance animation can never affect
  what gets exported — confirmed directly with a test that downloads
  mid-transition.
  - Fixed 1080×1080 output, not scaled by `devicePixelRatio`, per
    Haoran's explicit call — already a high-resolution bitmap, and the
    output dimensions needed to stay exactly predictable (tested
    directly against the PNG's own IHDR bytes).
  - Waits for web fonts via `document.fonts.ready` before drawing, with
    a 1.5s timeout so a stalled or failed font load can't hang the
    export forever — proceeds with the fallback font rather than
    failing outright, per the explicit requirement.
  - Hand-rolled text wrapping (Canvas has none built in) — the one
    genuinely duplicated piece of rendering logic, called out as a
    durable cost in the technical proposal, not a one-time one: any
    future card with meaningfully different visual complexity would
    need this kept in sync by hand.
  - iOS Safari's exact current `download`-attribute behavior was
    researched rather than assumed, per Haoran's explicit instruction
    not to assert an unverified limitation — found genuine, long-
    documented WebKit inconsistency reports (blob/data-URL downloads
    sometimes opening instead of saving) but no definitive confirmation
    either way for the current browser version, and no way to verify
    further without a real device. Implemented the one standard
    `<a download>` mechanism rather than a separate explicit fallback
    path, since the browser's own degraded behavior (opening the image,
    which can then be saved manually) already serves as the fallback
    Haoran asked for — this is the one specific thing that still needs
    Haoran's own phone to actually confirm.
  - A visible `Generating…` / error state on the button itself, per the
    project's own "visible feedback for every action" rule — not
    explicitly requested, added because a silent multi-step async
    operation (font wait, then draw, then encode) felt like a real gap
    without it.

  4 new unit tests for the pure text-wrapping logic (Canvas itself
  isn't testable in Vitest's happy-dom environment, so this is the one
  piece of wrappedImage.js covered there — the rest is Playwright-only,
  in a real browser). 5 new Playwright tests, reading the downloaded
  PNG's actual bytes (not a decoding library — just the IHDR chunk's
  fixed byte offsets for width/height, and the standard PNG magic-byte
  signature) rather than trusting that a download merely happened:
  valid-PNG-at-exactly-1080×1080, downloading leaves the selected card
  unchanged, two different cards produce byte-different files (not a
  pixel-snapshot — just confirming they're not identical), downloading
  mid-transition still exports the right card, and the button works at
  320px. 136 unit tests total, 17/17 e2e, build clean. Manually
  inspected a generated PNG directly (rendered the real draw function
  in-page and viewed the actual output, not just trusted the tests) —
  confirmed readable title/body contrast, correct 2-line wrapping, and
  a gradient/branding treatment consistent with the live theme. Not yet
  tried by Haoran himself — the one open item is specifically whether
  the download behaves as expected on his own iPhone, since that's the
  one thing this session couldn't verify either way.

**Still awaiting Haoran — discussed 2026-11-10/11, decisions needed:**

- The public deploy (ablailailai.github.io/footprint) is stale — run
  `bash scripts/deploy-public.sh` yourself, or grant Claude a permission
  rule to push to the public repo, so it can redeploy automatically at
  the end of a session (see Problems, 2026-11-11).
- A Validation Plan backlog was discussed at length but **not yet
  written in** above — only the original 5-step ladder and the parser/
  self-grading/privacy notes are actually in the Validation Plan section.
  Proposed additions, awaiting a yes/no/trim (items 7-8 are explicitly
  deferred as of 2026-11-11 — see Decisions — but kept here, not deleted):
  1. Audit network requests during import + stats to directly verify the
     "nothing leaves your device" claim, instead of assuming it because
     no `fetch` call exists.
  2. A keyboard-driven test for `ActivityCalendarStat`'s Enter/Space
     day-activation handler — currently untested, same real-event
     principle as the touch fix.
  3. Check the true empty state in a clean/incognito browser profile —
     IndexedDB persists across reloads, so a dev browser may never
     actually render "no items yet."
  4. Keep Playwright's screenshots/trace output from failed runs instead
     of only what's described in chat.
  5. Run the test suite in CI on every push to `origin`, as a safety net
     independent of whether tests got run locally first.
  6. Name the specific test that guards each Problems entry, so "this
     bug → this test" is traceable.
  7. **Deferred 2026-11-11.** Mutation testing (Stryker) for
     `analysis.js` — MVP functionality takes priority over test
     infrastructure for now.
  8. **Deferred 2026-11-11.** A fresh-context agent browser walkthrough
     before a milestone/demo.

**Deferred 2026-11-11 — multi-platform parsers:**

Haoran chose to focus development exclusively on YouTube + existing
functionality for now. Not dropped, just deprioritized — revisit once
the YouTube-only feature set feels complete:

- M5: Spotify parser (Extended Streaming History JSON) — worth
  requesting the real export now regardless, given how unpredictable
  Google's export timing turned out to be; same lesson likely applies.
- M6: Netflix + Instagram parsers

**Future roadmap — ideas, not yet approved for active development:**

- Data Coverage Indicator (Claude's suggestion, added to the roadmap
  2026-11-11): a lightweight on-dashboard note showing which platforms
  have real data imported vs. not, so a first-time user (or a classmate
  testing it) understands the stats are partial, instead of wondering
  why e.g. Spotify charts are empty.
- M10: Cross-platform insights (digital-day heatmap, taste-over-time,
  etc.) — blocked on M5/M6 landing first for real multi-platform data;
  only exercisable with mock data until then.
- M11: Shareable summary image, guided export instructions page, privacy
  toggles, PWA, polish.
- Interest Universe, Phase 2 — Interest Connections (2026-12-07):
  connecting lines between bubbles, on top of the Phase 1 MVP above.
  Proposed signal: same-day category co-occurrence (how many days had
  activity in both categories — plain counting from existing per-event
  timestamps and classifications, not a new statistical model). Explicitly
  NOT auto-approved alongside Phase 1 — before building it, Haoran wants
  evaluated: whether the available data actually produces meaningful
  connections (vs. too thin/noisy to mean much for most users), what a
  connection line actually represents, whether the visualization could
  imply a relationship stronger than the data supports, how it would be
  explained to a user, and whether it's worth the added complexity over
  the bubbles-only version. Needs its own separate approval.

## Decisions

- 2026-10-13: Building "Footprint" (multi-platform "year in review" app)
  instead of the class-notes organizer discussed earlier this session.
  Haoran came in with a fully-specified brief for this idea and chose to go
  with it.
- 2026-10-13: Platform = web app, following directly from the tech stack
  (Vite + React, static hosting on GitHub Pages) and the no-backend design;
  also the easiest for a classmate to try, since it's just a link.
- 2026-10-13: JavaScript, not TypeScript — Haoran's choice, to keep things
  simpler while learning.
- 2026-10-13: No backend/database server and no paid APIs. All parsing runs
  client-side (a Web Worker handles large files so the UI doesn't freeze),
  and data is stored locally via Dexie (IndexedDB). This is both a $0-budget
  constraint and the app's core privacy premise.
- 2026-10-13: Architecture rule: one parser module per platform
  (`/src/parsers/youtubeJson.js`, `youtubeHtml.js`, `spotify.js`, ...), each
  converting that platform's export into one unified event format
  (`{ id, platform, type, timestamp, title, creator, durationMs, extra }`).
  All stats/charts/cards read only the unified events, never raw platform
  data — so adding a new platform later only requires a new parser file.
- 2026-10-13: Collaboration style = Explained (see CLAUDE.md, Student
  Preferences).
- 2026-10-15: YouTube parser handles both JSON and HTML export formats,
  not just JSON. Discovered Google defaults to HTML (JSON requires an
  explicit "Multiple formats" choice in Takeout most people won't see)
  when Haoran's real export came back as HTML — see Problems. HTML
  parsing uses the browser's real `DOMParser` rather than regex/string
  matching, since the HTML structure is undocumented and reverse
  engineered from the real file.
- 2026-10-19: Deploying from a second, personal repo
  (`github.com/ABLAILAILAI/footprint`) instead of the
  `cs124-illinois-students` org repo. The course instructor (Challen)
  said on Ed he won't enable GitHub Pages on the course org for
  security/policy reasons, but said pushing to a different remote to
  deploy from is fine. The `cs124-illinois-students` repo (`origin`)
  stays the one used for grading/history as always. Changed
  `vite.config.js`'s `base` path from
  `/Project-Fall2026-ABLAILAILAI-104703804/` to `/footprint/` to match
  the new repo's name. Publishing to the public repo is done only via
  `scripts/deploy-public.sh`, never a direct `git push` from this repo
  — see Problems for why.
- 2026-11-08: Native `window.confirm()` replaced with an in-page
  `ConfirmDialog` component for the delete-all-data flow — a native
  confirm dialog is invisible to automated tests and screenshots, which
  stopped working once testing started being taken seriously.
- 2026-11-10: Added Playwright (Chromium only, not the full browser set)
  alongside Vitest, specifically for touch-vs-mouse interaction bugs a
  simulated DOM can't catch. Chromium only, not WebKit, to keep the setup
  lean — the touch-vs-mouse event gap isn't engine-specific, so a real
  Safari engine wasn't needed for this purpose. The iOS Simulator was
  tried first and is blocked on this machine (full Xcode isn't installed,
  only the command-line tools) — worth revisiting if Xcode ever gets
  installed, since it would give real touch-gesture injection instead of
  an emulated touch context.
- 2026-11-11: Adopted "Bounded Autonomy" as the operating model, after
  Haoran pasted an autonomous-development "master prompt" asking Claude
  to execute a full multi-phase roadmap across sessions with minimal
  check-ins. Claude pushed back (it conflicted with the already-chosen
  "Explained" style, with CLAUDE.md's "the student decides what to
  build next," and it told Claude to skip mutation testing/CI — directly
  contradicting an active discussion with Haoran's partner's
  suggestions). Haoran's resolution: CLAUDE.md takes precedence over any
  pasted roadmap; Claude may implement already-approved features and fix
  minor bugs/tests/docs without asking each time, but a major new
  feature or product-direction change needs Haoran's approval first, and
  Claude must not treat its own recommendations as auto-approved.
  `DEVELOPMENT_STATE.md` was explicitly rejected as redundant —
  `PLAN.md` stays the single cross-session handoff document.
- 2026-11-11: Chose two-level navigation (grouped primary sections +
  a secondary row per section) over Claude's own recommendation to
  start with a lighter labeled-single-row grouping. Haoran's reasoning
  in his own words: the single-row version "improves labeling without
  fundamentally solving the crowded horizontal tab bar, particularly on
  mobile," and with 10 analytics views already, "a clearer information
  hierarchy is justified." Claude's suggested grouping (an "Overview"
  group of one, "My Habits," "My Interests") independently matched the
  same 3-way split the UX audit had already converged on, so it was
  kept as given rather than revised.

## Validation Plan

- 2026-11-10: Haoran's partner suggested "vibe coding" — rapid prototyping
  with an AI agent — followed by systematic validation (automated tests,
  manual testing, user feedback). Adopted as how this project already
  works in practice, made explicit:
  - **Vibe-code first.** Haoran describes what "done" looks like (per the
    Standing Correction in CLAUDE.md), Claude builds the feature fast,
    reusing existing shared pieces (the unified event schema; shared
    components like `CategoryDrilldown`; `BarStat`/`LineStat`/`PieStat`)
    rather than inventing new ones — this is what keeps fast prototyping
    from drifting into inconsistent one-off code.
  - **Then validate, scaled to risk, before calling it done:**
    1. Automated unit tests for any new pure logic (`analysis.js` —
       date bucketing, counts, percentages).
    2. Automated e2e tests (Playwright) for anything interaction-specific,
       especially touch — this is the one layer proven to catch what
       nothing else does (see Problems, 2026-11-09).
    3. Claude's own manual check in a real browser (not just tests
       passing) — desktop and mobile width.
    4. Haoran trying the specific feature himself in the running app.
    5. For anything meant to be demoed: a classmate trying it cold, with
       no explanation, ideally on the deployed link, not localhost.
  - **The parsers are the highest-risk area**, not the stats/UI layer:
    they're the only code touching Haoran's real personal data, and every
    real validation gap so far has been there (HTML-vs-JSON Takeout
    format, hidden ad impressions — see Problems, 2026-10-15). New
    parsers should be validated against a real export before being
    considered done, not just invented sample data.
  - **Self-grading risk:** a test Claude writes to check code Claude just
    wrote can share the same blind spot — this already happened
    (Problems, 2026-11-09: a Playwright test passed whether the bug it
    was meant to catch existed or not). Mitigate by deliberately breaking
    the feature to confirm the test actually fails, not just trusting a
    green result, and by treating a human actually using the feature
    (steps 4-5 above) as the one layer immune to this.
  - **Privacy premise still applies to validation itself:** real exported
    data stays local — it gets tested against on Haoran's own machine, not
    uploaded to any third-party tool, review service, or shared sample
    file.

## Problems

- 2026-11-11: Building the Weekly & Hourly Heatmap, a touch tap in the
  Playwright-emulated touch context turned out to *also* synthesize a
  `mouseenter` immediately before its `click` — confirmed by directly
  instrumenting the cell's raw DOM events (`addEventListener` for
  touchstart/mouseenter/click etc.) rather than guessing. The first
  implementation used one click handler for both hover-display and
  tap-to-toggle; a tap's own synthesized hover state made the toggle
  logic think the cell was already selected, so it immediately
  deselected it again — the tooltip never appeared. All 3 new Playwright
  tests failed against this version; confirmed they'd fail by
  deliberately reintroducing the bug after the fix, per the standing
  "require a failing baseline" rule (see Validation Plan). Fixed by
  gating hover and tap as genuinely separate interaction paths via a
  `window.matchMedia('(hover: hover)')` check, confirmed to correctly
  report `false` in the touch-emulated test context, instead of trying
  to untangle the two event streams after the fact.
- 2026-11-11: The public deploy link (ablailailai.github.io/footprint)
  was weeks stale — still showing the pre-rewrite Import card text —
  because every commit since 2026-11-08 was pushed to `origin` (the
  course repo) but never published to the separate public deploy repo,
  which needs `scripts/deploy-public.sh` (a force-push to a non-`origin`
  remote). An `/auto-mode-setup` permission rule added partway through
  the session blocks Claude from running that force-push at all, even
  non-destructively, so publishing now needs Haoran to run the script
  himself, or to grant a permission rule allowing it. Not yet resolved —
  see Next. Caught because Haoran remembered testing a feature that
  wasn't visible on the link Claude had just given him, which traced back
  to this rather than anything actually missing from the app.
- 2026-11-19: Before using `scripts/deploy-public.sh` for the first time
  since it went stale, inspected it properly rather than just trusting
  it still did the right thing. Verified directly, not assumed: the
  public repo's `main` branch currently holds only prior deploy
  snapshots of this exact project (checked via the GitHub API), so
  there's nothing foreign for the script's force-push to overwrite.
  Found one real gap: the rsync exclude list covers `.git`, `.claude`,
  `.claude-sessions`, `.githooks`, `node_modules`, and `dist`, but not
  `test-results/` or `playwright-report/` (both gitignored, Playwright-
  generated) — harmless today since `test-results/` only held a tiny
  45-byte bookkeeping file, but a failed test run leaving real
  screenshots there before a future deploy would have published them
  publicly. Fixed by adding both to the exclude list; verified the fix
  by running just the script's rsync step into a throwaway directory
  (never touching git push) and confirming both directories were
  excluded while every `src/`/`e2e/` file (50 and 5 files respectively)
  still made it through untouched. Separately flagged, not fixed
  without asking: `.github/workflows/deploy.yml` isn't excluded either,
  and since it triggers on push to `main` — exactly what this script
  does to the public repo — copying it there would make GitHub actually
  run that workflow on `ABLAILAILAI/footprint` on every future deploy,
  an unintended automation on a repo meant to be a plain static mirror.
  Awaiting Haoran's call on whether to exclude that too.
- 2026-11-09: Interest Timeline's stacked monthly percentages could sum
  to 101% instead of 100% — each category's percentage was rounded
  independently (`Math.round()`), and independent rounding doesn't
  guarantee the total stays 100. Visible on the chart as the Y-axis
  overshooting past 100%. Fixed with `allocateIntegerPercentages()`, a
  largest-remainder-method helper that allocates the rounding error
  deliberately instead of per-category, verified with both a dedicated
  unit test and a before/after screenshot.
- 2026-11-09: Activity Calendar's hover tooltip stayed stuck on screen
  after tapping a day on a touch device, since a tap doesn't fire
  `mouseleave` the way a mouse click moving away does. Fixed by clearing
  the hover state explicitly inside the day cell's `onClick` handler.
  Added a Playwright e2e test for it — but the first version used
  `.tap()` alone and passed whether the bug was present or not (confirmed
  by deliberately reintroducing the bug and rerunning the test); Chromium's
  touch emulation doesn't synthesize the `mouseover` a real phone's touch-
  compatibility layer does, so nothing was ever hovered in the test to
  begin with. Fixed by forcing the real precondition directly (`.hover()`
  then `.tap()`), then verified both directions: fails with the bug
  reintroduced, passes with the fix restored. Lesson: a regression test
  must be watched to fail once before it's trusted — a test Claude writes
  to check code Claude just wrote can share the same blind spot.
- 2026-10-19: Setting up the public deploy repo, Claude mirror-pushed this
  repo's full git history (`git push pages main`) without realizing that
  also carried `.claude-sessions/` (full session transcripts) and
  `.claude/settings.json` (a personal reporting link) onto a **public**
  repo — this repo is private, so that distinction hadn't mattered until
  the first push to a public one. Caught within the same session by
  checking what actually got pushed. Fixed by replacing that history with
  a clean snapshot built in a separate, throwaway git repo containing
  only the app files (`scripts/deploy-public.sh` now does this
  automatically; README updated to require using it instead of pushing
  directly). Important caveat: force-pushing a replacement history
  doesn't guarantee the originally-pushed data is unrecoverable — GitHub
  doesn't instantly delete old commits, and anything scraping public
  GitHub activity in real time could have already captured it during the
  brief window it was public. Haoran should check with course staff
  whether the reporting link in `.claude/settings.json` can/should be
  rotated as a precaution.
- 2026-10-15: Haoran's real Google Takeout export for YouTube came back
  as HTML (`search-history.html`), not the JSON the parser was first
  built against — Google's default export format is HTML; JSON needs an
  explicit setting change in Takeout most people won't make. Fixed by
  building a second parser (`youtubeHtml.js`) for the real format,
  rather than assuming everyone will pick JSON. Also, inspecting the
  real file revealed ~8.8% of entries (484 of 5517) were ad impressions
  formatted exactly like genuine watches (only distinguishable by a
  hidden "From Google Ads" detail) — the original JSON parser's
  fabricated test data hadn't modeled this, so it was silently missing
  this case too; fixed in both parsers. Lesson: build sample test data
  from real exports whenever possible, not just from documentation.
- 2026-10-13: Couldn't enable GitHub Pages on the `cs124-illinois-students`
  org repo — 404 on `.../settings/pages` for both Haoran and Claude's `gh`
  token (no admin access). Resolved 2026-10-19: this was intentional, not
  a missing permission — the instructor won't allow Pages on the course
  org at all, for security/policy reasons. Deploying from a second
  personal repo instead (see Decisions). The deploy job in this repo's
  own `.github/workflows/deploy.yml` will keep failing here forever —
  that's expected, not a bug to chase.
