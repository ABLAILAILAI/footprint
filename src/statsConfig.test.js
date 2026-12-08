import { describe, expect, it } from 'vitest'
import { GROUPS, TABS } from './statsConfig'

describe('GROUPS/TABS coverage', () => {
  it('lists every tab in exactly one group, so none can go silently unreachable', () => {
    const groupedIds = GROUPS.flatMap((g) => g.tabs)
    for (const tab of TABS) {
      const count = groupedIds.filter((id) => id === tab.id).length
      expect(count, `"${tab.id}" should be in exactly one group, found in ${count}`).toBe(1)
    }
  })

  it('never lists a group tab id that no longer exists in TABS', () => {
    const groupedIds = GROUPS.flatMap((g) => g.tabs)
    for (const id of groupedIds) {
      expect(TABS.some((t) => t.id === id), `"${id}" is in a group but not in TABS`).toBe(true)
    }
  })
})
