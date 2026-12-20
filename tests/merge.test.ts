import { describe, expect, it } from 'vitest'
import { isNewResponse, mergeUsage, type UsageUpdate } from '../src/core/merge'
import type { UsageSnapshot } from '../src/core/snapshot'

const NOW = 1_766_242_800
const RESET = NOW + 3600
const HOUR = 3600

const current: UsageSnapshot = {
  schemaVersion: 1,
  capturedAt: NOW,
  source: 'statusline',
  windows: {
    fiveHour: { usedPercentage: 40, resetsAt: RESET },
    sevenDay: { usedPercentage: 20, resetsAt: RESET + 48 * HOUR }
  }
}

function update(usedPercentage: number, resetsAt: number, extra: Partial<UsageUpdate> = {}): UsageUpdate {
  return { source: 'statusline', capturedAt: NOW + 10, windows: { fiveHour: { usedPercentage, resetsAt } }, ...extra }
}

describe('mergeUsage', () => {
  it('uses the first update as it is', () => {
    expect(mergeUsage(undefined, update(5, RESET))).toEqual({ schemaVersion: 1, ...update(5, RESET) })
  })

  it('takes the higher number within the same window', () => {
    expect(mergeUsage(current, update(45, RESET)).windows.fiveHour?.usedPercentage).toBe(45)
    expect(mergeUsage(current, update(35, RESET)).windows.fiveHour?.usedPercentage).toBe(40)
  })

  it('treats reset times a minute apart as the same window', () => {
    expect(mergeUsage(current, update(35, RESET + 60)).windows.fiveHour?.usedPercentage).toBe(40)
  })

  it('starts over when a new window begins', () => {
    expect(mergeUsage(current, update(1, RESET + 5 * HOUR)).windows.fiveHour).toEqual({
      usedPercentage: 1,
      resetsAt: RESET + 5 * HOUR
    })
  })

  it('ignores a session that still reports the previous window', () => {
    expect(mergeUsage(current, update(99, RESET - 5 * HOUR)).windows.fiveHour?.usedPercentage).toBe(40)
  })

  it('keeps a window that the update leaves out', () => {
    expect(mergeUsage(current, update(45, RESET)).windows.sevenDay).toEqual(current.windows.sevenDay)
  })

  it('lets /usage lower the number', () => {
    const merged = mergeUsage(current, update(30, RESET, { source: 'cli' }))
    expect(merged.windows.fiveHour?.usedPercentage).toBe(30)
    expect(merged.source).toBe('cli')
  })

  it('does not let a slow /usage result undo newer numbers', () => {
    const merged = mergeUsage(current, update(30, RESET, { source: 'cli', capturedAt: NOW - 5 }))
    expect(merged.windows.fiveHour?.usedPercentage).toBe(40)
    expect(merged.capturedAt).toBe(NOW)
    expect(merged.source).toBe('statusline')
  })
})

describe('isNewResponse', () => {
  const reading = { sessionId: 'session-a', apiDurationMs: 1200, windows: {} }

  it('accepts the first response of a session', () => {
    expect(isNewResponse(undefined, reading)).toBe(true)
  })

  it('accepts only growing API time after that', () => {
    expect(isNewResponse(900, reading)).toBe(true)
    expect(isNewResponse(1200, reading)).toBe(false)
  })
})
