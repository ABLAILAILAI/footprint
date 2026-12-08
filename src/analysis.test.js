import { describe, expect, it } from 'vitest'
import {
  activityByDayOfWeek,
  activityByTimeOfDay,
  activityCalendar,
  activityOverTime,
  allKnownCreators,
  categorizeInterests,
  describeActivityCalendar,
  describeActivityOverTime,
  describeActivityShape,
  describeChannelConcentration,
  describeInterestFocus,
  describeInterests,
  describeLateNightActivity,
  describeWeeklyHourlyHeatmap,
  describeScatterClustering,
  describeSearchFocus,
  describeTimeOfDayMeaning,
  describeTimeOfDayStrength,
  describeTimeOfDayWindow,
  describeTopChannels,
  describeTopKeywords,
  describeWeekdayVsWeekend,
  eventTimeScatter,
  groupCategoryMembers,
  hourlyHistogram,
  interestsOverTime,
  lateNightActivity,
  mostRecentYear,
  recommendationsFor,
  searchEvents,
  topCreators,
  topSearchKeywords,
  weekdayVsWeekendActivity,
  weeklyHourlyHeatmap,
} from './analysis'

function event(overrides) {
  return {
    id: crypto.randomUUID(),
    platform: 'youtube',
    type: 'watch',
    timestamp: Date.now(),
    title: 'Untitled',
    creator: null,
    durationMs: null,
    extra: {},
    ...overrides,
  }
}

function onDate(y, m, d, hour = 12) {
  return event({ timestamp: new Date(y, m, d, hour, 0, 0).getTime() })
}

describe('mostRecentYear', () => {
  it('keeps only events within a year of the newest one, not of "now"', () => {
    const newest = new Date(2026, 0, 1).getTime()
    const events = [
      event({ timestamp: newest }),
      event({ timestamp: newest - 100 * 24 * 60 * 60 * 1000 }), // 100 days earlier — kept
      event({ timestamp: newest - 400 * 24 * 60 * 60 * 1000 }), // 400 days earlier — dropped
    ]
    const result = mostRecentYear(events)
    expect(result).toHaveLength(2)
    expect(result.every((e) => e.timestamp >= newest - 365 * 24 * 60 * 60 * 1000)).toBe(true)
  })

  it('returns an empty array unchanged instead of crashing', () => {
    expect(mostRecentYear([])).toEqual([])
  })
})

describe('topCreators', () => {
  it('ranks creators by watch count and ignores non-watch events', () => {
    const events = [
      event({ creator: 'Alice', type: 'watch' }),
      event({ creator: 'Alice', type: 'watch' }),
      event({ creator: 'Bob', type: 'watch' }),
      event({ creator: 'Alice', type: 'search' }), // not a watch, shouldn't count
    ]
    const { ranked, missingCreator } = topCreators(events)
    expect(ranked).toEqual([
      { creator: 'Alice', count: 2 },
      { creator: 'Bob', count: 1 },
    ])
    expect(missingCreator).toBe(0)
  })

  it('counts watch events with no creator separately instead of ignoring them', () => {
    const events = [event({ creator: null, type: 'watch' }), event({ creator: null, type: 'watch' })]
    const { ranked, missingCreator } = topCreators(events)
    expect(ranked).toEqual([])
    expect(missingCreator).toBe(2)
  })

  it('reports the full distinct-channel count and total even when the list is truncated', () => {
    const events = [
      event({ creator: 'Alice', type: 'watch' }),
      event({ creator: 'Alice', type: 'watch' }),
      event({ creator: 'Bob', type: 'watch' }),
      event({ creator: 'Carol', type: 'watch' }),
    ]
    const { ranked, totalWithCreator, distinctCount } = topCreators(events, { limit: 2 })
    expect(ranked).toHaveLength(2) // truncated to the limit
    expect(distinctCount).toBe(3) // but the real count of channels isn't lost
    expect(totalWithCreator).toBe(4) // nor is the real total watch count
  })
})

describe('topSearchKeywords', () => {
  it('counts meaningful words and filters stopwords/short words', () => {
    const events = [
      event({ type: 'search', title: 'how to build a cpu' }),
      event({ type: 'search', title: 'how to build a computer' }),
      event({ type: 'watch', title: 'build a cpu video' }), // not a search, excluded
    ]
    const result = topSearchKeywords(events)
    const words = result.map((r) => r.word)
    expect(words).toContain('build')
    expect(words).toContain('cpu')
    expect(words).not.toContain('how') // stopword
    expect(words).not.toContain('to') // stopword
    expect(words).not.toContain('a') // too short

    const build = result.find((r) => r.word === 'build')
    expect(build.count).toBe(2)
  })
})

describe('describeTopKeywords', () => {
  it('names the top search term and mentions the runner-up', () => {
    const sentence = describeTopKeywords([
      { word: 'tarkov', count: 5 },
      { word: 'csgo', count: 2 },
    ])
    expect(sentence).toBe(
      '"tarkov" is your most common search term, appearing 5 times, ahead of "csgo" in second place.',
    )
  })

  it('uses singular "time" for a count of exactly one', () => {
    const sentence = describeTopKeywords([{ word: 'solo', count: 1 }])
    expect(sentence).toBe('"solo" is your most common search term, appearing 1 time.')
  })

  it('returns null when there is nothing to describe', () => {
    expect(describeTopKeywords([])).toBeNull()
  })
})

describe('describeSearchFocus', () => {
  it('calls out a dominant term as a specific interest', () => {
    const sentence = describeSearchFocus([
      { word: 'tarkov', count: 8 },
      { word: 'csgo', count: 2 },
    ])
    expect(sentence).toContain('"tarkov"')
    expect(sentence).toContain('recurring, specific interest')
  })

  it('calls spread-out searches broad curiosity instead', () => {
    const sentence = describeSearchFocus([
      { word: 'tarkov', count: 1 },
      { word: 'csgo', count: 1 },
      { word: 'minecraft', count: 1 },
      { word: 'valorant', count: 1 },
      { word: 'apex', count: 1 },
    ])
    expect(sentence).toContain('broad')
  })

  it('returns null when there is nothing to describe', () => {
    expect(describeSearchFocus([])).toBeNull()
  })
})

describe('activityByTimeOfDay', () => {
  it('buckets events by hour and finds the dominant time of day', () => {
    function atHour(hour) {
      const d = new Date(2026, 0, 1, hour, 0, 0)
      return event({ timestamp: d.getTime() })
    }
    const events = [atHour(23), atHour(1), atHour(2), atHour(14)] // 3 night, 1 afternoon
    const result = activityByTimeOfDay(events)
    expect(result.topLabel).toBe('Night Owl')
    expect(result.topPercent).toBe(75)
  })

  it('returns null topLabel for no events instead of a misleading default', () => {
    expect(activityByTimeOfDay([]).topLabel).toBeNull()
  })
})

describe('describeTimeOfDayStrength', () => {
  it('calls a dominant window a strong pattern', () => {
    expect(describeTimeOfDayStrength({ topLabel: 'Night Owl', topPercent: 75 })).toContain('strong pattern')
  })

  it('calls a near-even split a fairly even spread', () => {
    expect(describeTimeOfDayStrength({ topLabel: 'Morning Person', topPercent: 27 })).toContain('even spread')
  })

  it('returns null when there is nothing to describe', () => {
    expect(describeTimeOfDayStrength({ topLabel: null, topPercent: 0 })).toBeNull()
  })
})

describe('describeTimeOfDayMeaning', () => {
  it('gives a hedged guess for a known bucket label', () => {
    expect(describeTimeOfDayMeaning('Night Owl')).toContain('schoolwork')
  })

  it('returns null for an unrecognized label instead of guessing', () => {
    expect(describeTimeOfDayMeaning('Not A Real Bucket')).toBeNull()
  })

  it('returns null when there is no top label yet', () => {
    expect(describeTimeOfDayMeaning(null)).toBeNull()
  })
})

describe('describeTimeOfDayWindow', () => {
  it('formats a wrapping window (Night Owl: 10pm-5am)', () => {
    expect(describeTimeOfDayWindow('Night Owl')).toBe('10pm-5am')
  })

  it('formats a same-day window (Afternoon: 12pm-5pm)', () => {
    expect(describeTimeOfDayWindow('Afternoon')).toBe('12pm-5pm')
  })

  it('returns null for an unrecognized label', () => {
    expect(describeTimeOfDayWindow('Not A Real Bucket')).toBeNull()
  })
})

describe('describeScatterClustering', () => {
  it('calls a dominant window clustered', () => {
    expect(describeScatterClustering({ topLabel: 'Evening', topPercent: 60 })).toContain('Clustered')
  })

  it('calls a near-even split scattered', () => {
    expect(describeScatterClustering({ topLabel: 'Afternoon', topPercent: 27 })).toContain('scattered')
  })

  it('returns null when there is nothing to describe', () => {
    expect(describeScatterClustering({ topLabel: null, topPercent: 0 })).toBeNull()
  })
})

describe('describeTopChannels', () => {
  it('names the top channel and its share, and mentions second place', () => {
    const sentence = describeTopChannels({
      ranked: [
        { creator: 'Alice', count: 3 },
        { creator: 'Bob', count: 1 },
      ],
      totalWithCreator: 4,
      distinctCount: 2,
    })
    expect(sentence).toBe(
      'You watched content from 2 different channels. Alice leads with 75% of your watch history, ahead of Bob in second place.',
    )
  })

  it('returns null when there is nothing to describe', () => {
    expect(describeTopChannels({ ranked: [], totalWithCreator: 0, distinctCount: 0 })).toBeNull()
  })
})

describe('describeChannelConcentration', () => {
  it('calls a dominant top 3 concentrated', () => {
    const sentence = describeChannelConcentration({
      ranked: [{ creator: 'A', count: 7 }, { creator: 'B', count: 1 }, { creator: 'C', count: 1 }],
      totalWithCreator: 10,
    })
    expect(sentence).toContain('concentrated')
  })

  it('calls a thin top 3 spread broadly', () => {
    const sentence = describeChannelConcentration({
      ranked: [{ creator: 'A', count: 2 }, { creator: 'B', count: 1 }, { creator: 'C', count: 1 }],
      totalWithCreator: 20,
    })
    expect(sentence).toContain('broadly')
  })

  it('returns null when there is nothing to describe', () => {
    expect(describeChannelConcentration({ ranked: [], totalWithCreator: 0 })).toBeNull()
  })
})

describe('describeInterests', () => {
  it('names the top category and its share, and mentions the runner-up', () => {
    const sentence = describeInterests({
      ranked: [
        { label: 'Gaming', count: 3 },
        { label: 'Music', count: 1 },
      ],
      consideredTotal: 4,
    })
    expect(sentence).toBe('Gaming makes up 75% of what you watched and searched for, with Music next at 25%.')
  })

  it('returns null when there is nothing to describe', () => {
    expect(describeInterests({ ranked: [], consideredTotal: 0 })).toBeNull()
  })
})

describe('describeInterestFocus', () => {
  it('calls a majority category a narrow focus', () => {
    const sentence = describeInterestFocus({
      ranked: [{ label: 'Gaming', count: 8 }, { label: 'Music', count: 2 }],
      consideredTotal: 10,
    })
    expect(sentence).toContain('narrow focus')
  })

  it('calls several meaningful categories a broad mix', () => {
    const sentence = describeInterestFocus({
      ranked: [
        { label: 'Gaming', count: 4 },
        { label: 'Music', count: 3 },
        { label: 'Sports', count: 3 },
      ],
      consideredTotal: 10,
    })
    expect(sentence).toContain('broad mix')
  })

  it('returns null when there is nothing to describe', () => {
    expect(describeInterestFocus({ ranked: [], consideredTotal: 0 })).toBeNull()
  })
})

describe('activityByDayOfWeek', () => {
  it('buckets events into all 7 weekdays, Monday-first, zero-filled', () => {
    function onDate(y, m, d) {
      return event({ timestamp: new Date(y, m, d, 12, 0, 0).getTime() })
    }
    // Jan 5, 2026 is a Monday; Jan 10 is a Saturday.
    const events = [onDate(2026, 0, 5), onDate(2026, 0, 5), onDate(2026, 0, 10)]
    const result = activityByDayOfWeek(events)
    expect(result).toHaveLength(7)
    expect(result[0]).toEqual({ label: 'Mon', count: 2 })
    expect(result[5]).toEqual({ label: 'Sat', count: 1 })
    expect(result[6]).toEqual({ label: 'Sun', count: 0 })
  })

  it('returns all-zero buckets instead of crashing for no events', () => {
    const result = activityByDayOfWeek([])
    expect(result.every((b) => b.count === 0)).toBe(true)
  })
})

describe('weekdayVsWeekendActivity', () => {
  it('normalizes by the number of each kind of day, not raw totals', () => {
    // Jan 5-11, 2026: Mon-Fri (5 weekdays) + Sat-Sun (2 weekend days).
    // 5 weekday events (1/day) vs 4 weekend events (2/day) — raw totals
    // would wrongly call weekdays busier; per-day averages should not.
    const events = [
      onDate(2026, 0, 5),
      onDate(2026, 0, 6),
      onDate(2026, 0, 7),
      onDate(2026, 0, 8),
      onDate(2026, 0, 9),
      onDate(2026, 0, 10),
      onDate(2026, 0, 10),
      onDate(2026, 0, 11),
      onDate(2026, 0, 11),
    ]
    const result = weekdayVsWeekendActivity(events)
    expect(result.weekdayDays).toBe(5)
    expect(result.weekendDays).toBe(2)
    expect(result.weekdayAvg).toBeCloseTo(1)
    expect(result.weekendAvg).toBeCloseTo(2)
  })

  it('returns all zeros instead of crashing for no events', () => {
    const result = weekdayVsWeekendActivity([])
    expect(result).toEqual({
      weekdayTotal: 0,
      weekendTotal: 0,
      weekdayDays: 0,
      weekendDays: 0,
      weekdayAvg: 0,
      weekendAvg: 0,
    })
  })
})

describe('describeWeekdayVsWeekend', () => {
  it('names weekends when the weekend average is clearly higher', () => {
    const text = describeWeekdayVsWeekend({
      weekdayAvg: 1,
      weekendAvg: 2,
      weekdayDays: 5,
      weekendDays: 2,
    })
    expect(text).toMatch(/weekends/)
    expect(text).toMatch(/2\.0/)
  })

  it('calls it about equal when the averages are close', () => {
    const text = describeWeekdayVsWeekend({
      weekdayAvg: 2,
      weekendAvg: 2.1,
      weekdayDays: 5,
      weekendDays: 2,
    })
    expect(text).toMatch(/about equally/)
  })

  it('returns null when one kind of day never occurred, instead of a misleading comparison', () => {
    expect(
      describeWeekdayVsWeekend({ weekdayAvg: 3, weekendAvg: 0, weekdayDays: 5, weekendDays: 0 }),
    ).toBeNull()
  })
})

describe('lateNightActivity', () => {
  it('counts only events in the 11pm-4am window, wrapping past midnight', () => {
    const events = [
      onDate(2026, 0, 5, 23), // 11pm — in window
      onDate(2026, 0, 6, 2), // 2am — in window
      onDate(2026, 0, 6, 4), // 4am — end hour is exclusive, not in window
      onDate(2026, 0, 6, 14), // 2pm — not in window
    ]
    const result = lateNightActivity(events)
    expect(result.count).toBe(2)
    expect(result.total).toBe(4)
    expect(result.percent).toBe(50)
  })

  it('returns zero instead of crashing for no events', () => {
    expect(lateNightActivity([])).toEqual({ count: 0, total: 0, percent: 0, startHour: 23, endHour: 4 })
  })
})

describe('describeLateNightActivity', () => {
  it('describes a high share as notable', () => {
    const text = describeLateNightActivity({ total: 10, percent: 40, startHour: 23, endHour: 4 })
    expect(text).toMatch(/notable/)
    expect(text).toMatch(/11pm-4am/)
  })

  it('describes a near-zero share as very little, not silence', () => {
    const text = describeLateNightActivity({ total: 10, percent: 2, startHour: 23, endHour: 4 })
    expect(text).toMatch(/Very little/)
  })

  it('returns null for no events', () => {
    expect(describeLateNightActivity({ total: 0, percent: 0, startHour: 23, endHour: 4 })).toBeNull()
  })
})

describe('weeklyHourlyHeatmap', () => {
  it('buckets an event into the correct weekday row and hour column', () => {
    // Jan 5, 2026 is a Monday.
    const { grid } = weeklyHourlyHeatmap([onDate(2026, 0, 5, 14)])
    expect(grid[0].weekday).toBe('Mon')
    expect(grid[0].hours[14].count).toBe(1)
    // Every other cell stays zero-filled, not skipped.
    expect(grid[0].hours[13].count).toBe(0)
    expect(grid[1].hours[14].count).toBe(0)
  })

  it('handles the weekday boundary: Sunday is the last row, not the first', () => {
    // Jan 11, 2026 is a Sunday.
    const { grid } = weeklyHourlyHeatmap([onDate(2026, 0, 11, 9)])
    expect(grid[6].weekday).toBe('Sun')
    expect(grid[6].hours[9].count).toBe(1)
  })

  it('handles the hour boundary: hour 0 and hour 23 land in separate columns', () => {
    const { grid } = weeklyHourlyHeatmap([onDate(2026, 0, 5, 0), onDate(2026, 0, 5, 23)])
    expect(grid[0].hours[0].count).toBe(1)
    expect(grid[0].hours[23].count).toBe(1)
    expect(grid[0].hours[1].count).toBe(0)
  })

  it('returns a full 7×24 zero-filled grid instead of crashing for no events', () => {
    const { grid, maxCount } = weeklyHourlyHeatmap([])
    expect(grid).toHaveLength(7)
    expect(grid.every((row) => row.hours.length === 24)).toBe(true)
    expect(grid.every((row) => row.hours.every((cell) => cell.count === 0))).toBe(true)
    expect(maxCount).toBe(0)
  })

  it('reports the correct maxCount for sparse data (a single event)', () => {
    const { maxCount } = weeklyHourlyHeatmap([onDate(2026, 0, 5, 14)])
    expect(maxCount).toBe(1)
  })
})

describe('describeWeeklyHourlyHeatmap', () => {
  it('names the single busiest weekday+hour combination', () => {
    const { grid, maxCount } = weeklyHourlyHeatmap([
      onDate(2026, 0, 5, 20),
      onDate(2026, 0, 5, 20),
      onDate(2026, 0, 6, 9),
    ])
    const text = describeWeeklyHourlyHeatmap({ grid, maxCount })
    expect(text).toMatch(/Mon at 8pm/)
    expect(text).toMatch(/2 events/)
  })

  it('names a small number of tied combinations explicitly, instead of picking one arbitrarily', () => {
    const { grid, maxCount } = weeklyHourlyHeatmap([
      onDate(2026, 0, 5, 20),
      onDate(2026, 0, 6, 9),
    ])
    const text = describeWeeklyHourlyHeatmap({ grid, maxCount })
    expect(text).toMatch(/tied/)
    expect(text).toMatch(/Mon at 8pm/)
    expect(text).toMatch(/Tue at 9am/)
  })

  it('summarizes by count when more than a handful of combinations tie', () => {
    const events = []
    for (let day = 5; day <= 9; day++) events.push(onDate(2026, 0, day, 10))
    const { grid, maxCount } = weeklyHourlyHeatmap(events)
    const text = describeWeeklyHourlyHeatmap({ grid, maxCount })
    expect(text).toMatch(/tied across 5/)
  })

  it('returns null for no events', () => {
    const { grid, maxCount } = weeklyHourlyHeatmap([])
    expect(describeWeeklyHourlyHeatmap({ grid, maxCount })).toBeNull()
  })
})

describe('activityCalendar', () => {
  it('returns an empty, non-crashing result for no events', () => {
    expect(activityCalendar([])).toEqual({ weeks: [], days: [], maxCount: 0 })
  })

  it('includes a gap day with zero count and no members, instead of skipping it', () => {
    // Jan 5, 2026 (Monday) and Jan 7, 2026 (Wednesday) — Jan 6 is a gap.
    const events = [onDate(2026, 0, 5), onDate(2026, 0, 7)]
    const { days } = activityCalendar(events)
    expect(days).toHaveLength(3)
    const gap = days.find((d) => d.date === '2026-01-06')
    expect(gap.count).toBe(0)
    expect(gap.members).toEqual([])
  })

  it('assigns the correct Monday-first weekday to each day', () => {
    const events = [onDate(2026, 0, 5), onDate(2026, 0, 11)] // Monday, Sunday
    const { days } = activityCalendar(events)
    expect(days[0].weekday).toBe(0) // Monday
    expect(days[days.length - 1].weekday).toBe(6) // Sunday
  })

  it('pads leading and trailing cells so every week has exactly 7 slots', () => {
    // Jan 7, 2026 is a Wednesday (weekday index 2) — the first week
    // should have 2 leading nulls before it.
    const events = [onDate(2026, 0, 7)]
    const { weeks } = activityCalendar(events)
    expect(weeks.every((w) => w.length === 7)).toBe(true)
    expect(weeks[0][0]).toBeNull()
    expect(weeks[0][1]).toBeNull()
    expect(weeks[0][2]?.date).toBe('2026-01-07')
  })

  it('reports the real busiest day as maxCount, and every day sums to events.length', () => {
    const events = [onDate(2026, 0, 5), onDate(2026, 0, 5), onDate(2026, 0, 5), onDate(2026, 0, 6)]
    const { days, maxCount } = activityCalendar(events)
    expect(maxCount).toBe(3)
    expect(days.reduce((sum, d) => sum + d.count, 0)).toBe(events.length)
  })

  it('keeps a separate member entry per genuine repeat event on the same day', () => {
    const events = [onDate(2026, 0, 5, 9), onDate(2026, 0, 5, 20)]
    const { days } = activityCalendar(events)
    const day = days.find((d) => d.date === '2026-01-05')
    expect(day.members).toHaveLength(2)
  })

  it("gives each member a real time-of-day reason, for CategoryDrilldown's meta line", () => {
    const events = [event({ timestamp: new Date(2026, 0, 5, 14, 30).getTime() })]
    const { days } = activityCalendar(events)
    const day = days.find((d) => d.date === '2026-01-05')
    expect(day.members[0].reason).toBe('2:30pm')
  })
})

describe('describeActivityCalendar', () => {
  it('reports active-day count, percent, and the real busiest day', () => {
    const events = [onDate(2026, 0, 5), onDate(2026, 0, 5), onDate(2026, 0, 6)]
    const { days } = activityCalendar(events)
    expect(describeActivityCalendar({ days })).toBe(
      'You were active on 2 of 2 days (100%), with your busiest day on Jan 5 at 2 events.',
    )
  })

  it('returns null instead of a misleading sentence when nothing is active', () => {
    const { days } = activityCalendar([])
    expect(describeActivityCalendar({ days })).toBeNull()
  })
})

describe('hourlyHistogram', () => {
  it('bins events into 24 hourly buckets', () => {
    function atHour(hour) {
      return event({ timestamp: new Date(2026, 0, 1, hour, 0, 0).getTime() })
    }
    const result = hourlyHistogram([atHour(9), atHour(9), atHour(21)])
    expect(result).toHaveLength(24)
    expect(result[9]).toEqual({ hour: 9, label: '9am', count: 2 })
    expect(result[21]).toEqual({ hour: 21, label: '9pm', count: 1 })
    expect(result[0]).toEqual({ hour: 0, label: '12am', count: 0 })
  })
})

describe('activityOverTime', () => {
  function onDay(day) {
    return event({ timestamp: new Date(2026, 0, day, 12, 0, 0).getTime() })
  }

  it('buckets by day and fills gaps with zero when the range is short', () => {
    const events = [onDay(1), onDay(1), onDay(3)] // day 2 is a gap
    const { points, unit, busiest, rangeDays } = activityOverTime(events)
    expect(unit).toBe('day')
    expect(rangeDays).toBe(2)
    expect(points.map((p) => p.count)).toEqual([2, 0, 1])
    expect(busiest.count).toBe(2)
  })

  it('returns an empty, non-crashing result for no events', () => {
    expect(activityOverTime([])).toEqual({ points: [], unit: 'day', busiest: null, rangeDays: 0 })
  })

  it('switches to weekly buckets once the range is long', () => {
    const events = [
      event({ timestamp: new Date(2026, 0, 1).getTime() }),
      event({ timestamp: new Date(2026, 5, 1).getTime() }), // ~5 months later
    ]
    expect(activityOverTime(events).unit).toBe('week')
  })

  it('keeps weekly buckets exactly 7 days apart across a DST transition', () => {
    // US clocks "fall back" on the first Sunday of November. Stepping
    // the weekly loop by raw milliseconds instead of calendar days used
    // to drift an hour across this boundary, which shifted a bucket's
    // computed calendar day by one and split a single week into two —
    // this is a regression test for that bug.
    const events = [
      event({ timestamp: new Date(2025, 9, 1, 12).getTime() }), // Oct 1, 2025
      event({ timestamp: new Date(2025, 9, 1, 12).getTime() + 1 }),
      event({ timestamp: new Date(2026, 1, 1, 12).getTime() }), // Feb 1, 2026 — long enough
    ]                                                           // range to force weekly buckets,
                                                                  // and still crosses DST ending
    const { points, unit } = activityOverTime(events)
    expect(unit).toBe('week')

    for (let i = 1; i < points.length; i++) {
      const prev = new Date(points[i - 1].date)
      const curr = new Date(points[i].date)
      const diffDays = Math.round((curr - prev) / (24 * 60 * 60 * 1000))
      expect(diffDays).toBe(7) // every bucket should be exactly one week after the last
    }
  })
})

describe('describeActivityOverTime', () => {
  it('describes the date range and busiest bucket', () => {
    const result = activityOverTime([
      event({ timestamp: new Date(2026, 0, 1, 12).getTime() }),
      event({ timestamp: new Date(2026, 0, 1, 13).getTime() }),
      event({ timestamp: new Date(2026, 0, 2, 12).getTime() }),
    ])
    expect(describeActivityOverTime(result)).toBe(
      'Your activity spans 1 days, from Jan 1 to Jan 2. Your busiest day was Jan 1, with 2 events.',
    )
  })

  it('returns null when there is nothing to describe', () => {
    expect(describeActivityOverTime({ points: [], unit: 'day', busiest: null, rangeDays: 0 })).toBeNull()
  })
})

describe('describeActivityShape', () => {
  it('calls a big outlier bursty, not steady', () => {
    const result = activityOverTime([
      event({ timestamp: new Date(2026, 0, 1, 10).getTime() }),
      event({ timestamp: new Date(2026, 0, 1, 11).getTime() }),
      event({ timestamp: new Date(2026, 0, 1, 12).getTime() }),
      event({ timestamp: new Date(2026, 0, 1, 13).getTime() }),
      event({ timestamp: new Date(2026, 0, 1, 14).getTime() }),
      event({ timestamp: new Date(2026, 0, 1, 15).getTime() }), // 6 events day 1
      event({ timestamp: new Date(2026, 0, 2, 12).getTime() }), // 1 event/day for 5 quiet days
      event({ timestamp: new Date(2026, 0, 3, 12).getTime() }),
      event({ timestamp: new Date(2026, 0, 4, 12).getTime() }),
      event({ timestamp: new Date(2026, 0, 5, 12).getTime() }),
      event({ timestamp: new Date(2026, 0, 6, 12).getTime() }),
    ])
    expect(describeActivityShape(result)).toContain('bursty')
  })

  it('calls an even spread fairly steady', () => {
    const result = activityOverTime([
      event({ timestamp: new Date(2026, 0, 1, 12).getTime() }),
      event({ timestamp: new Date(2026, 0, 2, 12).getTime() }),
      event({ timestamp: new Date(2026, 0, 3, 12).getTime() }),
    ])
    expect(describeActivityShape(result)).toContain('steady')
  })

  it('returns null when there is nothing to describe', () => {
    expect(describeActivityShape({ points: [], unit: 'day', busiest: null })).toBeNull()
  })
})

describe('eventTimeScatter', () => {
  it('returns one point per event with hour and date label when under the cap', () => {
    const events = [event({ timestamp: new Date(2026, 0, 1, 14, 30).getTime() })]
    const { points, sampled, totalCount } = eventTimeScatter(events)
    expect(sampled).toBe(false)
    expect(totalCount).toBe(1)
    expect(points).toHaveLength(1)
    expect(points[0].hour).toBe(14.5)
    expect(points[0].dateLabel).toBe('Jan 1')
  })

  it('downsamples to maxPoints instead of returning everything', () => {
    const events = Array.from({ length: 500 }, (_, i) =>
      event({ timestamp: new Date(2026, 0, 1).getTime() + i * 60000 }),
    )
    const { points, sampled, totalCount } = eventTimeScatter(events, { maxPoints: 100 })
    expect(sampled).toBe(true)
    expect(totalCount).toBe(500)
    expect(points).toHaveLength(100)
  })
})

describe('groupCategoryMembers', () => {
  it('groups repeat views of the same video into one row with a count', () => {
    const members = [
      { title: 'A Video', creator: 'Some Channel', platform: 'youtube', reason: 'x', timestamp: 100 },
      { title: 'A Video', creator: 'Some Channel', platform: 'youtube', reason: 'x', timestamp: 300 },
      { title: 'Another Video', creator: 'Some Channel', platform: 'youtube', reason: 'x', timestamp: 200 },
    ]
    const grouped = groupCategoryMembers(members)
    expect(grouped).toHaveLength(2)
    const aVideo = grouped.find((g) => g.title === 'A Video')
    expect(aVideo.count).toBe(2)
    // group counts always sum back to the original member count
    expect(grouped.reduce((sum, g) => sum + g.count, 0)).toBe(members.length)
  })

  it('treats the same title from different creators as separate rows', () => {
    const members = [
      { title: 'Same Name', creator: 'Channel A', platform: 'youtube', reason: 'x', timestamp: 100 },
      { title: 'Same Name', creator: 'Channel B', platform: 'youtube', reason: 'x', timestamp: 200 },
    ]
    expect(groupCategoryMembers(members)).toHaveLength(2)
  })

  it('sorts by most recent occurrence first', () => {
    const members = [
      { title: 'Old', creator: null, platform: 'youtube', reason: 'x', timestamp: 100 },
      { title: 'New', creator: null, platform: 'youtube', reason: 'x', timestamp: 500 },
    ]
    expect(groupCategoryMembers(members).map((g) => g.title)).toEqual(['New', 'Old'])
  })
})

describe('categorizeInterests', () => {
  it('matches titles to categories by keyword and buckets the rest as General', () => {
    const events = [
      event({ type: 'watch', title: 'Speedrun World Record Reaction' }),
      event({ type: 'watch', title: 'React useEffect Tutorial' }),
      event({ type: 'watch', title: 'Just a regular vacation photo slideshow' }),
    ]
    const { ranked, consideredTotal } = categorizeInterests(events)
    expect(consideredTotal).toBe(3)
    expect(ranked.find((r) => r.label === 'Gaming').count).toBe(1)
    expect(ranked.find((r) => r.label === 'Education & Tutorials').count).toBe(1)
    expect(ranked.find((r) => r.label === 'General').count).toBe(1)
  })

  it('falls back to the platform for titles with no useful keywords, instead of General', () => {
    const events = [
      event({ platform: 'spotify', type: 'listen', title: 'Blinding Lights' }),
      event({ platform: 'netflix', type: 'watch', title: 'Stranger Things' }),
    ]
    const { ranked } = categorizeInterests(events)
    expect(ranked.find((r) => r.label === 'Music').count).toBe(1)
    expect(ranked.find((r) => r.label === 'TV & Movies').count).toBe(1)
    expect(ranked.find((r) => r.label === 'General')).toBeUndefined()
  })

  it('excludes Instagram-style interactions (like/comment/follow) rather than guessing an interest', () => {
    const events = [
      event({ platform: 'instagram', type: 'like', title: 'Liked a post from a friend' }),
      event({ platform: 'instagram', type: 'comment', title: 'Commented "congrats!!"' }),
      event({ platform: 'instagram', type: 'follow', title: 'Started following a new account' }),
    ]
    const { ranked, consideredTotal } = categorizeInterests(events)
    expect(consideredTotal).toBe(0)
    expect(ranked).toEqual([])
  })

  it('still prefers a keyword match over the platform fallback', () => {
    // A YouTube video that happens to be about music should be tagged
    // Music by its title, not fall through to a platform default
    // (YouTube has no platform fallback at all, but this also guards
    // against the match-order flipping for a platform that did).
    const events = [event({ platform: 'youtube', type: 'watch', title: 'Official Music Video' })]
    const { ranked } = categorizeInterests(events)
    expect(ranked.find((r) => r.label === 'Music').count).toBe(1)
  })

  it('lists the real keyword that matched as the reason, for a keyword-based category', () => {
    const events = [event({ type: 'watch', title: 'Speedrun World Record Reaction' })]
    const { ranked } = categorizeInterests(events)
    const gaming = ranked.find((r) => r.label === 'Gaming')
    expect(gaming.members).toHaveLength(1)
    expect(gaming.members[0].reason).toBe('Title matched "speedrun"')
  })

  it('gives a platform-fallback reason, not an invented one, for a platform-classified category', () => {
    const events = [event({ platform: 'spotify', type: 'listen', title: 'Blinding Lights', creator: 'The Weeknd' })]
    const { ranked } = categorizeInterests(events)
    const music = ranked.find((r) => r.label === 'Music')
    expect(music.members[0].reason).toBe('Classified by platform (spotify)')
    expect(music.members[0].creator).toBe('The Weeknd')
  })

  it('gives an honest reason for General, instead of inventing one', () => {
    const events = [event({ type: 'watch', title: 'Just a regular vacation photo slideshow' })]
    const { ranked } = categorizeInterests(events)
    const general = ranked.find((r) => r.label === 'General')
    expect(general.members[0].reason).toBe('No matching keyword found')
  })

  it('keeps a separate member entry per genuine repeat view, matching the category count', () => {
    const events = [
      event({ type: 'watch', title: 'Speedrun World Record Reaction', timestamp: 1000 }),
      event({ type: 'watch', title: 'Speedrun World Record Reaction', timestamp: 2000 }),
    ]
    const { ranked } = categorizeInterests(events)
    const gaming = ranked.find((r) => r.label === 'Gaming')
    expect(gaming.count).toBe(2)
    expect(gaming.members).toHaveLength(2)
    expect(gaming.members.map((m) => m.timestamp).sort()).toEqual([1000, 2000])
  })
})

describe('interestsOverTime', () => {
  it('includes a month with zero events, with no percent and no members, instead of skipping it', () => {
    const events = [
      event({ type: 'watch', title: 'Speedrun World Record Reaction', timestamp: new Date(2026, 0, 15).getTime() }),
      // February: nothing
      event({ type: 'watch', title: 'Speedrun World Record Reaction', timestamp: new Date(2026, 2, 15).getTime() }),
    ]
    const { months } = interestsOverTime(events)
    expect(months.map((m) => m.month)).toEqual(['2026-01', '2026-02', '2026-03'])

    const feb = months.find((m) => m.month === '2026-02')
    expect(feb.total).toBe(0)
    expect(feb.lowData).toBe(false) // zero is its own state, not "low data"
    for (const category of feb.categories) {
      expect(category.count).toBe(0)
      expect(category.percent).toBeNull()
      expect(category.members).toEqual([])
    }
  })

  it("calculates each month's percent against that month's own total, not a shared one", () => {
    const events = [
      // January: 1 Gaming event out of 1 total -> 100%
      event({ type: 'watch', title: 'Speedrun World Record Reaction', timestamp: new Date(2026, 0, 1).getTime() }),
      // February: 1 Gaming out of 4 total -> 25%
      event({ type: 'watch', title: 'Speedrun World Record Reaction', timestamp: new Date(2026, 1, 1).getTime() }),
      event({ type: 'watch', title: 'Just a regular vacation slideshow', timestamp: new Date(2026, 1, 2).getTime() }),
      event({ type: 'watch', title: 'Just a regular vacation slideshow 2', timestamp: new Date(2026, 1, 3).getTime() }),
      event({ type: 'watch', title: 'Just a regular vacation slideshow 3', timestamp: new Date(2026, 1, 4).getTime() }),
    ]
    const { months } = interestsOverTime(events)
    const jan = months.find((m) => m.month === '2026-01')
    const feb = months.find((m) => m.month === '2026-02')
    expect(jan.categories.find((c) => c.label === 'Gaming').percent).toBe(100)
    expect(feb.categories.find((c) => c.label === 'Gaming').percent).toBe(25)
  })

  it('flags 1-4 event months as low-data, but not 0 or 5+', () => {
    const events = [
      // March: 3 events -> low-data
      ...[1, 2, 3].map((d) => event({ type: 'watch', title: `Video ${d}`, timestamp: new Date(2026, 2, d).getTime() })),
      // April: 5 events -> not low-data
      ...[1, 2, 3, 4, 5].map((d) => event({ type: 'watch', title: `Video ${d}`, timestamp: new Date(2026, 3, d).getTime() })),
    ]
    const { months } = interestsOverTime(events)
    expect(months.find((m) => m.month === '2026-03').lowData).toBe(true)
    expect(months.find((m) => m.month === '2026-04').lowData).toBe(false)
  })

  it("sums every month's category counts back to that month's own total", () => {
    const events = [
      event({ type: 'watch', title: 'Speedrun World Record Reaction', timestamp: new Date(2026, 0, 1).getTime() }),
      event({ type: 'search', title: 'cs 124 project ideas', timestamp: new Date(2026, 0, 2).getTime() }),
      event({ platform: 'spotify', type: 'listen', title: 'Blinding Lights', timestamp: new Date(2026, 0, 3).getTime() }),
    ]
    const { months } = interestsOverTime(events)
    const jan = months.find((m) => m.month === '2026-01')
    const summed = jan.categories.reduce((sum, c) => sum + c.count, 0)
    expect(summed).toBe(jan.total)
    expect(jan.total).toBe(3)
  })

  it('orders categories by overall total across all months, most prominent first', () => {
    const events = [
      ...[1, 2, 3].map((d) =>
        event({ type: 'watch', title: 'Speedrun World Record Reaction', timestamp: new Date(2026, 0, d).getTime() }),
      ),
      event({ type: 'search', title: 'cs 124 project ideas', timestamp: new Date(2026, 0, 10).getTime() }),
    ]
    const { categoryLabels } = interestsOverTime(events)
    expect(categoryLabels[0]).toBe('Gaming')
  })

  it('returns an empty, non-crashing result for no events', () => {
    expect(interestsOverTime([])).toEqual({ months: [], categoryLabels: [] })
  })

  it("always sums a month's percentages to exactly 100, even when the split doesn't divide evenly", () => {
    // 1 event each across 3 categories: naive independent rounding of
    // 33.33% gives 33+33+33 = 99, not 100 — this is a regression test
    // for exactly that bug.
    const events = [
      event({ type: 'watch', title: 'Speedrun World Record Reaction', timestamp: new Date(2026, 0, 1).getTime() }),
      event({ type: 'search', title: 'cs 124 project ideas', timestamp: new Date(2026, 0, 2).getTime() }),
      event({ platform: 'spotify', type: 'listen', title: 'Blinding Lights', timestamp: new Date(2026, 0, 3).getTime() }),
    ]
    const { months } = interestsOverTime(events)
    const jan = months.find((m) => m.month === '2026-01')
    const percentSum = jan.categories.reduce((sum, c) => sum + (c.percent ?? 0), 0)
    expect(percentSum).toBe(100)
  })

  it('gives every category a null percent, not a NaN or a fabricated number, in a zero-event month', () => {
    const events = [
      event({ type: 'watch', title: 'Speedrun World Record Reaction', timestamp: new Date(2026, 0, 1).getTime() }),
      event({ type: 'watch', title: 'Speedrun World Record Reaction', timestamp: new Date(2026, 2, 1).getTime() }),
    ]
    const { months } = interestsOverTime(events)
    const feb = months.find((m) => m.month === '2026-02')
    expect(feb.categories.every((c) => c.percent === null)).toBe(true)
  })
})

describe('allKnownCreators', () => {
  it('collects every distinct creator regardless of event type', () => {
    const events = [
      event({ type: 'watch', creator: 'MKBHD' }),
      event({ type: 'listen', creator: 'Dua Lipa' }),
      event({ type: 'like', creator: 'MKBHD' }),
    ]
    const known = allKnownCreators(events)
    expect(known.has('mkbhd')).toBe(true)
    expect(known.has('dua lipa')).toBe(true)
    expect(known.size).toBe(2)
  })

  it('ignores events with no creator', () => {
    expect(allKnownCreators([event({ creator: null })]).size).toBe(0)
  })
})

function suggestionNames(suggestions) {
  return suggestions.map((s) => s.name)
}

describe('recommendationsFor', () => {
  it('suggests names for the top categories, skipping General', () => {
    const interests = {
      ranked: [
        { label: 'Gaming', count: 10 },
        { label: 'General', count: 8 },
        { label: 'Music', count: 5 },
      ],
      consideredTotal: 23,
    }
    const result = recommendationsFor({ interests, events: [] })
    expect(result.groups.map((r) => r.category)).toEqual(['Gaming', 'Music']) // top 2, General skipped
    expect(result.groups[0].suggestions.length).toBeGreaterThan(0)
    expect(result.reason).toBeNull()
  })

  it('does not suggest a channel the viewer already watches', () => {
    const interests = { ranked: [{ label: 'Gaming', count: 10 }], consideredTotal: 10 }
    const events = [event({ creator: 'PewDiePie' })]
    const result = recommendationsFor({ interests, events })
    expect(suggestionNames(result.groups[0].suggestions)).not.toContain('PewDiePie')
  })

  it('excludes a channel the viewer has watched even if it falls outside their top 10 creators', () => {
    // 11 distinct creators with one watch event each, inserted in this order — ties keep
    // insertion order (stable sort), so topCreators()'s default limit-10 would cut exactly
    // the last one, "PewDiePie". Confirms allKnownCreators() isn't just reusing that list.
    const otherCreators = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']
    const events = [...otherCreators.map((creator) => event({ creator })), event({ creator: 'PewDiePie' })]
    expect(topCreators(events).ranked.some((c) => c.creator === 'PewDiePie')).toBe(false)

    const interests = { ranked: [{ label: 'Gaming', count: 11 }], consideredTotal: 11 }
    const result = recommendationsFor({ interests, events })
    expect(suggestionNames(result.groups[0].suggestions)).not.toContain('PewDiePie')
  })

  it('normalizes creator names (case and surrounding whitespace) when matching the curated list', () => {
    const interests = { ranked: [{ label: 'Gaming', count: 5 }], consideredTotal: 5 }
    const events = [event({ creator: '  pewdiepie  ' })]
    const result = recommendationsFor({ interests, events })
    expect(suggestionNames(result.groups[0].suggestions)).not.toContain('PewDiePie')
  })

  it('reports the category\'s classified-event count as evidence', () => {
    const interests = { ranked: [{ label: 'Technology', count: 342 }], consideredTotal: 342 }
    const result = recommendationsFor({ interests, events: [] })
    expect(result.groups[0].evidenceCount).toBe(342)
  })

  it('exposes the verified URL for a channel whose link was confirmed', () => {
    const interests = { ranked: [{ label: 'Gaming', count: 5 }], consideredTotal: 5 }
    const result = recommendationsFor({ interests, events: [] })
    const pewdiepie = result.groups[0].suggestions.find((s) => s.name === 'PewDiePie')
    expect(pewdiepie.url).toBe('https://www.youtube.com/@PewDiePie')
  })

  it('leaves unresolved/ambiguous catalog entries without a url', () => {
    // Sports has two unresolved entries (ESPN, SEC Network); limit raised to
    // see all 5 instead of just the default top 4.
    const interests = { ranked: [{ label: 'Sports', count: 20 }], consideredTotal: 20 }
    const result = recommendationsFor({ interests, events: [], limit: 5 })
    const byName = Object.fromEntries(result.groups[0].suggestions.map((s) => [s.name, s.url]))
    expect(byName['ESPN']).toBeNull()
    expect(byName['SEC Network']).toBeNull()
    expect(byName['NFL']).toBe('https://www.youtube.com/@nfl')
  })

  it('omits a category entirely once all of its suggestions are already known', () => {
    const interests = { ranked: [{ label: 'Gaming', count: 10 }], consideredTotal: 10 }
    const events = ['PewDiePie', 'Markiplier', 'Summoning Salt', 'Dream', 'jacksepticeye'].map((creator) =>
      event({ creator }),
    )
    const result = recommendationsFor({ interests, events })
    expect(result.groups).toEqual([])
    expect(result.reason).toBe('all-known')
  })

  it('reports "no-interests" when there is no real category to recommend from', () => {
    const interests = { ranked: [], consideredTotal: 0 }
    const result = recommendationsFor({ interests, events: [] })
    expect(result.groups).toEqual([])
    expect(result.reason).toBe('no-interests')
  })

  it('reports "no-interests", not "all-known", when the only category is General', () => {
    const interests = { ranked: [{ label: 'General', count: 10 }], consideredTotal: 10 }
    const result = recommendationsFor({ interests, events: [] })
    expect(result.groups).toEqual([])
    expect(result.reason).toBe('no-interests')
  })
})

describe('searchEvents', () => {
  it('matches on title', () => {
    const events = [
      event({ title: 'Learning to Cook Pasta', creator: 'Chef Channel' }),
      event({ title: 'Guitar Tutorial', creator: 'Music Channel' }),
    ]
    const results = searchEvents(events, 'pasta')
    expect(results).toHaveLength(1)
    expect(results[0].title).toBe('Learning to Cook Pasta')
  })

  it('matches on creator/channel name', () => {
    const events = [
      event({ title: 'Episode 1', creator: 'Dua Lipa Official' }),
      event({ title: 'Episode 2', creator: 'Some Other Channel' }),
    ]
    const results = searchEvents(events, 'dua lipa')
    expect(results).toHaveLength(1)
    expect(results[0].creator).toBe('Dua Lipa Official')
  })

  it('matches case-insensitively', () => {
    const events = [event({ title: 'ALL CAPS TITLE', creator: null })]
    expect(searchEvents(events, 'all caps')).toHaveLength(1)
    expect(searchEvents(events, 'ALL CAPS')).toHaveLength(1)
  })

  it('returns an empty array for no matches, not all events', () => {
    const events = [event({ title: 'Something' }), event({ title: 'Something Else' })]
    expect(searchEvents(events, 'nonexistent query')).toEqual([])
  })

  it('returns an empty array for an empty or whitespace-only query, not the full history', () => {
    const events = [event({ title: 'Something' }), event({ title: 'Something Else' })]
    expect(searchEvents(events, '')).toEqual([])
    expect(searchEvents(events, '   ')).toEqual([])
  })

  it('searches the full history, not just the most recent year', () => {
    const recent = onDate(2026, 0, 1)
    const old = event({ title: 'Ancient Video', timestamp: new Date(2015, 0, 1).getTime() })
    const events = [event({ ...recent, title: 'Ancient Video 2' }), old]
    const results = searchEvents(events, 'ancient')
    expect(results).toHaveLength(2)
  })

  it('feeding results through groupCategoryMembers groups repeats with the correct most-recent timestamp', () => {
    const events = [
      event({ title: 'Repeat', creator: 'Channel', timestamp: 100 }),
      event({ title: 'Repeat', creator: 'Channel', timestamp: 300 }),
      event({ title: 'Repeat', creator: 'Channel', timestamp: 200 }),
    ]
    const results = searchEvents(events, 'repeat')
    const grouped = groupCategoryMembers(results)
    expect(grouped).toHaveLength(1)
    expect(grouped[0].count).toBe(3)
    expect(grouped[0].lastTimestamp).toBe(300)
  })

  // Generous bound (actual measured time at this size is ~5-15ms on a
  // normal machine) — this isn't pinning down a performance target, just
  // guarding against an accidental algorithmic blowup (e.g. an
  // accidental O(n²) rewrite) going unnoticed.
  it('stays fast at a realistic-to-large history size', () => {
    const events = Array.from({ length: 20000 }, (_, i) =>
      event({ title: `Video ${i}`, creator: i % 7 === 0 ? 'Lofi Channel' : 'Other Channel' }),
    )
    const start = performance.now()
    searchEvents(events, 'lofi')
    expect(performance.now() - start).toBeLessThan(500)
  })
})
