import { z } from "zod"

import { apiFetch } from "../client"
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
  return apiFetch(
    {
      method: "GET",
      path: "/unit-types",
      query: { activity: filters.activity ?? undefined, page: filters.page, pageSize: 200 },
    },
    z.array(unitTypeSchema)
  )
}

export function listAliases() {
  return apiFetch({ method: "GET", path: "/aliases" }, z.array(unitAliasSchema))
}

export function listUnitProfiles() {
  return apiFetch({ method: "GET", path: "/unit-profiles" }, z.array(unitProfileSchema))
}

export function listFuelRanges(filters: { page?: number } = {}) {
  return apiFetch(
    { method: "GET", path: "/spo/fuel-ranges", query: { page: filters.page, pageSize: 200 } },
    z.array(fuelRangeSchema)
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
  return apiFetch({ method: "GET", path: "/api-tokens" }, z.array(apiTokenSchema))
}

export function listNotifications() {
  return apiFetch({ method: "GET", path: "/notifications" }, z.array(notificationSchema))
}

export function markNotificationRead(id: string) {
  return apiFetch(
    { method: "POST", path: `/notifications/${id}/read` },
    z.object({ ok: z.boolean() })
  )
}
