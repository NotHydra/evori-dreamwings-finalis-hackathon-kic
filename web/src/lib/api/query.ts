import { QueryClient } from "@tanstack/react-query"

import { ApiError, ContractError } from "./client"
import type { ApiPeriodParams } from "./period"

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          // A contract mismatch or a rejected request will not fix itself by asking again.
          if (error instanceof ContractError) return false
          if (error instanceof ApiError && error.status < 500) return false
          return failureCount < 2
        },
      },
    },
  })
}

export interface Scope {
  contractorId?: string | null
  activity?: string | null
}

export const queryKeys = {
  auth: () => ["auth", "me"] as const,
  contractors: () => ["contractors"] as const,
  dashboard: (period: ApiPeriodParams) => ["dashboard", "summary", period] as const,
  fuelRatio: (scope: Scope, period: ApiPeriodParams) => ["fuel-ratio", scope, period] as const,
  breakdown: (scope: Scope, period: ApiPeriodParams) =>
    ["fuel-ratio", "breakdown", scope, period] as const,
  deviation: (scope: Scope, period: ApiPeriodParams) =>
    ["fuel-ratio", "deviation", scope, period] as const,
  batches: (filters: Record<string, unknown>) => ["batches", filters] as const,
  batch: (id: string) => ["batches", id] as const,
  exceptions: (filters: Record<string, unknown>) => ["exceptions", filters] as const,
  reviewItems: (filters: Record<string, unknown>) => ["review-items", filters] as const,
  forecast: (scope: Scope, metric: string, horizonDays: number, method: string) =>
    ["forecast", scope, metric, horizonDays, method] as const,
  emission: (scope: Scope, period: ApiPeriodParams) => ["emission", scope, period] as const,
  cost: (scope: Scope, period: ApiPeriodParams) => ["cost", scope, period] as const,
  gapSolver: (scope: Scope, targetPeriod: string) => ["gap-solver", scope, targetPeriod] as const,
  claimReport: (scope: Scope, period: ApiPeriodParams) =>
    ["reports", "claim", scope, period] as const,
  insights: (layer: string, scopeRef: string) => ["insights", layer, scopeRef] as const,
  notifications: () => ["notifications"] as const,
  unitTypes: (filters: Record<string, unknown>) => ["unit-types", filters] as const,
  fuelRanges: (filters: Record<string, unknown>) => ["spo", "fuel-ranges", filters] as const,
  availability: () => ["spo", "availability"] as const,
  monthlyPlans: (filters: Record<string, unknown>) => ["plans", "monthly", filters] as const,
  fuelPrices: () => ["fuel-prices"] as const,
  settings: () => ["settings"] as const,
  users: () => ["users"] as const,
  apiTokens: () => ["api-tokens"] as const,
}
