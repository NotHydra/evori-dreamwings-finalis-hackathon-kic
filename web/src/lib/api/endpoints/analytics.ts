import { z } from "zod"

import type { ApiRequest } from "../client"
import { apiFetch, apiFetchMapped, isMockMode } from "../client"
import type { Meta } from "../envelope"
import type { ApiPeriodParams } from "../period"
import {
  breakdownSchema,
  claimReportSchema,
  costSchema,
  dashboardSummarySchema,
  emissionSchema,
  forecastSchema,
  fuelRatioResultSchema,
  gapSolverSchema,
  insightSchema,
  leverAttributionSchema,
  simulationResultSchema,
} from "../types"

export interface AnalyticsScope {
  contractorId?: string | null
  activity?: string | null
}

function params(scope: AnalyticsScope, period: ApiPeriodParams) {
  return {
    contractorId: scope.contractorId ?? undefined,
    activity: scope.activity ?? undefined,
    periodType: period.periodType,
    from: period.from,
    to: period.to,
  }
}

export function dashboardSummary(scope: AnalyticsScope, period: ApiPeriodParams) {
  return fetchMapped(
    { method: "GET", path: "/dashboard/summary", query: params(scope, period) },
    dashboardSummarySchema,
    (data) => dashboardAdapter(data)
  )
}

export function fuelRatio(scope: AnalyticsScope, period: ApiPeriodParams) {
  return fetchMapped(
    { method: "GET", path: "/fuel-ratio", query: params(scope, period) },
    fuelRatioResultSchema,
    (data) => fuelRatioAdapter(data)
  )
}

export function breakdown(scope: AnalyticsScope, period: ApiPeriodParams) {
  return fetchMapped(
    { method: "GET", path: "/fuel-ratio/breakdown", query: params(scope, period) },
    breakdownSchema,
    (data) => breakdownAdapter(data)
  )
}

export function deviation(scope: AnalyticsScope, period: ApiPeriodParams) {
  return fetchMapped(
    { method: "GET", path: "/fuel-ratio/deviation", query: params(scope, period) },
    leverAttributionSchema,
    (data) => (data as Record<string, unknown>).attribution
  )
}

export function emission(scope: AnalyticsScope, period: ApiPeriodParams) {
  return fetchMapped(
    { method: "GET", path: "/emission", query: params(scope, period) },
    emissionSchema,
    (data) => emissionAdapter(data)
  )
}

export function cost(scope: AnalyticsScope, period: ApiPeriodParams) {
  return fetchMapped(
    { method: "GET", path: "/cost", query: params(scope, period) },
    costSchema,
    (data) => costAdapter(data)
  )
}

export function forecast(
  scope: AnalyticsScope,
  metric: "fuel_liters" | "emission_kg" | "cost_idr",
  horizonDays = 30,
  method: "classic" | "ml" = "classic"
) {
  return fetchMapped(
    {
      method: "GET",
      path: "/forecast",
      query: { contractorId: scope.contractorId ?? undefined, metric, horizonDays, method },
    },
    forecastSchema,
    (data) => ({ ...(data as object), history: [] })
  )
}

export interface SimulationInput {
  contractorId?: string | null
  haulDistanceKm?: number
  annualTargetBcm?: number
  populationOverrides?: { unitTypeId: string; qty: number }[]
  fuelRateOverrides?: { unitTypeId: string; lPerHr: number }[]
  availabilityOverrides?: { activity: string; pa: number; ua: number }[]
}

export function simulate(input: SimulationInput) {
  return apiFetch({ method: "POST", path: "/simulate", body: input }, simulationResultSchema)
}

export function gapSolver(scope: AnalyticsScope, targetPeriod: string) {
  return apiFetch(
    {
      method: "GET",
      path: "/gap-solver",
      query: { contractorId: scope.contractorId ?? undefined, targetPeriod },
    },
    gapSolverSchema
  )
}

export function claimReport(scope: AnalyticsScope, period: ApiPeriodParams) {
  return fetchMapped(
    { method: "GET", path: "/reports/fuel-claim", query: params(scope, period) },
    claimReportSchema,
    (data) => claimAdapter(data, scope, period)
  )
}

export function insights(layer: string, scopeRef: string) {
  return fetchMapped(
    { method: "GET", path: "/insights", query: { layer, scopeRef } },
    z.array(insightSchema),
    (data) => {
      const value = data as { items?: unknown[] } | unknown[]
      return Array.isArray(value)
        ? value.map(insightAdapter)
        : (value.items ?? []).map(insightAdapter)
    }
  )
}

export function generateInsight(input: {
  layer: "batch" | "period" | "record"
  scopeRef: string
  force?: boolean
}) {
  return fetchMapped(
    { method: "POST", path: "/insights/generate", body: input },
    insightSchema,
    insightAdapter
  )
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {}
}

function fetchMapped<T extends z.ZodType>(
  request: ApiRequest,
  schema: T,
  map: (data: unknown, meta: Meta) => unknown
) {
  return isMockMode() ? apiFetch(request, schema) : apiFetchMapped(request, schema, map)
}

function fuelRatioAdapter(data: unknown) {
  const value = record(data)
  const source = record(value.result ?? data)
  const scope = record(source.scope)
  return {
    ...source,
    scope: {
      ...scope,
      contractorName: scope.contractorName ?? null,
    },
  }
}

function breakdownAdapter(data: unknown) {
  const value = record(data)
  const items = Array.isArray(value.items) ? value.items.map(fuelRatioAdapter) : []
  const total = fuelRatioAdapter(value.total)
  const fuel =
    typeof record(total).fuelLiters === "number" ? (record(total).fuelLiters as number) : 0
  return {
    total,
    byActivity: items
      .map((item) => {
        const row = record(item)
        const liters = typeof row.fuelLiters === "number" ? row.fuelLiters : 0
        return {
          activity: record(row.scope).activity,
          frActual: row.frActual,
          frBaseline: row.frBaseline,
          fuelLiters: liters,
          sharePct: fuel > 0 ? (liters / fuel) * 100 : 0,
        }
      })
      .filter((item) => typeof item.activity === "string"),
    byUnitType: [],
  }
}

function emissionAdapter(data: unknown) {
  const value = record(data)
  const total = record(value.total)
  const rawItems = value.items
  const items: unknown[] = Array.isArray(rawItems) ? rawItems : []
  const firstFactor = record(record(items[0]).factor)
  return {
    emissionKgCo2e: total.emissionKgCo2e ?? null,
    intensityKgPerBcm: total.intensityKgCo2ePerBcm ?? null,
    factorKgPerLiter: firstFactor.value ?? null,
    factorSourceNote: firstFactor.sourceNote ?? null,
    fuelLiters: total.fuelLiters ?? 0,
  }
}

function costAdapter(data: unknown) {
  const value = record(data)
  const total = record(value.total)
  const items: unknown[] = Array.isArray(value.items) ? value.items : []
  const price = record(record(items[0]).price)
  return {
    costIdr: total.costIdr ?? null,
    priceIdrPerLiter: price.value ?? null,
    priceEffectiveFrom: price.effectiveFrom ?? null,
    fuelLiters: total.fuelLiters ?? 0,
    warning:
      Array.isArray(value.findings) && value.findings.includes("PRICE_MISSING")
        ? "PRICE_MISSING"
        : null,
  }
}

function dashboardAdapter(data: unknown) {
  const value = record(data)
  const total = fuelRatioAdapter(value.total)
  const ranking = Array.isArray(value.ranking) ? value.ranking : []
  return {
    total,
    byActivity: [],
    contractors: ranking.map((item) => ({
      ...record(item),
      fuelLiters: null,
      productionBcm: null,
      openExceptions: null,
    })),
    trend: [],
    emissionKgCo2e: null,
    costIdr: null,
    openExceptions: record(value.total).findings ? 0 : 0,
    pendingReviewItems: 0,
    missingBatches: [],
  }
}

function claimAdapter(data: unknown, scope: AnalyticsScope, period: ApiPeriodParams) {
  const value = record(data)
  const quality = record(value.dataQuality)
  const coverage = record(quality.coverage)
  return {
    contractorId: scope.contractorId ?? "",
    contractorName: null,
    periodStart: period.from,
    periodEnd: period.to,
    productionBcm: value.productionActualBcm,
    fuelClaimedLiters: value.fuelClaimedLiters,
    fuelBaselineLiters: value.fuelBaselineLiters,
    varianceLiters: value.varianceLiters,
    variancePct: value.variancePct,
    varianceIdr: value.varianceIdr,
    attribution: value.attribution,
    dataQuality: {
      batchCoveragePct: typeof coverage.ratio === "number" ? coverage.ratio * 100 : 0,
      openExceptions: quality.openExceptions ?? 0,
      fcAboveHighCount: 0,
    },
  }
}

function insightAdapter(data: unknown) {
  const value = record(data)
  const content = record(value.content)
  const findings = value.findings ?? content.findings
  return {
    ...value,
    ...content,
    id: value.id,
    layer: value.layer,
    source: value.source ?? "deterministic_fallback",
    scopeRef: value.scopeRef ?? value.scope_ref,
    payloadHash: value.payloadHash ?? value.payload_hash,
    primaryLever: value.primaryLever ?? value.primary_lever ?? content.primary_lever,
    recommendedChecks:
      value.recommendedChecks ?? value.recommended_checks ?? content.recommended_checks ?? [],
    findings: Array.isArray(findings)
      ? findings.map((finding) => {
          const item = record(finding)
          return { ...item, lever: item.lever ?? "data_quality" }
        })
      : [],
    model: value.model ?? null,
    promptVersion: value.promptVersion ?? null,
    createdAt: value.createdAt ?? value.created_at ?? new Date().toISOString(),
  }
}
