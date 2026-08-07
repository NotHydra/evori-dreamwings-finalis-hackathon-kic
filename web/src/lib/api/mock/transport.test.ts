import { beforeAll, describe, expect, it } from "vitest"

import { setTransport } from "../client"
import * as analyticsApi from "../endpoints/analytics"
import * as authApi from "../endpoints/auth"
import * as ingestApi from "../endpoints/ingest"
import * as referenceApi from "../endpoints/reference"
import { createMockTransport } from "./transport"

const period = { periodType: "month" as const, from: "2026-07-01", to: "2026-07-31" }
const scope = { contractorId: null }

beforeAll(() => {
  setTransport(createMockTransport(0))
})

// Every fixture goes through the same zod schemas the live server will be held to. If one of
// these fails, the mock and the contract have drifted apart.
describe("mock fixtures satisfy the contract", () => {
  it("serves auth", async () => {
    const tokens = await authApi.login({ email: "a@b.c", password: "x" })
    expect(tokens.data.user.role).toBe("admin")
    expect((await authApi.me()).data.email).toContain("@")
  })

  it("serves the dashboard with provenance attached", async () => {
    const result = await analyticsApi.dashboardSummary(scope, period)
    expect(result.meta.provenance?.denominatorBcm).toBe(86_930_000)
    expect(result.data.contractors.length).toBeGreaterThanOrEqual(3)
    expect(result.data.byActivity).toHaveLength(4)
  })

  it("serves fuel ratio, breakdown and deviation", async () => {
    await analyticsApi.fuelRatio(scope, period)
    const breakdown = await analyticsApi.breakdown(scope, period)
    expect(breakdown.data.byUnitType.length).toBeGreaterThan(0)
    await analyticsApi.deviation(scope, period)
  })

  it("serves emission, cost, forecast, simulate, gap solver and the claim report", async () => {
    await analyticsApi.emission(scope, period)
    await analyticsApi.cost(scope, period)
    await analyticsApi.forecast(scope, "fuel_liters")
    await analyticsApi.simulate({ haulDistanceKm: 4.6 })
    await analyticsApi.gapSolver(scope, "2026-08")
    await analyticsApi.claimReport({ contractorId: "ctr-a" }, period)
  })

  it("serves insights and notifications", async () => {
    await analyticsApi.insights("period", "global")
    await analyticsApi.generateInsight({ layer: "period", scopeRef: "global" })
    await referenceApi.listNotifications()
  })

  it("serves ingest, exceptions and the review queue", async () => {
    const batches = await ingestApi.listBatches()
    expect(batches.meta.page?.totalItems).toBeGreaterThan(0)
    await ingestApi.getBatch(batches.data[0].id)
    await ingestApi.listExceptions()
    await ingestApi.listReviewItems()
    await ingestApi.resolveReviewItem("ri-001", { decision: "merge", unitTypeId: "ut-025" })
  })

  it("serves reference and admin data", async () => {
    await referenceApi.listContractors()
    await referenceApi.listUnitTypes()
    await referenceApi.listAliases()
    await referenceApi.listUnitProfiles()
    await referenceApi.listFuelRanges()
    await referenceApi.listAvailability()
    await referenceApi.listMonthlyPlans()
    await referenceApi.listFuelPrices()
    await referenceApi.listSettings()
    await referenceApi.listUsers()
    await referenceApi.listApiTokens()
    await referenceApi.recordExport({
      coverage: 98.4,
      denominator: 86_930_000,
      format: "xlsx",
      period: "month",
      provisional: false,
      scope: "global",
      versions: ["mock-0.1.0"],
    })
  })
})

describe("figures the screens depend on", () => {
  it("reports the four activity components summing to the total", async () => {
    const { data } = await analyticsApi.dashboardSummary(scope, period)
    const sum = data.byActivity.reduce((total, item) => total + (item.frActual ?? 0), 0)
    expect(sum).toBeCloseTo(data.total.frActual ?? 0, 9)
  })

  it("splits the deviation into levers that add up exactly", async () => {
    const { data } = await analyticsApi.deviation(scope, period)
    const sum = data.population.value + data.fuelRate.value + data.productivity.value
    expect(sum).toBeCloseTo(data.total, 9)
  })

  it("computes group Fuel Ratio as the ratio of sums, not the mean of ratios", async () => {
    const { data } = await analyticsApi.dashboardSummary(scope, period)
    const fuel = data.contractors.reduce((sum, c) => sum + (c.fuelLiters ?? 0), 0)
    const production = data.contractors.reduce((sum, c) => sum + (c.productionBcm ?? 0), 0)
    expect(fuel / production).toBeCloseTo(data.total.frActual ?? 0, 9)

    const meanOfRatios =
      data.contractors.reduce((sum, c) => sum + (c.frActual ?? 0), 0) / data.contractors.length
    expect(meanOfRatios).not.toBeCloseTo(data.total.frActual ?? 0, 6)
  })

  it("returns a null cost with a warning rather than zero when no price applies", async () => {
    const { data } = await analyticsApi.cost({ contractorId: "ctr-b" }, period)
    expect(data.costIdr).toBeNull()
    expect(data.warning).toBe("PRICE_MISSING")
  })

  it("emits gap-solver options that all carry the full transparency payload", async () => {
    const { data } = await analyticsApi.gapSolver(scope, "2026-08")
    expect(data.options.length).toBeGreaterThan(0)
    for (const option of data.options) {
      expect(option.formula).not.toBe("")
      expect(Object.keys(option.inputs).length).toBeGreaterThan(0)
      expect(option.assumptions.length).toBeGreaterThan(0)
      expect(option.confidence).toBeTruthy()
    }
  })

  it("reports the Fuel Ratio side effect of adding units", async () => {
    const { data } = await analyticsApi.gapSolver(scope, "2026-08")
    const addUnits = data.options.find((o) => o.lever === "add_haul_units")
    expect(addUnits?.sideEffects.some((s) => s.includes("Supporting"))).toBe(true)
  })

  it("gives every forecast point an interval and states its method", async () => {
    const { data } = await analyticsApi.forecast(scope, "fuel_liters")
    expect(data.method).toBeTruthy()
    expect(data.quality.mape).toBeGreaterThan(0)
    for (const point of data.points) {
      expect(point.lower).toBeLessThan(point.yhat)
      expect(point.upper).toBeGreaterThan(point.yhat)
    }
  })

  it("keeps the truncated dredger name out of automatic resolution", async () => {
    const { data } = await ingestApi.listReviewItems({ status: "pending" })
    const truncated = data.find((item) => item.rawName === "DREDGER 12/1")
    expect(truncated).toBeDefined()
    expect(truncated?.candidates[0].score).toBeLessThan(0.95)
  })

  it("surfaces the unknown unit rather than counting it as zero", async () => {
    const { data } = await ingestApi.listExceptions()
    expect(data.some((e) => e.code === "UNIT_UNKNOWN" && e.rawValue === "HD7857OTD")).toBe(true)
  })

  it("reports a missing shift as a finding", async () => {
    const { data } = await analyticsApi.dashboardSummary(scope, period)
    expect(data.missingBatches.length).toBeGreaterThan(0)
  })
})
