export type Period = "all" | "shift" | "today" | "7d"

const PERIOD_MS: Record<Exclude<Period, "all">, number> = {
  shift: 12 * 60 * 60 * 1000,
  today: 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
}

export function withinPeriod(atMs: number, period: Period, now = Date.now()): boolean {
  if (period === "all") return true
  return now - atMs <= PERIOD_MS[period]
}
