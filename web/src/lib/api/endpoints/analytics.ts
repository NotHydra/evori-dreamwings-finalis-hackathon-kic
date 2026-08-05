import { z } from "zod"

import { apiFetch } from "../client"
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
  return apiFetch(
    { method: "GET", path: "/dashboard/summary", query: params(scope, period) },
    dashboardSummarySchema
  )
}

export function fuelRatio(scope: AnalyticsScope, period: ApiPeriodParams) {
  return apiFetch(
    { method: "GET", path: "/fuel-ratio", query: params(scope, period) },
    fuelRatioResultSchema
  )
}

export function breakdown(scope: AnalyticsScope, period: ApiPeriodParams) {
  return apiFetch(
    { method: "GET", path: "/fuel-ratio/breakdown", query: params(scope, period) },
    breakdownSchema
  )
}

export function deviation(scope: AnalyticsScope, period: ApiPeriodParams) {
  return apiFetch(
    { method: "GET", path: "/fuel-ratio/deviation", query: params(scope, period) },
    leverAttributionSchema
  )
}

export function emission(scope: AnalyticsScope, period: ApiPeriodParams) {
  return apiFetch(
    { method: "GET", path: "/emission", query: params(scope, period) },
    emissionSchema
  )
}

export function cost(scope: AnalyticsScope, period: ApiPeriodParams) {
  return apiFetch({ method: "GET", path: "/cost", query: params(scope, period) }, costSchema)
}

export function forecast(
  scope: AnalyticsScope,
  metric: "fuel_liters" | "emission_kg" | "cost_idr",
  horizonDays = 30
) {
  return apiFetch(
    {
      method: "GET",
      path: "/forecast",
      query: { contractorId: scope.contractorId ?? undefined, metric, horizonDays },
    },
    forecastSchema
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
  return apiFetch(
    { method: "GET", path: "/reports/fuel-claim", query: params(scope, period) },
    claimReportSchema
  )
}

export function insights(layer: string, scopeRef: string) {
  return apiFetch(
    { method: "GET", path: "/insights", query: { layer, scopeRef } },
    z.array(insightSchema)
  )
}

export function generateInsight(input: {
  layer: "batch" | "period" | "record"
  scopeRef: string
  force?: boolean
}) {
  return apiFetch({ method: "POST", path: "/insights/generate", body: input }, insightSchema)
}
