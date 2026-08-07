import type { ApiRequest, RawResponse, Transport } from "../client"
import type { Meta, Provenance } from "../envelope"
import {
  buildClaimReport,
  buildForecast,
  buildGapSolver,
  buildInsight,
  leverAttribution,
  notifications,
  unitTypeBreakdown,
} from "./analytics"
import {
  ACTUAL_FR_TOTAL,
  ANNUAL_PRODUCTION_TARGET_BCM,
  BASELINE_FR_TOTAL,
  DEMO_PERIOD,
  EMISSION_FACTOR_KG_PER_LITER,
  EMISSION_FACTOR_SOURCE,
  FUEL_PRICE_IDR_PER_LITER,
  haulerProductivity,
} from "./constants"
import {
  buildTrend,
  byActivity,
  contractorRanks,
  costFor,
  emissionFor,
  PERIOD_FUEL_LITERS,
  PERIOD_PRODUCTION_BCM,
  rankFor,
} from "./figures"
import { batches, ingestExceptions, missingBatches, reviewItems } from "./ingest"
import {
  availability,
  contractors,
  fuelPrices,
  fuelRanges,
  monthlyPlans,
  unitAliases,
  unitProfiles,
  unitTypes,
} from "./reference"

let requestCounter = 0

function meta(provenance?: Partial<Provenance>, page?: Meta["page"]): Meta {
  requestCounter += 1
  return {
    requestId: `mock-${String(requestCounter).padStart(6, "0")}`,
    generatedAt: new Date().toISOString(),
    ...(page ? { page } : {}),
    ...(provenance
      ? {
          provenance: {
            engineVersion: "mock-0.1.0",
            spoVersion: "2026-01-01",
            monthlyPlanId: null,
            denominatorBcm: ANNUAL_PRODUCTION_TARGET_BCM,
            batchCoveragePct: 98.4,
            openExceptions: ingestExceptions.filter((e) => e.status === "pending").length,
            provisional: false,
            ...provenance,
          },
        }
      : {}),
  }
}

function ok(data: unknown, provenance?: Partial<Provenance>, page?: Meta["page"]): RawResponse {
  return { status: 200, payload: { data, meta: meta(provenance, page), error: null } }
}

function fail(status: number, code: string, message: string): RawResponse {
  return { status, payload: { data: null, meta: meta(), error: { code, message } } }
}

function paginate<T>(rows: T[], query: ApiRequest["query"]): { rows: T[]; page: Meta["page"] } {
  const number = Number(query?.page ?? 1)
  const size = Number(query?.pageSize ?? 50)
  const start = (number - 1) * size
  return {
    rows: rows.slice(start, start + size),
    page: {
      number,
      size,
      totalItems: rows.length,
      totalPages: Math.max(1, Math.ceil(rows.length / size)),
    },
  }
}

function frResult(contractorId?: string | null) {
  const rank = contractorId ? rankFor(contractorId) : null
  const frActual = rank?.frActual ?? ACTUAL_FR_TOTAL
  return {
    scope: {
      contractorId: contractorId ?? null,
      contractorName: rank?.contractorName ?? null,
      activity: null,
      periodType: "month" as const,
      periodStart: DEMO_PERIOD.start,
      periodEnd: DEMO_PERIOD.end,
    },
    frActual,
    frBaseline: BASELINE_FR_TOTAL,
    deviationPct: (frActual / BASELINE_FR_TOTAL - 1) * 100,
    fuelLiters: rank?.fuelLiters ?? PERIOD_FUEL_LITERS,
    productionBcm: rank?.productionBcm ?? PERIOD_PRODUCTION_BCM,
    productionSource: "hauling" as const,
    version: 3,
    warnings: [] as string[],
  }
}

const str = (value: unknown): string | null => (typeof value === "string" ? value : null)

function route(request: ApiRequest): RawResponse {
  const { method, path, query } = request
  const contractorId = str(query?.contractorId)
  const activity = str(query?.activity)

  if (method === "POST" && path === "/auth/login") {
    const body = request.body as { email?: string; role?: string } | undefined
    const role = body?.role === "operator" ? "operator" : "admin"
    return ok({
      accessToken: "mock-access-token",
      refreshToken: "mock-refresh-token",
      expiresIn: 900,
      user: {
        id: role === "admin" ? "usr-admin" : "usr-operator",
        fullName: role === "admin" ? "Dwi Handoko" : "Rani Puspita",
        email: body?.email ?? "dwi.handoko@kideco.co.id",
        role,
      },
    })
  }

  if (method === "GET" && path === "/auth/me") {
    return ok({
      id: "usr-admin",
      fullName: "Dwi Handoko",
      email: "dwi.handoko@kideco.co.id",
      role: "admin",
    })
  }

  if (method === "POST" && (path === "/auth/logout" || path === "/auth/refresh")) {
    return ok({ ok: true })
  }

  if (method === "POST" && path === "/audit-events/export") {
    return ok({ recorded: true })
  }

  if (method === "GET" && path === "/contractors") {
    const { rows, page } = paginate(contractors, query)
    return ok(rows, undefined, page)
  }

  if (method === "GET" && path === "/dashboard/summary") {
    const total = frResult(contractorId)
    return ok(
      {
        total,
        byActivity,
        contractors: contractorRanks,
        trend: buildTrend(contractorId),
        emissionKgCo2e: emissionFor(total.fuelLiters),
        costIdr: costFor(total.fuelLiters, contractorId),
        openExceptions: ingestExceptions.filter((e) => e.status === "pending").length,
        pendingReviewItems: reviewItems.filter((r) => r.status === "pending").length,
        missingBatches,
      },
      { provisional: false }
    )
  }

  if (method === "GET" && path === "/fuel-ratio") {
    return ok(frResult(contractorId), {})
  }

  if (method === "GET" && path === "/fuel-ratio/breakdown") {
    return ok(
      {
        total: frResult(contractorId),
        byActivity,
        byUnitType: unitTypeBreakdown(activity),
      },
      {}
    )
  }

  if (method === "GET" && path === "/fuel-ratio/deviation") {
    return ok(leverAttribution(contractorId), {})
  }

  if (method === "GET" && path === "/emission") {
    const fuelLiters = rankFor(contractorId ?? "")?.fuelLiters ?? PERIOD_FUEL_LITERS
    const production = rankFor(contractorId ?? "")?.productionBcm ?? PERIOD_PRODUCTION_BCM
    return ok(
      {
        emissionKgCo2e: emissionFor(fuelLiters),
        intensityKgPerBcm: emissionFor(fuelLiters) / production,
        factorKgPerLiter: EMISSION_FACTOR_KG_PER_LITER,
        factorSourceNote: EMISSION_FACTOR_SOURCE,
        fuelLiters,
      },
      {}
    )
  }

  if (method === "GET" && path === "/cost") {
    const fuelLiters = rankFor(contractorId ?? "")?.fuelLiters ?? PERIOD_FUEL_LITERS
    // KTR-B has no effective contract price on purpose: cost must read as unknown, not zero.
    const missingPrice = contractorId === "ctr-b"
    return ok(
      {
        costIdr: missingPrice ? null : costFor(fuelLiters, contractorId),
        priceIdrPerLiter: missingPrice
          ? null
          : contractorId === "ctr-c"
            ? 12_650
            : FUEL_PRICE_IDR_PER_LITER,
        priceEffectiveFrom: missingPrice ? null : "2026-01-01",
        fuelLiters,
        warning: missingPrice ? "PRICE_MISSING" : null,
      },
      {}
    )
  }

  if (method === "GET" && path === "/forecast") {
    const metric = str(query?.metric) ?? "fuel_liters"
    if (metric !== "fuel_liters" && metric !== "emission_kg" && metric !== "cost_idr") {
      return fail(400, "VALIDATION_ERROR", `Unsupported metric ${metric}`)
    }
    const horizon = Number(query?.horizonDays ?? 30)
    return ok(buildForecast(metric, contractorId, horizon), {})
  }

  if (method === "GET" && path === "/gap-solver") {
    return ok(buildGapSolver(contractorId), {})
  }

  if (method === "POST" && path === "/simulate") {
    const body = request.body as { haulDistanceKm?: number } | undefined
    const distance = body?.haulDistanceKm ?? 3.9
    const productivity = haulerProductivity(distance)
    if (productivity === null) {
      return fail(400, "VALIDATION_ERROR", "Haul distance is below the cycle-time model floor")
    }
    const referenceProductivity = haulerProductivity(3.9) ?? 1
    const haulingSimulated = (0.702778 * referenceProductivity) / productivity
    const simulatedTotal = BASELINE_FR_TOTAL - 0.702778 + haulingSimulated

    return ok(
      {
        frBaselineSimulated: simulatedTotal,
        frBaselineCurrent: BASELINE_FR_TOTAL,
        deltaFr: simulatedTotal - BASELINE_FR_TOTAL,
        byActivity: [
          { activity: "loading", simulated: 0.169304, current: 0.169304 },
          { activity: "hauling", simulated: haulingSimulated, current: 0.702778 },
          { activity: "supporting", simulated: 0.38245, current: 0.38245 },
          { activity: "dewatering", simulated: 0.42215, current: 0.42215 },
        ],
        haulerProductivityBcmPerHr: productivity,
      },
      {}
    )
  }

  if (method === "GET" && path === "/reports/fuel-claim") {
    return ok(buildClaimReport(contractorId ?? "ctr-a"), {})
  }

  if (method === "GET" && path === "/batches") {
    const status = str(query?.status)
    const filtered = batches.filter(
      (batch) =>
        (!contractorId || batch.contractorId === contractorId) &&
        (!status || batch.status === status)
    )
    const { rows, page } = paginate(filtered, query)
    return ok(rows, undefined, page)
  }

  if (method === "GET" && /^\/batches\/[^/]+\/rows$/.test(path)) {
    return ok([], undefined, {
      number: 1,
      size: Number(query?.pageSize ?? 50),
      totalItems: 0,
      totalPages: 1,
    })
  }

  if (method === "GET" && path.startsWith("/batches/")) {
    const id = path.split("/")[2]
    const batch = batches.find((b) => b.id === id)
    if (!batch) return fail(404, "NOT_FOUND", `Batch ${id} not found`)
    return ok({ ...batch, exceptions: ingestExceptions.filter((e) => e.batchId === id) })
  }

  if (method === "GET" && path === "/exceptions") {
    const severity = str(query?.severity)
    const status = str(query?.status)
    const filtered = ingestExceptions.filter(
      (exception) =>
        (!severity || exception.severity === severity) && (!status || exception.status === status)
    )
    const { rows, page } = paginate(filtered, query)
    return ok(rows, undefined, page)
  }

  if (method === "GET" && path === "/review-items") {
    const status = str(query?.status)
    const filtered = reviewItems.filter((item) => !status || item.status === status)
    const { rows, page } = paginate(filtered, query)
    return ok(rows, undefined, page)
  }

  if (method === "POST" && /^\/review-items\/[^/]+\/resolve$/.test(path)) {
    return ok({
      aliasId: "al-new",
      rowsReplayed: 46,
      batchesTouched: 2,
      factsCreated: 46,
      frResultsRecomputed: 3,
    })
  }

  if (method === "POST" && path === "/review-items/bulk-resolve") {
    return ok({
      aliasId: null,
      rowsReplayed: 71,
      batchesTouched: 3,
      factsCreated: 71,
      frResultsRecomputed: 4,
    })
  }

  if (method === "POST" && path.startsWith("/ingest/")) {
    return {
      status: 202,
      payload: {
        data: { ...batches[0], id: "bt-new", status: "parsing", rowCountTotal: 0 },
        meta: meta(),
        error: null,
      },
    }
  }

  if (method === "GET" && path === "/insights") {
    return ok([buildInsight("period", str(query?.scopeRef) ?? "global")])
  }

  if (method === "POST" && path === "/insights/generate") {
    const body = request.body as { layer?: "batch" | "period" | "record"; scopeRef?: string }
    return ok(buildInsight(body.layer ?? "period", body.scopeRef ?? "global"))
  }

  if (method === "GET" && path === "/notifications") {
    const { rows, page } = paginate(notifications, query)
    return ok(rows, undefined, page)
  }

  if (method === "POST" && /^\/notifications\/[^/]+\/read$/.test(path)) {
    return ok({ ok: true })
  }

  if (method === "GET" && /^\/unit-types\/[^/]+$/.test(path)) {
    const unit = unitTypes.find((item) => item.id === path.split("/")[2])
    return unit
      ? ok({
          ...unit,
          aliases: unitAliases.filter((alias) => alias.unitTypeId === unit.id),
          profiles: unitProfiles.filter((profile) => profile.unitTypeId === unit.id),
        })
      : fail(404, "NOT_FOUND", "Unit type not found")
  }

  if (method === "GET" && /^\/unit-types\/[^/]+\/(aliases|profiles)$/.test(path)) {
    const [, , id, collection] = path.split("/")
    return ok(
      collection === "aliases"
        ? unitAliases.filter((item) => item.unitTypeId === id)
        : unitProfiles.filter((item) => item.unitTypeId === id)
    )
  }

  if (method === "GET" && /^\/plans\/monthly\/[^/]+$/.test(path)) {
    const plan = monthlyPlans.find((item) => item.id === path.split("/")[3])
    return plan ? ok(plan) : fail(404, "NOT_FOUND", "Monthly plan not found")
  }

  if (method === "GET" && /^\/plans\/monthly\/[^/]+\/units$/.test(path)) {
    const plan = monthlyPlans.find((item) => item.id === path.split("/")[3])
    return ok(plan?.units ?? [], undefined, {
      number: 1,
      size: Number(query?.pageSize ?? 50),
      totalItems: plan?.units.length ?? 0,
      totalPages: 1,
    })
  }

  if (method === "GET" && path === "/production-targets") {
    const result = paginate(
      [{ id: "target-2026", year: 2026, targetBcm: ANNUAL_PRODUCTION_TARGET_BCM }],
      query
    )
    return ok(result.rows, undefined, result.page)
  }

  if (method === "GET" && path === "/spo/productivity") {
    const rows = unitTypes
      .filter((unit) => unit.activity === "loading")
      .map((unit) => ({
        id: `prod-${unit.id}`,
        unitTypeId: unit.id,
        bcmPerHour: 920,
        effectiveFrom: "2026-01-01",
        effectiveTo: null,
      }))
    const result = paginate(rows, query)
    return ok(result.rows, undefined, result.page)
  }

  if (method === "POST" && path === "/contractors")
    return ok({ ...contractors[0], ...(request.body as object) })
  if (method === "PATCH" && /^\/contractors\/[^/]+$/.test(path))
    return ok({ ...contractors[0], ...(request.body as object) })
  if (method === "POST" && path === "/unit-types")
    return ok({ ...unitTypes[0], ...(request.body as object) })
  if (method === "PATCH" && /^\/unit-types\/[^/]+$/.test(path))
    return ok({ ...unitTypes[0], ...(request.body as object) })
  if (method === "POST" && /^\/unit-types\/[^/]+\/aliases$/.test(path)) return ok(unitAliases[0])
  if (method === "POST" && /^\/unit-types\/[^/]+\/profiles$/.test(path)) return ok(unitProfiles[0])
  if (method === "DELETE" && /^\/aliases\/[^/]+$/.test(path))
    return { status: 204, payload: { data: null, meta: meta(), error: null } }
  if (method === "PUT" && path === "/spo/fuel-ranges") return ok(fuelRanges[0])
  if (method === "PUT" && path === "/spo/availability") return ok(availability[0])
  if (method === "PUT" && path === "/spo/productivity")
    return ok({
      id: "prod-new",
      unitTypeId: "unit-1",
      bcmPerHour: 920,
      effectiveFrom: "2026-01-01",
      effectiveTo: null,
    })
  if (method === "POST" && path === "/plans/monthly") return ok(monthlyPlans[0])
  if (method === "PUT" && /^\/plans\/monthly\/[^/]+$/.test(path)) return ok(monthlyPlans[0])
  if (method === "PUT" && /^\/plans\/monthly\/[^/]+\/units$/.test(path))
    return ok(monthlyPlans[0].units)
  if (method === "PUT" && path === "/production-targets")
    return ok({ id: "target-2026", year: 2026, targetBcm: ANNUAL_PRODUCTION_TARGET_BCM })
  if (method === "POST" && path === "/fuel-prices") return ok(fuelPrices[0])
  if (method === "PUT" && path === "/settings")
    return ok({ ...(request.body as object), effectiveFrom: "2026-01-01", sourceNote: null })
  if (method === "PATCH" && /^\/exceptions\/[^/]+$/.test(path)) return ok(ingestExceptions[0])
  if (method === "POST" && path === "/users")
    return ok({
      id: "usr-new",
      email: "new@example.test",
      fullName: "New User",
      role: "operator",
      isActive: true,
      lastLoginAt: null,
    })
  if (method === "PATCH" && /^\/users\/[^/]+$/.test(path))
    return ok({
      id: "usr-admin",
      email: "dwi.handoko@kideco.co.id",
      fullName: "Dwi Handoko",
      role: "admin",
      isActive: true,
      lastLoginAt: null,
    })
  if (method === "POST" && path === "/api-tokens") return ok({ token: "mock-issued-token" })
  if (method === "DELETE" && /^\/api-tokens\/[^/]+$/.test(path))
    return { status: 204, payload: { data: null, meta: meta(), error: null } }

  if (method === "GET" && path === "/unit-types") {
    const filtered = unitTypes.filter((unit) => !activity || unit.activity === activity)
    const { rows, page } = paginate(filtered, query)
    return ok(rows, undefined, page)
  }

  if (method === "GET" && path === "/aliases") {
    const { rows, page } = paginate(unitAliases, query)
    return ok(rows, undefined, page)
  }
  if (method === "GET" && path === "/unit-profiles") {
    const { rows, page } = paginate(unitProfiles, query)
    return ok(rows, undefined, page)
  }
  if (method === "GET" && path === "/spo/availability") {
    const { rows, page } = paginate(availability, query)
    return ok(rows, undefined, page)
  }

  if (method === "GET" && path === "/spo/fuel-ranges") {
    const { rows, page } = paginate(fuelRanges, query)
    return ok(rows, undefined, page)
  }

  if (method === "GET" && path === "/plans/monthly") {
    const filtered = monthlyPlans.filter(
      (plan) => !contractorId || plan.contractorId === contractorId
    )
    const { rows, page } = paginate(filtered, query)
    return ok(rows, undefined, page)
  }

  if (method === "GET" && path === "/fuel-prices") {
    const { rows, page } = paginate(fuelPrices, query)
    return ok(rows, undefined, page)
  }

  if (method === "GET" && path === "/settings") {
    const rows = [
      {
        key: "emission_factor_kg_co2e_per_liter",
        value: EMISSION_FACTOR_KG_PER_LITER,
        sourceNote: EMISSION_FACTOR_SOURCE,
        effectiveFrom: "2026-01-01",
      },
      { key: "coverage_floor", value: 0.8, sourceNote: null, effectiveFrom: "2026-01-01" },
      {
        key: "production_mismatch_tolerance",
        value: 0.05,
        sourceNote: null,
        effectiveFrom: "2026-01-01",
      },
      {
        key: "alias_auto_map_threshold",
        value: 0.95,
        sourceNote: null,
        effectiveFrom: "2026-01-01",
      },
      { key: "alias_review_threshold", value: 0.7, sourceNote: null, effectiveFrom: "2026-01-01" },
      { key: "shift_1_start", value: "06:00", sourceNote: null, effectiveFrom: "2026-01-01" },
      { key: "shift_2_start", value: "18:00", sourceNote: null, effectiveFrom: "2026-01-01" },
    ]
    const result = paginate(rows, query)
    return ok(result.rows, undefined, result.page)
  }

  if (method === "GET" && path === "/users") {
    const rows = [
      {
        id: "usr-admin",
        email: "dwi.handoko@kideco.co.id",
        fullName: "Dwi Handoko",
        role: "admin",
        isActive: true,
        lastLoginAt: `${DEMO_PERIOD.end}T23:10:00Z`,
      },
      {
        id: "usr-operator",
        email: "rani.puspita@kideco.co.id",
        fullName: "Rani Puspita",
        role: "operator",
        isActive: true,
        lastLoginAt: `${DEMO_PERIOD.end}T18:02:00Z`,
      },
    ]
    const result = paginate(rows, query)
    return ok(result.rows, undefined, result.page)
  }

  if (method === "GET" && path === "/api-tokens") {
    const rows = contractors.slice(0, 2).map((contractor, index) => ({
      id: `tok-00${String(index + 1)}`,
      contractorId: contractor.id,
      contractorName: contractor.name,
      name: `${contractor.code} FMS push`,
      lastUsedAt: `${DEMO_PERIOD.end}T18:00:00Z`,
      revokedAt: null,
      createdAt: "2026-02-01T09:00:00Z",
    }))
    const result = paginate(rows, query)
    return ok(result.rows, undefined, result.page)
  }

  return fail(404, "NOT_FOUND", `No mock route for ${method} ${path}`)
}

/** Small delay so loading states are exercised rather than skipped over. */
export function createMockTransport(delayMs = 180): Transport {
  return async (request) => {
    await new Promise((resolve) => setTimeout(resolve, delayMs))
    return route(request)
  }
}
