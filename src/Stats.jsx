import { useEffect, useRef, useState } from 'react'
import CategoryDrilldown from './CategoryDrilldown'
import { db } from './db'
import {
  activityByDayOfWeek,
  activityByTimeOfDay,
  activityCalendar,
  activityOverTime,
  categorizeInterests,
  describeActivityCalendar,
  describeActivityOverTime,
  describeActivityShape,
  describeChannelConcentration,
  describeInterestFocus,
  describeInterests,
  describeLateNightActivity,
  describeScatterClustering,
  describeSearchFocus,
  describeTimeOfDayMeaning,
  describeTimeOfDayStrength,
  describeTimeOfDayWindow,
  describeTopChannels,
  describeTopKeywords,
  describeWeekdayVsWeekend,
  describeWeeklyHourlyHeatmap,
  eventTimeScatter,
  hourlyHistogram,
  interestsOverTime,
  lateNightActivity,
  mostRecentYear,
  recommendationsFor,
  topCreators,
  topSearchKeywords,
  weekdayVsWeekendActivity,
  weeklyHourlyHeatmap,
} from './analysis'
import ActivityCalendarStat from './charts/ActivityCalendarStat'
import BarStat from './charts/BarStat'
import { CHART_PALETTE } from './charts/chartTheme'
import HistogramStat from './charts/HistogramStat'
import InterestTimelineStat from './charts/InterestTimelineStat'
import InterestUniverseStat from './charts/InterestUniverseStat'
import LineStat from './charts/LineStat'
import PieStat from './charts/PieStat'
import ScatterStat from './charts/ScatterStat'
import WeeklyHeatmapStat from './charts/WeeklyHeatmapStat'
import { GROUPS, groupIdFor, tabsForGroup, TABS } from './statsConfig'
import './Stats.css'

// Preset, tappable questions per tab — not a free-text chat (there's no
// backend or AI here to answer anything typed in), just a few canned
// deeper questions whose answers are computed locally from the same
// stats already on screen.
const QUESTIONS = {
  activity: [{ id: 'shape', question: 'Is this a steady routine or a one-off spike?' }],
  channels: [{ id: 'concentration', question: 'Am I loyal to a few channels, or spread thin?' }],
  keywords: [{ id: 'focus', question: 'Is this a focused interest or broad curiosity?' }],
  'active-times': [
    { id: 'strength', question: 'Is this a strong pattern, or pretty even throughout the day?' },
    { id: 'meaning', question: 'What might this pattern say about my routine?' },
  ],
  timeline: [{ id: 'clustering', question: 'Does my activity cluster, or is it scattered across the day?' }],
  interests: [{ id: 'focus', question: 'Is this a narrow focus or a broad mix?' }],
}

/** Computes the answer for one preset question, from the same stats
 * objects Stats() already has on hand — no raw events touched here. */
function answerQuestion(tabId, questionId, data) {
  switch (`${tabId}:${questionId}`) {
    case 'activity:shape':
      return describeActivityShape(data.overTime)
    case 'channels:concentration':
      return describeChannelConcentration(data.creators)
    case 'keywords:focus':
      return describeSearchFocus(data.keywords)
    case 'active-times:strength':
      return describeTimeOfDayStrength(data.timeOfDay)
    case 'active-times:meaning':
      return describeTimeOfDayMeaning(data.timeOfDay.topLabel)
    case 'timeline:clustering':
      return describeScatterClustering(data.timeOfDay)
    case 'interests:focus':
      return describeInterestFocus(data.interests)
    default:
      return null
  }
}

// Which chart types each tab offers, and in what order (the first is
// the default). Keyword cloud and recommendations have no alternate
// chart, so they're left out — a tab with no entry here gets no toggle.
const CHART_OPTIONS = {
  activity: [
    { id: 'line', label: 'Line' },
    { id: 'bar', label: 'Bar' },
  ],
  channels: [
    { id: 'bar', label: 'Bar' },
    { id: 'pie', label: 'Pie' },
  ],
  'active-times': [
    { id: 'hourly', label: 'By hour' },
    { id: 'buckets', label: 'By time of day' },
  ],
  timeline: [
    { id: 'scatter', label: 'Scatter' },
    { id: 'weekday', label: 'By day of week' },
  ],
  interests: [
    { id: 'bar', label: 'Bar' },
    { id: 'pie', label: 'Pie' },
    { id: 'timeline', label: 'Over time' },
    { id: 'universe', label: 'Universe' },
  ],
}

/** A small segmented control for picking which chart type renders a
 * tab's data. Tabs with no entry in CHART_OPTIONS render nothing. */
function ChartTypeToggle({ tabId, value, onChange }) {
  const options = CHART_OPTIONS[tabId]
  if (!options) return null

  return (
    <div className="chart-type-toggle" role="group" aria-label="Chart type">
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          className={`chart-type-option${value === opt.id ? ' chart-type-option-active' : ''}`}
          aria-pressed={value === opt.id}
          onClick={() => onChange(opt.id)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

/** A row of tappable preset questions for one tab, with the selected
 * one's answer shown below. Tapping the open question again closes it. */
function StatQuestions({ tabId, data, openId, onToggle }) {
  const questions = QUESTIONS[tabId]
  if (!questions) return null

  return (
    <div className="stat-questions">
      <p className="stat-questions-label">Ask about this chart:</p>
      <div className="stat-question-chips">
        {questions.map((q) => (
          <button
            key={q.id}
            type="button"
            className={`stat-question-chip${openId === q.id ? ' stat-question-chip-active' : ''}`}
            aria-pressed={openId === q.id}
            onClick={() => onToggle(q.id)}
          >
            {q.question}
          </button>
        ))}
      </div>
      {questions.map((q) => {
        if (openId !== q.id) return null
        const answer = answerQuestion(tabId, q.id, data)
        return (
          <p className="stat-question-answer" key={q.id}>
            {answer ?? 'Not enough data yet to answer that.'}
          </p>
        )
      })}
    </div>
  )
}

function Stats({ refreshToken }) {
  const [status, setStatus] = useState('loading') // 'loading' | 'empty' | 'ready' | 'error'
  const [error, setError] = useState(null)
  const [data, setData] = useState(null)
  const [activeTab, setActiveTab] = useState(TABS[0].id)
  const [activeGroup, setActiveGroup] = useState(groupIdFor(TABS[0].id))
  // Remembers which view was last open in each group, so switching
  // groups and back restores where the user was — seeded with each
  // group's first tab for a group not yet visited this session.
  const [lastTabForGroup, setLastTabForGroup] = useState(() =>
    Object.fromEntries(GROUPS.map((g) => [g.id, g.tabs[0]])),
  )
  const [scrollState, setScrollState] = useState({ left: false, right: false })
  const [openQuestions, setOpenQuestions] = useState({})
  const [chartType, setChartType] = useState({})
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [timelineMode, setTimelineMode] = useState('count')
  const [highlightedCategory, setHighlightedCategory] = useState(null)
  const [timelineSelection, setTimelineSelection] = useState(null)
  const [calendarSelection, setCalendarSelection] = useState(null)
  const tabRefs = useRef({})
  const tabsScrollRef = useRef(null)

  // A fresh import/reload can change or remove categories entirely —
  // drop any open drill-down rather than risk it silently going stale.
  useEffect(() => {
    setSelectedCategory(null)
    setHighlightedCategory(null)
    setTimelineSelection(null)
    setCalendarSelection(null)
  }, [refreshToken])

  function toggleQuestion(tabId, questionId) {
    setOpenQuestions((prev) => ({
      ...prev,
      [tabId]: prev[tabId] === questionId ? null : questionId,
    }))
  }

  function toggleCategory(label) {
    setSelectedCategory((prev) => (prev === label ? null : label))
  }

  function chartTypeFor(tabId) {
    return chartType[tabId] ?? CHART_OPTIONS[tabId][0].id
  }

  function setChartTypeFor(tabId, id) {
    setChartType((prev) => ({ ...prev, [tabId]: id }))
  }

  function updateScrollState() {
    const el = tabsScrollRef.current
    if (!el) return
    setScrollState({
      left: el.scrollLeft > 4,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    })
  }

  useEffect(() => {
    updateScrollState()
    const el = tabsScrollRef.current
    if (!el) return
    el.addEventListener('scroll', updateScrollState)
    window.addEventListener('resize', updateScrollState)
    return () => {
      el.removeEventListener('scroll', updateScrollState)
      window.removeEventListener('resize', updateScrollState)
    }
    // activeGroup is included because switching groups swaps which
    // tabs are in the scroll container — its scrollWidth changes
    // without a 'scroll' or 'resize' event ever firing, so the
    // left/right fade indicators would otherwise go stale until the
    // user happened to scroll or resize.
  }, [status, activeGroup])

  function selectTab(id) {
    setActiveTab(id)
    const group = groupIdFor(id)
    setActiveGroup(group)
    setLastTabForGroup((prev) => ({ ...prev, [group]: id }))
    tabRefs.current[id]?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' })
  }

  // Switches section without resetting anything about the view the
  // user had open there — restores whichever tab was last active in
  // that group (or its first tab, if never visited this session).
  function selectGroup(groupId) {
    setActiveGroup(groupId)
    setActiveTab(lastTabForGroup[groupId])
  }

  function handleTabKeyDown(event, tabsInGroup, index) {
    let nextIndex = null
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabsInGroup.length
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabsInGroup.length) % tabsInGroup.length
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = tabsInGroup.length - 1

    if (nextIndex !== null) {
      event.preventDefault()
      const nextTab = tabsInGroup[nextIndex]
      selectTab(nextTab.id)
      tabRefs.current[nextTab.id]?.focus()
    }
  }

  useEffect(() => {
    setStatus('loading')
    db.events
      .toArray()
      .then((allEvents) => {
        if (allEvents.length === 0) {
          setStatus('empty')
          return
        }
        // A real export can hold years of history. Stats are scoped to
        // the most recent year so "year in review" reflects an actual
        // recent routine instead of a lifetime average.
        const events = mostRecentYear(allEvents)
        const creators = topCreators(events)
        const interests = categorizeInterests(events)
        setData({
          creators,
          keywords: topSearchKeywords(events),
          timeOfDay: activityByTimeOfDay(events),
          hourly: hourlyHistogram(events),
          weekday: activityByDayOfWeek(events),
          calendar: activityCalendar(events),
          weekdayVsWeekend: weekdayVsWeekendActivity(events),
          lateNight: lateNightActivity(events),
          weeklyHeatmap: weeklyHourlyHeatmap(events),
          interests,
          interestsTimeline: interestsOverTime(events),
          overTime: activityOverTime(events),
          scatter: eventTimeScatter(events),
          recommendations: recommendationsFor({ interests, events }),
          olderEventCount: allEvents.length - events.length,
        })
        setStatus('ready')
      })
      .catch((err) => {
        setError(err.message)
        setStatus('error')
      })
  }, [refreshToken])

  if (status === 'loading') {
    return (
      <section className="card" id="stats">
        <h2>Your interests</h2>
        <p className="status">Loading…</p>
      </section>
    )
  }

  if (status === 'error') {
    return (
      <section className="card" id="stats">
        <h2>Your interests</h2>
        <p className="error">Couldn't compute stats: {error}</p>
      </section>
    )
  }

  if (status === 'empty') {
    return (
      <section className="card" id="stats">
        <h2>Your interests</h2>
        <p className="status">
          Import some data or load mock data above to see your stats here.
        </p>
      </section>
    )
  }

  const {
    creators,
    keywords,
    timeOfDay,
    hourly,
    weekday,
    calendar,
    weekdayVsWeekend,
    lateNight,
    weeklyHeatmap,
    interests,
    interestsTimeline,
    overTime,
    scatter,
    recommendations,
    olderEventCount,
  } = data
  const maxKeywordCount = keywords[0]?.count ?? 1
  const weekdayVsWeekendText = describeWeekdayVsWeekend(weekdayVsWeekend)
  const lateNightText = describeLateNightActivity(lateNight)

  return (
    <section className="card" id="stats">
      <h2>Your interests</h2>
      {olderEventCount > 0 && (
        <p className="card-hint">
          Showing your most recent year of activity ({olderEventCount} older event
          {olderEventCount === 1 ? '' : 's'} from before that aren't included, so this reflects a
          recent routine instead of a lifetime average).
        </p>
      )}

      <div className="nav-groups" role="group" aria-label="Section">
        {GROUPS.map((group) => (
          <button
            key={group.id}
            type="button"
            className={`nav-group${activeGroup === group.id ? ' nav-group-active' : ''}`}
            aria-current={activeGroup === group.id ? 'true' : undefined}
            onClick={() => selectGroup(group.id)}
          >
            {group.label}
          </button>
        ))}
      </div>

      {activeGroup !== 'overview' && (
        <div className="stat-tabs-wrap">
          {scrollState.left && <div className="stat-tabs-fade stat-tabs-fade-left" aria-hidden="true" />}
          <div
            className="stat-tabs"
            role="tablist"
            aria-label={GROUPS.find((g) => g.id === activeGroup).label}
            ref={tabsScrollRef}
          >
            {tabsForGroup(activeGroup).map((tab, index) => (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el
                }}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                tabIndex={activeTab === tab.id ? 0 : -1}
                className={`stat-tab${activeTab === tab.id ? ' stat-tab-active' : ''}`}
                onClick={() => selectTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, tabsForGroup(activeGroup), index)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {scrollState.right && <div className="stat-tabs-fade stat-tabs-fade-right" aria-hidden="true" />}
        </div>
      )}

      {activeTab === 'activity' && (
        <div className="stat-block" role="tabpanel">
          <h3>Activity over the year</h3>
          {overTime.points.length === 0 ? (
            <p className="status">Not enough data yet.</p>
          ) : (
            <>
              <ChartTypeToggle
                tabId="activity"
                value={chartTypeFor('activity')}
                onChange={(id) => setChartTypeFor('activity', id)}
              />
              {chartTypeFor('activity') === 'line' ? (
                <>
                  <LineStat points={overTime.points} />
                  <p className="chart-hint">Drag the handles below the chart to zoom into a date range.</p>
                </>
              ) : (
                <HistogramStat items={overTime.points} />
              )}
              <p className="stat-analysis">{describeActivityOverTime(overTime)}</p>
              <StatQuestions
                tabId="activity"
                data={data}
                openId={openQuestions.activity}
                onToggle={(id) => toggleQuestion('activity', id)}
              />
            </>
          )}
        </div>
      )}

      {activeTab === 'calendar' && (
        <div className="stat-block" role="tabpanel">
          <h3>Activity calendar</h3>
          {calendar.days.length === 0 ? (
            <p className="status">Not enough data yet.</p>
          ) : (
            <>
              <ActivityCalendarStat
                weeks={calendar.weeks}
                maxCount={calendar.maxCount}
                onDayClick={(day) => setCalendarSelection(day)}
              />
              <p className="chart-hint">Click a day to see what's in it.</p>
              <p className="stat-analysis">{describeActivityCalendar(calendar)}</p>
              {calendarSelection && (
                <CategoryDrilldown
                  category={{
                    label: calendarSelection.label,
                    count: calendarSelection.count,
                    members: calendarSelection.members,
                  }}
                  onClose={() => setCalendarSelection(null)}
                />
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'habits' && (
        <div className="stat-block" role="tabpanel">
          <h3>Habit insights</h3>
          {!weekdayVsWeekendText && !lateNightText ? (
            <p className="status">Not enough data yet.</p>
          ) : (
            <ul className="habit-insights-list">
              {weekdayVsWeekendText && <li>{weekdayVsWeekendText}</li>}
              {lateNightText && <li>{lateNightText}</li>}
            </ul>
          )}
        </div>
      )}

      {activeTab === 'heatmap' && (
        <div className="stat-block" role="tabpanel">
          <h3>When you're active, by day and hour</h3>
          {weeklyHeatmap.maxCount === 0 ? (
            <p className="status">Not enough data yet.</p>
          ) : (
            <>
              <WeeklyHeatmapStat grid={weeklyHeatmap.grid} maxCount={weeklyHeatmap.maxCount} />
              <p className="chart-hint">
                Hover a cell (or tap it on a touch screen) to see the exact count.
              </p>
              <p className="stat-analysis">{describeWeeklyHourlyHeatmap(weeklyHeatmap)}</p>
            </>
          )}
        </div>
      )}

      {activeTab === 'channels' && (
        <div className="stat-block" role="tabpanel">
          <h3>Top channels</h3>
          {creators.ranked.length === 0 ? (
            <p className="status">
              {creators.missingCreator > 0
                ? "This export format doesn't include channel names, so this can't be shown."
                : 'No watch events yet.'}
            </p>
          ) : (
            <>
              <ChartTypeToggle
                tabId="channels"
                value={chartTypeFor('channels')}
                onChange={(id) => setChartTypeFor('channels', id)}
              />
              {chartTypeFor('channels') === 'bar' ? (
                <BarStat items={creators.ranked.map((c) => ({ label: c.creator, count: c.count }))} />
              ) : (
                <PieStat items={creators.ranked.map((c) => ({ label: c.creator, count: c.count }))} />
              )}
              <p className="stat-analysis">{describeTopChannels(creators)}</p>
              <StatQuestions
                tabId="channels"
                data={data}
                openId={openQuestions.channels}
                onToggle={(id) => toggleQuestion('channels', id)}
              />
            </>
          )}
        </div>
      )}

      {activeTab === 'keywords' && (
        <div className="stat-block" role="tabpanel">
          <h3>What you searched for</h3>
          {keywords.length === 0 ? (
            <p className="status">No search events yet.</p>
          ) : (
            <>
              <div className="word-cloud">
                {keywords.map(({ word, count }) => (
                  <span
                    key={word}
                    className="word-cloud-word"
                    style={{ fontSize: `${0.8 + (count / maxKeywordCount) * 1.4}rem` }}
                  >
                    {word}
                  </span>
                ))}
              </div>
              <p className="stat-analysis">{describeTopKeywords(keywords)}</p>
              <StatQuestions
                tabId="keywords"
                data={data}
                openId={openQuestions.keywords}
                onToggle={(id) => toggleQuestion('keywords', id)}
              />
            </>
          )}
        </div>
      )}

      {activeTab === 'active-times' && (
        <div className="stat-block" role="tabpanel">
          <h3>When you're most active</h3>
          {timeOfDay.topLabel === null ? (
            <p className="status">Not enough data yet.</p>
          ) : (
            <>
              <ChartTypeToggle
                tabId="active-times"
                value={chartTypeFor('active-times')}
                onChange={(id) => setChartTypeFor('active-times', id)}
              />
              {chartTypeFor('active-times') === 'hourly' ? (
                <HistogramStat items={hourly} />
              ) : (
                <HistogramStat
                  items={Object.entries(timeOfDay.counts).map(([label, count]) => ({ label, count }))}
                />
              )}
              <p className="stat-analysis">
                You're a <strong>{timeOfDay.topLabel}</strong> ({describeTimeOfDayWindow(timeOfDay.topLabel)})
                — {timeOfDay.topPercent}% of your activity falls in that window.
              </p>
              <StatQuestions
                tabId="active-times"
                data={data}
                openId={openQuestions['active-times']}
                onToggle={(id) => toggleQuestion('active-times', id)}
              />
            </>
          )}
        </div>
      )}

      {activeTab === 'timeline' && (
        <div className="stat-block" role="tabpanel">
          <h3>When during the day, across the year</h3>
          {scatter.points.length === 0 ? (
            <p className="status">Not enough data yet.</p>
          ) : (
            <>
              <ChartTypeToggle
                tabId="timeline"
                value={chartTypeFor('timeline')}
                onChange={(id) => setChartTypeFor('timeline', id)}
              />
              {chartTypeFor('timeline') === 'scatter' ? (
                <ScatterStat points={scatter.points} />
              ) : (
                <HistogramStat items={weekday} />
              )}
              <p className="stat-analysis">
                {chartTypeFor('timeline') === 'scatter' ? (
                  <>
                    Each dot is one event, plotted by date and time of day
                    {scatter.sampled && ` (a sample of ${scatter.points.length} out of ${scatter.totalCount}, so the chart stays fast)`}
                    . Look for clusters — they show your real habits better than any single number.
                  </>
                ) : (
                  'The same events, grouped by day of the week instead of time of day — good for spotting weekday-vs-weekend habits.'
                )}
              </p>
              <StatQuestions
                tabId="timeline"
                data={data}
                openId={openQuestions.timeline}
                onToggle={(id) => toggleQuestion('timeline', id)}
              />
            </>
          )}
        </div>
      )}

      {activeTab === 'interests' && (
        <div className="stat-block" role="tabpanel">
          <h3>Rough interest categories</h3>
          <p className="card-hint">
            A simple keyword heuristic Claude wrote — not backed by any research, just
            pattern-matching on titles. Take it as a rough guess, not a real analysis. Click a
            bar or slice to see what's actually in it.
          </p>
          {interests.ranked.length === 0 ? (
            <p className="status">Not enough data yet.</p>
          ) : (
            <>
              <ChartTypeToggle
                tabId="interests"
                value={chartTypeFor('interests')}
                onChange={(id) => setChartTypeFor('interests', id)}
              />
              {chartTypeFor('interests') === 'bar' && (
                <BarStat
                  items={interests.ranked.map((c) => ({ label: c.label, count: c.count }))}
                  onItemClick={toggleCategory}
                />
              )}
              {chartTypeFor('interests') === 'pie' && (
                <PieStat
                  items={interests.ranked.map((c) => ({ label: c.label, count: c.count }))}
                  onItemClick={toggleCategory}
                />
              )}
              {chartTypeFor('interests') === 'universe' && (
                <>
                  <p className="chart-hint">
                    Planet size represents the number of activity events in each interest.
                  </p>
                  <InterestUniverseStat
                    categories={interests.ranked.map((c) => ({ label: c.label, count: c.count }))}
                    onItemClick={toggleCategory}
                    selectedCategory={selectedCategory}
                  />
                </>
              )}
              {chartTypeFor('interests') === 'timeline' &&
                (interestsTimeline.months.length === 0 ? (
                  <p className="status">Not enough data yet.</p>
                ) : (
                  <>
                    <div className="timeline-controls">
                      <div className="chart-type-toggle" role="group" aria-label="Count or percent">
                        {['count', 'percent'].map((m) => (
                          <button
                            key={m}
                            type="button"
                            className={`chart-type-option${timelineMode === m ? ' chart-type-option-active' : ''}`}
                            aria-pressed={timelineMode === m}
                            onClick={() => setTimelineMode(m)}
                          >
                            {m === 'count' ? 'Count' : 'Percent'}
                          </button>
                        ))}
                      </div>
                      <div className="timeline-legend">
                        {interestsTimeline.categoryLabels.map((label, index) => (
                          <button
                            key={label}
                            type="button"
                            className={`timeline-legend-chip${highlightedCategory === label ? ' timeline-legend-chip-active' : ''}`}
                            aria-pressed={highlightedCategory === label}
                            onClick={() => setHighlightedCategory((prev) => (prev === label ? null : label))}
                          >
                            <span
                              className="timeline-legend-dot"
                              style={{ background: CHART_PALETTE[index % CHART_PALETTE.length] }}
                            />
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <InterestTimelineStat
                      months={interestsTimeline.months}
                      categoryLabels={interestsTimeline.categoryLabels}
                      mode={timelineMode}
                      highlightedCategory={highlightedCategory}
                      onSegmentClick={setTimelineSelection}
                    />
                    <p className="chart-hint">
                      Click a bar segment to see what's in it. Click a legend name to highlight its
                      trend.
                      {interestsTimeline.months.some((m) => m.lowData) &&
                        ' Lighter bars are months with fewer than 5 events — a readability cutoff, not a test of significance.'}
                    </p>
                    {timelineSelection && (
                      <CategoryDrilldown
                        category={{
                          label: `${timelineSelection.category} — ${timelineSelection.monthLabel}`,
                          count: timelineSelection.count,
                          members: timelineSelection.members,
                        }}
                        onClose={() => setTimelineSelection(null)}
                      />
                    )}
                  </>
                ))}
              <p className="stat-analysis">{describeInterests(interests)}</p>
              {chartTypeFor('interests') !== 'timeline' && (
                <CategoryDrilldown
                  category={interests.ranked.find((c) => c.label === selectedCategory)}
                  onClose={() => setSelectedCategory(null)}
                />
              )}
              <StatQuestions
                tabId="interests"
                data={data}
                openId={openQuestions.interests}
                onToggle={(id) => toggleQuestion('interests', id)}
              />
            </>
          )}
        </div>
      )}

      {activeTab === 'recommended' && (
        <div className="stat-block" role="tabpanel">
          <h3>Recommended for you</h3>
          <p className="card-hint">
            A short, hand-picked list for your top categories — not a real recommendation
            algorithm (there's no backend to power one without sending your data somewhere),
            just names people into that category commonly enjoy.
          </p>
          {recommendations.groups.length === 0 ? (
            <p className="status">
              {recommendations.reason === 'all-known'
                ? "You already know every channel on our list for your top categories — nothing new to suggest yet."
                : 'Not enough classified activity yet to tell what you\'re into.'}
            </p>
          ) : (
            recommendations.groups.map(({ category, suggestions, evidenceCount }) => (
              <div className="recommend-group" key={category}>
                <p className="recommend-category">
                  Because you're into <strong>{category}</strong>
                </p>
                <p className="recommend-evidence">
                  Based on {evidenceCount} {category.toLowerCase()}-related event
                  {evidenceCount === 1 ? '' : 's'} in your imported history.
                </p>
                <div className="recommend-chips">
                  {suggestions.map(({ name, url }) =>
                    url ? (
                      <a
                        className="recommend-chip recommend-chip-link"
                        key={name}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${name}'s YouTube channel (opens in a new tab)`}
                      >
                        {name}
                      </a>
                    ) : (
                      <span className="recommend-chip" key={name}>
                        {name}
                      </span>
                    ),
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  )
}

export default Stats
