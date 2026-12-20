import { describe, expect, it } from 'vitest'
import { parseSnapshot } from '../src/core/snapshot'
import { parseStatusline } from '../src/core/statusline'

const snapshot = {
  schemaVersion: 1,
  capturedAt: 1_766_242_800,
  source: 'statusline',
  windows: {
    fiveHour: { usedPercentage: 23.5, resetsAt: 1_766_250_000 },
    sevenDay: { usedPercentage: 41.2, resetsAt: 1_766_700_000 }
  }
}

describe('parseSnapshot', () => {
  it('reads back what was written', () => {
    expect(parseSnapshot(JSON.stringify(snapshot))).toEqual(snapshot)
  })

  it.each([
    ['an empty file', ''],
    ['a half-written file', '{"schemaVersion":1,"windows":{'],
    ['a JSON value that is not an object', '[]'],
    ['an unknown schema version', JSON.stringify({ ...snapshot, schemaVersion: 2 })],
    ['a missing capture time', JSON.stringify({ ...snapshot, capturedAt: undefined })],
    ['an unknown source', JSON.stringify({ ...snapshot, source: 'other' })]
  ])('rejects %s', (_name, text) => {
    expect(parseSnapshot(text)).toBeUndefined()
  })

  it('drops an unusable window and keeps the other one', () => {
    const windows = { ...snapshot.windows, fiveHour: { usedPercentage: '23', resetsAt: 1_766_250_000 } }
    expect(parseSnapshot(JSON.stringify({ ...snapshot, windows }))?.windows).toEqual({
      sevenDay: snapshot.windows.sevenDay
    })
  })
})

describe('parseStatusline', () => {
  const payload = {
    session_id: 'session-a',
    cwd: '/example/project',
    cost: { total_api_duration_ms: 1200 },
    rate_limits: {
      five_hour: { used_percentage: 9, resets_at: 1_766_250_000 },
      seven_day: { used_percentage: 13, resets_at: 1_766_700_000 }
    }
  }

  it('keeps only the fields the widget needs', () => {
    expect(parseStatusline(JSON.stringify(payload))).toEqual({
      sessionId: 'session-a',
      apiDurationMs: 1200,
      windows: {
        fiveHour: { usedPercentage: 9, resetsAt: 1_766_250_000 },
        sevenDay: { usedPercentage: 13, resetsAt: 1_766_700_000 }
      }
    })
  })

  it('accepts a payload with only one window', () => {
    const { seven_day } = payload.rate_limits
    expect(parseStatusline(JSON.stringify({ ...payload, rate_limits: { seven_day } }))?.windows).toEqual({
      sevenDay: { usedPercentage: 13, resetsAt: 1_766_700_000 }
    })
  })

  it('clamps percentages to 0-100', () => {
    const rate_limits = { five_hour: { used_percentage: 104, resets_at: 1_766_250_000 } }
    expect(parseStatusline(JSON.stringify({ ...payload, rate_limits }))?.windows.fiveHour?.usedPercentage).toBe(100)
  })

  it.each([
    ['before the first response', { ...payload, rate_limits: undefined }],
    ['when every window is missing', { ...payload, rate_limits: {} }],
    ['when the session id is missing', { ...payload, session_id: undefined }]
  ])('returns undefined %s', (_name, value) => {
    expect(parseStatusline(JSON.stringify(value))).toBeUndefined()
  })
})
