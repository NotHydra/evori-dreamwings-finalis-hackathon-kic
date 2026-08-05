/**
 * A UI quick filter over a recent window. Distinct from the API's periodType, which is an
 * aggregation level. Both spell "shift" and they do not mean the same thing.
 */
export type Period = "all" | "shift" | "today" | "7d" | "month" | "custom"

export interface DateRange {
  from: string
  to: string
}

export interface PeriodSelection {
  period: Period
  /** Only read when period is "custom". */
  range?: DateRange
}

const PERIOD_MS: Record<"shift" | "today" | "7d" | "month", number> = {
  shift: 12 * 60 * 60 * 1000,
  today: 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  month: 30 * 24 * 60 * 60 * 1000,
}

export function withinPeriod(atMs: number, period: Period, now = Date.now()): boolean {
  if (period === "all" || period === "custom") return true
  return now - atMs <= PERIOD_MS[period]
}

/** Business dates are local to the mine, so never round-trip them through UTC. */
export function toBusinessDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${String(year)}-${month}-${day}`
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}
