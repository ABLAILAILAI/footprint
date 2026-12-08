// Pure navigation config for Stats — no React, no analysis, no db. Kept
// in its own module (not inline in Stats.jsx) specifically so the
// TABS/GROUPS relationship can be tested in isolation: a future tab
// added to TABS but never added to a group would otherwise become
// silently unreachable, with nothing to catch it until someone noticed
// a feature had quietly vanished. See statsConfig.test.js.

export const TABS = [
  { id: 'activity', label: 'Activity' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'habits', label: 'Habits' },
  { id: 'heatmap', label: 'Heatmap' },
  { id: 'channels', label: 'Channels' },
  { id: 'keywords', label: 'Keywords' },
  { id: 'active-times', label: 'Active times' },
  { id: 'timeline', label: 'Daily Pattern' },
  { id: 'interests', label: 'Interests' },
  { id: 'recommended', label: 'For you' },
]

// Three primary sections, introduced by the 2026-11-11 UX audit: the
// flat 10-tab bar overflowed on mobile and buried the "when are you
// active" views (Calendar/Habits/Heatmap/Active times/Daily Pattern)
// among unrelated ones. Purely a navigation-layer grouping — reuses
// TABS' existing ids unchanged, nothing about a tab's id, content, or
// state is affected by which group it's listed under.
export const GROUPS = [
  { id: 'overview', label: 'Overview', tabs: ['activity'] },
  { id: 'habits', label: 'My Habits', tabs: ['calendar', 'habits', 'heatmap', 'active-times', 'timeline'] },
  { id: 'interests', label: 'My Interests', tabs: ['channels', 'keywords', 'interests', 'recommended'] },
]

export function groupIdFor(tabId) {
  return GROUPS.find((g) => g.tabs.includes(tabId))?.id ?? GROUPS[0].id
}

export function tabsForGroup(groupId) {
  const group = GROUPS.find((g) => g.id === groupId)
  return group.tabs.map((id) => TABS.find((t) => t.id === id))
}
