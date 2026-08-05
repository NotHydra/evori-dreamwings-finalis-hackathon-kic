import { z } from "zod"

import { apiFetch, apiFetchMapped, isMockMode } from "../client"
import {
  apiTokenSchema,
  appSettingSchema,
  availabilitySchema,
  contractorSchema,
  fuelPriceSchema,
  fuelRangeSchema,
  monthlyPlanSchema,
  notificationSchema,
  unitAliasSchema,
  unitProfileSchema,
  unitTypeSchema,
  userSchema,
} from "../types"

export function listContractors() {
  return apiFetch({ method: "GET", path: "/contractors" }, z.array(contractorSchema))
}

export function listUnitTypes(filters: { activity?: string | null; page?: number } = {}) {
  const request = {
    method: "GET" as const,
    path: "/unit-types",
    query: { activity: filters.activity ?? undefined, page: filters.page, pageSize: 200 },
  }
  return isMockMode()
    ? apiFetch(request, z.array(unitTypeSchema))
    : apiFetchMapped(request, z.array(unitTypeSchema), (data) => {
        return itemsOf(data).map((item) => {
          if (typeof item !== "object" || item === null) return item
          const unit = item as Record<string, unknown>
          return {
            ...unit,
            payloadBcm: numberOrNull(unit.payloadBcm),
            flowM3PerHr: numberOrNull(unit.flowM3PerHr),
          }
        })
      })
}

export function listAliases() {
  return apiFetch({ method: "GET", path: "/aliases" }, z.array(unitAliasSchema))
}

export function listUnitProfiles() {
  const request = { method: "GET" as const, path: "/unit-profiles" }
  return isMockMode()
    ? apiFetch(request, z.array(unitProfileSchema))
    : apiFetchMapped(request, z.array(unitProfileSchema), (data) =>
        itemsOf(data).map((item) => {
          if (typeof item !== "object" || item === null) return item
          const profile = item as Record<string, unknown>
          return {
            ...profile,
            pa: numberOrNull(profile.pa),
            ua: numberOrNull(profile.ua),
            flowM3PerHr: numberOrNull(profile.flowM3PerHr),
          }
        })
      )
}

export function listFuelRanges(filters: { page?: number } = {}) {
  const request = {
    method: "GET" as const,
    path: "/spo/fuel-ranges",
    query: { page: filters.page, pageSize: 200 },
  }
  return isMockMode()
    ? apiFetch(request, z.array(fuelRangeSchema))
    : apiFetchMapped(request, z.array(fuelRangeSchema), (data) =>
        itemsOf(data).map((item) => {
          if (typeof item !== "object" || item === null) return item
          const range = item as Record<string, unknown>
          return {
            ...range,
            lowLPerHr: Number(range.lowLPerHr),
            midLPerHr: Number(range.midLPerHr),
            highLPerHr: Number(range.highLPerHr),
          }
        })
      )
}

export function listAvailability() {
  return apiFetch({ method: "GET", path: "/spo/availability" }, z.array(availabilitySchema))
}

export function listMonthlyPlans(filters: { contractorId?: string | null } = {}) {
  return apiFetch(
    {
      method: "GET",
      path: "/plans/monthly",
      query: { contractorId: filters.contractorId ?? undefined, pageSize: 200 },
    },
    z.array(monthlyPlanSchema)
  )
}

export function listFuelPrices() {
  return apiFetch({ method: "GET", path: "/fuel-prices" }, z.array(fuelPriceSchema))
}

export function listSettings() {
  return apiFetch({ method: "GET", path: "/settings" }, z.array(appSettingSchema))
}

export function listUsers() {
  return apiFetch({ method: "GET", path: "/users" }, z.array(userSchema))
}

export function listApiTokens() {
  const request = { method: "GET" as const, path: "/api-tokens" }
  return isMockMode()
    ? apiFetch(request, z.array(apiTokenSchema))
    : apiFetchMapped(request, z.array(apiTokenSchema), (data) => {
        return itemsOf(data)
      })
}

export function listNotifications() {
  const request = { method: "GET" as const, path: "/notifications" }
  return isMockMode()
    ? apiFetch(request, z.array(notificationSchema))
    : apiFetchMapped(request, z.array(notificationSchema), (data) => {
        return itemsOf(data)
      })
}

function itemsOf(data: unknown): unknown[] {
  if (Array.isArray(data)) return data
  if (typeof data !== "object" || data === null) return []
  const items = (data as { items?: unknown }).items
  return Array.isArray(items) ? items : []
}

function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null
  const result = Number(value)
  return Number.isFinite(result) ? result : null
}

export function markNotificationRead(id: string) {
  return apiFetch(
    { method: "POST", path: `/notifications/${id}/read` },
    z.union([z.object({ ok: z.boolean() }), notificationSchema])
  )
}
