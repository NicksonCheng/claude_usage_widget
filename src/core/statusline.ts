import { isRecord, parseJson, toWindow, type UsageWindows } from './snapshot'

/** The few fields we need from the JSON that Claude Code pipes to a statusLine command. */
export interface StatuslineReading {
  sessionId: string
  /** Grows only when the session gets a new API response, so it tells fresh numbers from repeated ones. */
  apiDurationMs: number
  windows: UsageWindows
}

/**
 * Returns undefined when there is nothing to record. That is normal: Claude Code leaves out
 * rate_limits until the first response of a session, and for accounts without a subscription.
 */
export function parseStatusline(text: string): StatuslineReading | undefined {
  const raw = parseJson(text)
  if (!isRecord(raw) || !isRecord(raw.rate_limits) || !isRecord(raw.cost)) return undefined

  const sessionId = raw.session_id
  const apiDurationMs = raw.cost.total_api_duration_ms
  if (typeof sessionId !== 'string' || typeof apiDurationMs !== 'number') return undefined

  const { five_hour, seven_day } = raw.rate_limits
  const fiveHour = isRecord(five_hour) ? toWindow(five_hour.used_percentage, five_hour.resets_at) : undefined
  const sevenDay = isRecord(seven_day) ? toWindow(seven_day.used_percentage, seven_day.resets_at) : undefined
  if (!fiveHour && !sevenDay) return undefined

  return { sessionId, apiDurationMs, windows: { ...(fiveHour && { fiveHour }), ...(sevenDay && { sevenDay }) } }
}
