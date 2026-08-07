import { z } from "zod"

import { apiFetch, apiFetchMapped, ContractError, isMockMode } from "../client"
import {
  apiTokenSchema,
  appSettingSchema,
  auditEventSchema,
  availabilitySchema,
  contractorSchema,
  fuelPriceSchema,
  fuelRangeSchema,
  monthlyPlanSchema,
  monthlyPlanUnitSchema,
  notificationSchema,
  productionTargetSchema,
  productivitySchema,
  unitAliasSchema,
  unitProfileSchema,
  unitTypeDetailSchema,
  unitTypeSchema,
  userSchema,
} from "../types"

export interface ContractorInput {
  code: string
  name: string
  isActive?: boolean
}

export interface ContractorUpdate {
  name?: string
  isActive?: boolean
}

export interface FuelRangeInput {
  unitTypeId: string
  lowLPerHr: number
  midLPerHr: number
  highLPerHr: number
  effectiveFrom: string
  sourceNote?: string
}

export interface AvailabilityInput {
  activity: string
  pa: number
  ua: number
  effectiveFrom: string
}

export interface ProductivityInput {
  unitTypeId: string
  bcmPerHour: number
  effectiveFrom: string
}

export interface PlanUnitInput {
  unitTypeId: string
  plannedQty: number
}

export interface MonthlyPlanInput {
  contractorId: string
  year: number
  month: number
  obTargetBcm: number
  haulDistanceKm: number
  units?: PlanUnitInput[]
}

export interface ProductionTargetInput {
  year: number
  targetBcm: number
}

export interface FuelPriceInput {
  contractorId?: string
  priceIdrPerLiter: number
  effectiveFrom: string
  sourceNote?: string
}

export interface SettingInput {
  key: string
  value: unknown
  effectiveFrom?: string
  sourceNote?: string
}

export interface UserInput {
  email: string
  password: string
  fullName: string
  role: "admin" | "operator"
}

export interface UserUpdate {
  email?: string
  password?: string
  fullName?: string
  role?: "admin" | "operator"
  isActive?: boolean
}

export function listContractors(filters: { page?: number; pageSize?: number; sort?: string } = {}) {
  return apiFetch(
    { method: "GET", path: "/contractors", query: filters },
    z.array(contractorSchema)
  )
}

export function getContractor(id: string) {
  return apiFetch({ method: "GET", path: `/contractors/${id}` }, contractorSchema)
}

export function createContractor(input: ContractorInput) {
  return apiFetch({ method: "POST", path: "/contractors", body: input }, contractorSchema)
}

export function updateContractor(id: string, input: ContractorUpdate) {
  return apiFetch({ method: "PATCH", path: `/contractors/${id}`, body: input }, contractorSchema)
}

export function listUnitTypes(
  filters: {
    activity?: string | null
    search?: string | null
    page?: number
    pageSize?: number
    sort?: string
  } = {}
) {
  const request = {
    method: "GET" as const,
    path: "/unit-types",
    query: {
      activity: filters.activity ?? undefined,
      search: filters.search ?? undefined,
      page: filters.page,
      pageSize: filters.pageSize,
      sort: filters.sort,
    },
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

export function getUnitType(id: string) {
  return apiFetch({ method: "GET", path: `/unit-types/${id}` }, unitTypeDetailSchema)
}

export function createUnitType(input: Record<string, unknown>) {
  return apiFetch({ method: "POST", path: "/unit-types", body: input }, unitTypeSchema)
}

export function updateUnitType(id: string, input: Record<string, unknown>) {
  return apiFetch({ method: "PATCH", path: `/unit-types/${id}`, body: input }, unitTypeSchema)
}

export function listUnitTypeAliases(id: string) {
  return apiFetch({ method: "GET", path: `/unit-types/${id}/aliases` }, z.array(unitAliasSchema))
}

export function createUnitTypeAlias(id: string, rawName: string) {
  return apiFetch(
    { method: "POST", path: `/unit-types/${id}/aliases`, body: { rawName } },
    unitAliasSchema
  )
}

export function listUnitTypeProfiles(id: string) {
  return apiFetch({ method: "GET", path: `/unit-types/${id}/profiles` }, z.array(unitProfileSchema))
}

export function createUnitTypeProfile(id: string, input: Record<string, unknown>) {
  return apiFetch(
    { method: "POST", path: `/unit-types/${id}/profiles`, body: input },
    unitProfileSchema
  )
}

export function deleteAlias(id: string) {
  return apiFetch({ method: "DELETE", path: `/aliases/${id}` }, z.null())
}

export function listAliases(filters: { page?: number; pageSize?: number; sort?: string } = {}) {
  return apiFetch({ method: "GET", path: "/aliases", query: filters }, z.array(unitAliasSchema))
}

export function listUnitProfiles(
  filters: { page?: number; pageSize?: number; sort?: string } = {}
) {
  const request = { method: "GET" as const, path: "/unit-profiles", query: filters }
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

export function listFuelRanges(
  filters: { page?: number; pageSize?: number; sort?: string; search?: string | null } = {}
) {
  const request = {
    method: "GET" as const,
    path: "/spo/fuel-ranges",
    query: {
      page: filters.page,
      pageSize: filters.pageSize,
      sort: filters.sort,
      search: filters.search ?? undefined,
    },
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

export function putFuelRange(input: FuelRangeInput) {
  return apiFetch({ method: "PUT", path: "/spo/fuel-ranges", body: input }, fuelRangeSchema)
}

export function listAvailability(
  filters: { page?: number; pageSize?: number; sort?: string } = {}
) {
  return apiFetch(
    { method: "GET", path: "/spo/availability", query: filters },
    z.array(availabilitySchema)
  )
}

export function putAvailability(input: AvailabilityInput) {
  return apiFetch({ method: "PUT", path: "/spo/availability", body: input }, availabilitySchema)
}

export function listProductivity(
  filters: { page?: number; pageSize?: number; sort?: string } = {}
) {
  return apiFetch(
    { method: "GET", path: "/spo/productivity", query: filters },
    z.array(productivitySchema)
  )
}

export function putProductivity(input: ProductivityInput) {
  return apiFetch({ method: "PUT", path: "/spo/productivity", body: input }, productivitySchema)
}

export function listMonthlyPlans(
  filters: { contractorId?: string | null; page?: number; pageSize?: number; sort?: string } = {}
) {
  return apiFetch(
    {
      method: "GET",
      path: "/plans/monthly",
      query: {
        contractorId: filters.contractorId ?? undefined,
        page: filters.page,
        pageSize: filters.pageSize,
        sort: filters.sort,
      },
    },
    z.array(monthlyPlanSchema)
  )
}

export function getMonthlyPlan(id: string) {
  return apiFetch({ method: "GET", path: `/plans/monthly/${id}` }, monthlyPlanSchema)
}

export function createMonthlyPlan(input: MonthlyPlanInput) {
  return apiFetch({ method: "POST", path: "/plans/monthly", body: input }, monthlyPlanSchema)
}

export function updateMonthlyPlan(id: string, input: Partial<MonthlyPlanInput>) {
  return apiFetch({ method: "PUT", path: `/plans/monthly/${id}`, body: input }, monthlyPlanSchema)
}

export function listMonthlyPlanUnits(
  id: string,
  filters: { page?: number; pageSize?: number; sort?: string } = {}
) {
  return apiFetch(
    { method: "GET", path: `/plans/monthly/${id}/units`, query: filters },
    z.array(monthlyPlanUnitSchema)
  )
}

export function replaceMonthlyPlanUnits(id: string, input: PlanUnitInput[]) {
  return apiFetch(
    { method: "PUT", path: `/plans/monthly/${id}/units`, body: input },
    z.array(monthlyPlanUnitSchema)
  )
}

export function listProductionTargets(
  filters: { page?: number; pageSize?: number; sort?: string } = {}
) {
  return apiFetch(
    { method: "GET", path: "/production-targets", query: filters },
    z.array(productionTargetSchema)
  )
}

export function putProductionTarget(input: ProductionTargetInput) {
  return apiFetch(
    { method: "PUT", path: "/production-targets", body: input },
    productionTargetSchema
  )
}

export function listFuelPrices(filters: { page?: number; pageSize?: number; sort?: string } = {}) {
  return apiFetch({ method: "GET", path: "/fuel-prices", query: filters }, z.array(fuelPriceSchema))
}

export function addFuelPrice(input: FuelPriceInput) {
  return apiFetch({ method: "POST", path: "/fuel-prices", body: input }, fuelPriceSchema)
}

export function listSettings(filters: { page?: number; pageSize?: number; sort?: string } = {}) {
  return apiFetch({ method: "GET", path: "/settings", query: filters }, z.array(appSettingSchema))
}

export function putSetting(input: SettingInput) {
  return apiFetch({ method: "PUT", path: "/settings", body: input }, appSettingSchema)
}

export function listUsers(filters: { page?: number; pageSize?: number; sort?: string } = {}) {
  return apiFetch({ method: "GET", path: "/users", query: filters }, z.array(userSchema))
}

export function createUser(input: UserInput) {
  return apiFetch({ method: "POST", path: "/users", body: input }, userSchema)
}

export function updateUser(id: string, input: UserUpdate) {
  return apiFetch({ method: "PATCH", path: `/users/${id}`, body: input }, userSchema)
}

export function listAuditEvents(
  filters: {
    page?: number
    pageSize?: number
    entityType?: string
    entityId?: string
    actorUserId?: string
    from?: string
    to?: string
    sort?: string
  } = {}
) {
  return apiFetch(
    { method: "GET", path: "/audit-events", query: filters },
    z.array(auditEventSchema)
  )
}

export function recordExport(input: {
  format: "csv" | "xlsx" | "pdf"
  scope: string
  period: string
  denominator: number | null
  coverage: number | null
  provisional: boolean
  versions: string[]
}) {
  return apiFetch(
    { method: "POST", path: "/audit-events/export", body: input },
    z.object({ recorded: z.boolean() })
  )
}

export function listApiTokens(filters: { page?: number; pageSize?: number; sort?: string } = {}) {
  const request = { method: "GET" as const, path: "/api-tokens", query: filters }
  return isMockMode()
    ? apiFetch(request, z.array(apiTokenSchema))
    : apiFetchMapped(request, z.array(apiTokenSchema), (data) => {
        return itemsOf(data)
      })
}

export function issueApiToken(input: { contractorId: string; name: string }) {
  return apiFetch(
    { method: "POST", path: "/api-tokens", body: input },
    z.object({ token: z.string() }).passthrough()
  )
}

export function revokeApiToken(id: string) {
  return apiFetch({ method: "DELETE", path: `/api-tokens/${id}` }, z.null())
}

export function listNotifications(
  filters: { page?: number; pageSize?: number; unreadOnly?: boolean; sort?: string } = {}
) {
  const request = { method: "GET" as const, path: "/notifications", query: filters }
  return isMockMode()
    ? apiFetch(request, z.array(notificationSchema))
    : apiFetchMapped(request, z.array(notificationSchema), (data) => {
        return itemsOf(data)
      })
}

function itemsOf(data: unknown): unknown[] {
  if (!Array.isArray(data)) throw new ContractError("list", ["data: expected an array"])
  return data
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
