export const SCHEMA_VERSION = 1

export type WindowName = 'fiveHour' | 'sevenDay'
export type UsageSource = 'statusline' | 'cli'

export interface UsageWindow {
  /** 0 to 100. */
  usedPercentage: number
  /** Unix epoch seconds. */
  resetsAt: number
}

export type UsageWindows = Partial<Record<WindowName, UsageWindow>>

export interface UsageSnapshot {
  schemaVersion: typeof SCHEMA_VERSION
  /** Unix epoch seconds of the last time Claude reported these numbers. */
  capturedAt: number
  source: UsageSource
  windows: UsageWindows
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** Returns undefined when either number is missing or unusable, so callers never see half a window. */
export function toWindow(usedPercentage: unknown, resetsAt: unknown): UsageWindow | undefined {
  if (typeof usedPercentage !== 'number' || !Number.isFinite(usedPercentage)) return undefined
  if (typeof resetsAt !== 'number' || !Number.isFinite(resetsAt) || resetsAt <= 0) return undefined
  return { usedPercentage: Math.min(100, Math.max(0, usedPercentage)), resetsAt }
}

/** Reads the contents of usage.json. Returns undefined for damaged files and unknown schema versions. */
export function parseSnapshot(text: string): UsageSnapshot | undefined {
  const raw = parseJson(text)
  if (!isRecord(raw) || raw.schemaVersion !== SCHEMA_VERSION || !isRecord(raw.windows)) return undefined
  if (typeof raw.capturedAt !== 'number' || !Number.isFinite(raw.capturedAt)) return undefined
  if (raw.source !== 'statusline' && raw.source !== 'cli') return undefined

  const windows: UsageWindows = {}
  for (const name of ['fiveHour', 'sevenDay'] as const) {
    const value = raw.windows[name]
    const window = isRecord(value) ? toWindow(value.usedPercentage, value.resetsAt) : undefined
    if (window) windows[name] = window
  }
  return { schemaVersion: SCHEMA_VERSION, capturedAt: raw.capturedAt, source: raw.source, windows }
}
