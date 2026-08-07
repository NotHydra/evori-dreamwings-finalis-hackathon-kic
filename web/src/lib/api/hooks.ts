import { useQuery } from "@tanstack/react-query"

import type { PeriodSelection } from "@/lib/period"

import * as analyticsApi from "./endpoints/analytics"
import * as ingestApi from "./endpoints/ingest"
import * as referenceApi from "./endpoints/reference"
import { toApiPeriod } from "./period"
import { queryKeys, type Scope } from "./query"

export interface ScopedPeriod {
  scope: Scope
  selection: PeriodSelection
}

export function useDashboardSummary({ scope, selection }: ScopedPeriod) {
  const period = toApiPeriod(selection)
  return useQuery({
    queryKey: queryKeys.dashboard({ ...period, ...scope }),
    queryFn: () => analyticsApi.dashboardSummary(scope, period),
  })
}

export function useFuelRatio({ scope, selection }: ScopedPeriod) {
  const period = toApiPeriod(selection)
  return useQuery({
    queryKey: queryKeys.fuelRatio(scope, period),
    queryFn: () => analyticsApi.fuelRatio(scope, period),
  })
}

export function useBreakdown({ scope, selection }: ScopedPeriod) {
  const period = toApiPeriod(selection)
  return useQuery({
    queryKey: queryKeys.breakdown(scope, period),
    queryFn: () => analyticsApi.breakdown(scope, period),
  })
}

export function useDeviation({ scope, selection }: ScopedPeriod) {
  const period = toApiPeriod(selection)
  return useQuery({
    queryKey: queryKeys.deviation(scope, period),
    queryFn: () => analyticsApi.deviation(scope, period),
  })
}

export function useEmission({ scope, selection }: ScopedPeriod) {
  const period = toApiPeriod(selection)
  return useQuery({
    queryKey: queryKeys.emission(scope, period),
    queryFn: () => analyticsApi.emission(scope, period),
  })
}

export function useCost({ scope, selection }: ScopedPeriod) {
  const period = toApiPeriod(selection)
  return useQuery({
    queryKey: queryKeys.cost(scope, period),
    queryFn: () => analyticsApi.cost(scope, period),
  })
}

export function useForecast(
  scope: Scope,
  metric: "fuel_liters" | "emission_kg" | "cost_idr",
  horizonDays = 30,
  method: "classic" | "ml" = "classic"
) {
  return useQuery({
    queryKey: queryKeys.forecast(scope, metric, horizonDays, method),
    queryFn: () => analyticsApi.forecast(scope, metric, horizonDays, method),
  })
}

export function useGapSolver(scope: Scope, targetPeriod: string) {
  return useQuery({
    queryKey: queryKeys.gapSolver(scope, targetPeriod),
    queryFn: () => analyticsApi.gapSolver(scope, targetPeriod),
  })
}

export function useClaimReport({ scope, selection }: ScopedPeriod, enabled = true) {
  const period = toApiPeriod(selection)
  return useQuery({
    queryKey: queryKeys.claimReport(scope, period),
    queryFn: () => analyticsApi.claimReport(scope, period),
    enabled,
  })
}

export function useInsights(layer: string, scopeRef: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.insights(layer, scopeRef),
    queryFn: () => analyticsApi.insights(layer, scopeRef),
    enabled,
  })
}

export function useBatches(filters: ingestApi.BatchFilters = {}) {
  return useQuery({
    queryKey: queryKeys.batches(filters as Record<string, unknown>),
    queryFn: () => ingestApi.listBatches(filters),
  })
}

export function useBatch(id: string | null) {
  return useQuery({
    queryKey: queryKeys.batch(id ?? ""),
    queryFn: () => ingestApi.getBatch(id ?? ""),
    enabled: Boolean(id),
  })
}

export function useBatchRows(
  id: string | null,
  filters: { page?: number; pageSize?: number; sort?: string } = {}
) {
  return useQuery({
    queryKey: ["batch-rows", id, filters],
    queryFn: () => ingestApi.listBatchRows(id ?? "", filters),
    enabled: Boolean(id),
  })
}

export function useExceptions(filters: ingestApi.ExceptionFilters = {}) {
  return useQuery({
    queryKey: queryKeys.exceptions(filters as Record<string, unknown>),
    queryFn: () => ingestApi.listExceptions(filters),
  })
}

export function useReviewItems(
  filters: { status?: string | null; page?: number; pageSize?: number; sort?: string } = {}
) {
  return useQuery({
    queryKey: queryKeys.reviewItems(filters as Record<string, unknown>),
    queryFn: () => ingestApi.listReviewItems(filters),
  })
}

export function useContractors() {
  return useQuery({
    queryKey: queryKeys.contractors(),
    queryFn: () => referenceApi.listContractors(),
    staleTime: 5 * 60_000,
  })
}

export function useUnitTypes(
  filters: {
    activity?: string | null
    search?: string | null
    page?: number
    pageSize?: number
    sort?: string
  } = {}
) {
  return useQuery({
    queryKey: queryKeys.unitTypes(filters as Record<string, unknown>),
    queryFn: () => referenceApi.listUnitTypes(filters),
    staleTime: 5 * 60_000,
  })
}

export function useAliases(filters: { page?: number; pageSize?: number; sort?: string } = {}) {
  return useQuery({
    queryKey: ["aliases", filters],
    queryFn: () => referenceApi.listAliases(filters),
  })
}

export function useUnitProfiles(filters: { page?: number; pageSize?: number; sort?: string } = {}) {
  return useQuery({
    queryKey: ["unit-profiles", filters],
    queryFn: () => referenceApi.listUnitProfiles(filters),
  })
}

export function useFuelRanges(
  filters: { page?: number; pageSize?: number; sort?: string; search?: string | null } = {}
) {
  return useQuery({
    queryKey: queryKeys.fuelRanges(filters),
    queryFn: () => referenceApi.listFuelRanges(filters),
  })
}

export function useAvailability(filters: { page?: number; pageSize?: number; sort?: string } = {}) {
  return useQuery({
    queryKey: ["availability", filters],
    queryFn: () => referenceApi.listAvailability(filters),
  })
}

export function useMonthlyPlans(
  filters: { contractorId?: string | null; page?: number; pageSize?: number; sort?: string } = {}
) {
  return useQuery({
    queryKey: queryKeys.monthlyPlans(filters as Record<string, unknown>),
    queryFn: () => referenceApi.listMonthlyPlans(filters),
  })
}

export function useFuelPrices(filters: { page?: number; pageSize?: number; sort?: string } = {}) {
  return useQuery({
    queryKey: ["fuel-prices", filters],
    queryFn: () => referenceApi.listFuelPrices(filters),
  })
}

export function useSettings(filters: { page?: number; pageSize?: number; sort?: string } = {}) {
  return useQuery({
    queryKey: ["settings", filters],
    queryFn: () => referenceApi.listSettings(filters),
  })
}

export function useUsers(filters: { page?: number; pageSize?: number; sort?: string } = {}) {
  return useQuery({ queryKey: ["users", filters], queryFn: () => referenceApi.listUsers(filters) })
}

export function useApiTokens(filters: { page?: number; pageSize?: number; sort?: string } = {}) {
  return useQuery({
    queryKey: ["api-tokens", filters],
    queryFn: () => referenceApi.listApiTokens(filters),
  })
}

export function useNotifications(
  filters: { page?: number; pageSize?: number; unreadOnly?: boolean; sort?: string } = {}
) {
  return useQuery({
    queryKey: ["notifications", filters],
    queryFn: () => referenceApi.listNotifications(filters),
  })
}
