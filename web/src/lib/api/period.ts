import type { PeriodType } from "@/lib/domain"
import { addDays, type PeriodSelection, startOfMonth, toBusinessDate } from "@/lib/period"

export interface ApiPeriodParams {
  periodType: PeriodType
  from?: string
  to?: string
}

/**
 * The only place the UI quick filter becomes API parameters. Keeping it here is what stops
 * the two meanings of "shift" from being conflated at a call site.
 */
export function toApiPeriod(selection: PeriodSelection, now = new Date()): ApiPeriodParams {
  const today = toBusinessDate(now)

  switch (selection.period) {
    case "all":
      return { periodType: "month" }
    case "shift":
      return { periodType: "shift", from: today, to: today }
    case "today":
      return { periodType: "day", from: today, to: today }
    case "7d":
      return { periodType: "day", from: toBusinessDate(addDays(now, -6)), to: today }
    case "month":
      return { periodType: "day", from: toBusinessDate(startOfMonth(now)), to: today }
    case "custom":
      return selection.range
        ? { periodType: "day", from: selection.range.from, to: selection.range.to }
        : { periodType: "month" }
  }
}
