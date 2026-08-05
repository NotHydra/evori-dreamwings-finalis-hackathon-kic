import { describe, expect, it } from "vitest"

import { toApiPeriod } from "./period"

const now = new Date(2026, 7, 5) // 5 August 2026, local time

describe("ui filter to api parameters", () => {
  it("keeps the aggregation level distinct from the quick filter", () => {
    // Both are spelled "shift" but one is a window and the other a grain.
    expect(toApiPeriod({ period: "shift" }, now).periodType).toBe("shift")
    expect(toApiPeriod({ period: "today" }, now).periodType).toBe("day")
  })

  it("bounds today to a single business date", () => {
    expect(toApiPeriod({ period: "today" }, now)).toEqual({
      periodType: "day",
      from: "2026-08-05",
      to: "2026-08-05",
    })
  })

  it("spans seven days inclusive of today", () => {
    expect(toApiPeriod({ period: "7d" }, now)).toEqual({
      periodType: "day",
      from: "2026-07-30",
      to: "2026-08-05",
    })
  })

  it("runs month to date from the first of the month", () => {
    expect(toApiPeriod({ period: "month" }, now)).toEqual({
      periodType: "day",
      from: "2026-08-01",
      to: "2026-08-05",
    })
  })

  it("sends no bounds for all time", () => {
    expect(toApiPeriod({ period: "all" }, now)).toEqual({ periodType: "month" })
  })

  it("passes a custom range through", () => {
    expect(
      toApiPeriod({ period: "custom", range: { from: "2026-06-01", to: "2026-06-30" } })
    ).toEqual({ periodType: "day", from: "2026-06-01", to: "2026-06-30" })
  })

  it("falls back rather than inventing a range when custom is incomplete", () => {
    expect(toApiPeriod({ period: "custom" }, now)).toEqual({ periodType: "month" })
  })

  it("does not shift business dates across a timezone boundary", () => {
    const lateEvening = new Date(2026, 7, 5, 23, 30)
    expect(toApiPeriod({ period: "today" }, lateEvening).from).toBe("2026-08-05")
  })
})
