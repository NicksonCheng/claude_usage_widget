import { SCHEMA_VERSION, type UsageSnapshot, type UsageSource, type UsageWindow, type UsageWindows } from './snapshot'
import type { StatuslineReading } from './statusline'

/** The CLI prints reset times to the minute, so times this close belong to the same window. */
const SAME_WINDOW_SECONDS = 120

export interface UsageUpdate {
  source: UsageSource
  capturedAt: number
  windows: UsageWindows
}

/**
 * Claude Code also runs the status line when nothing new came back, for example after a mode change.
 * Those runs repeat old numbers, and counting them would make stale data look fresh.
 */
export function isNewResponse(lastApiDurationMs: number | undefined, reading: StatuslineReading): boolean {
  return reading.apiDurationMs > (lastApiDurationMs ?? 0)
}

function pickWindow(current: UsageWindow | undefined, incoming: UsageWindow | undefined, trusted: boolean) {
  if (!current || !incoming) return incoming ?? current
  if (trusted) return incoming

  const resetDifference = incoming.resetsAt - current.resetsAt
  if (Math.abs(resetDifference) > SAME_WINDOW_SECONDS) return resetDifference > 0 ? incoming : current
  // Usage only grows within a window, so the lower number is the older one.
  return incoming.usedPercentage >= current.usedPercentage ? incoming : current
}

export function mergeUsage(current: UsageSnapshot | undefined, update: UsageUpdate): UsageSnapshot {
  if (!current) return { schemaVersion: SCHEMA_VERSION, ...update }

  // /usage asks the server directly, so it wins unless something newer arrived while it was running.
  const isNewest = update.capturedAt >= current.capturedAt
  const trusted = update.source === 'cli' && isNewest
  const fiveHour = pickWindow(current.windows.fiveHour, update.windows.fiveHour, trusted)
  const sevenDay = pickWindow(current.windows.sevenDay, update.windows.sevenDay, trusted)

  return {
    schemaVersion: SCHEMA_VERSION,
    capturedAt: Math.max(current.capturedAt, update.capturedAt),
    source: isNewest ? update.source : current.source,
    windows: { ...(fiveHour && { fiveHour }), ...(sevenDay && { sevenDay }) }
  }
}
