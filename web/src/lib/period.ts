/**
 * Date and period filter window.
 *
 * Lives in `lib` rather than next to MineFilterBar so the component file only
 * exports components (Fast Refresh requirement) and so views can filter by
 * period without importing the bar.
 */

export type Period = "all" | "shift" | "today" | "7d"

const PERIOD_MS: Record<Exclude<Period, "all">, number> = {
  shift: 12 * 60 * 60 * 1000,
  today: 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
}

/**
 * Whether a timestamp falls inside the selected period, measured back from
 * `now`. `all` always passes. Operates on real millis so it stays correct once
 * history with spread timestamps feeds a view.
 */
export function withinPeriod(atMs: number, period: Period, now = Date.now()): boolean {
  if (period === "all") return true
  return now - atMs <= PERIOD_MS[period]
}
