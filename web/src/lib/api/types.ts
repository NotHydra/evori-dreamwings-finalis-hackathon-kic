import { z } from "zod"

import {
  ACTIVITIES,
  BATCH_STATUSES,
  INGEST_SOURCES,
  METRICS,
  PERIOD_TYPES,
  REVIEW_DECISIONS,
  REVIEW_STATUSES,
  SEVERITIES,
  SHIFTS,
} from "@/lib/domain"

export const activitySchema = z.enum(ACTIVITIES)
export const shiftSchema = z.enum(SHIFTS)
export const severitySchema = z.enum(SEVERITIES)
export const batchStatusSchema = z.enum(BATCH_STATUSES)
export const ingestSourceSchema = z.enum(INGEST_SOURCES)
export const reviewStatusSchema = z.enum(REVIEW_STATUSES)
export const reviewDecisionSchema = z.enum(REVIEW_DECISIONS)
export const periodTypeSchema = z.enum(PERIOD_TYPES)
export const metricSchema = z.enum(METRICS)
export const confidenceSchema = z.enum(["high", "medium", "low"])

const numericSchema = z
  .union([z.number(), z.string()])
  .refine((value) => {
    const parsed = typeof value === "number" ? value : Number(value)
    return Number.isFinite(parsed)
  }, "Expected a finite number")
  .transform((value) => Number(value))

const nullableNumericSchema = z
  .union([z.number(), z.string(), z.null()])
  .refine(
    (value) => value === null || Number.isFinite(Number(value)),
    "Expected a finite number or null"
  )
  .transform((value) => (value === null ? null : Number(value)))

export const authUserSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.string(),
  role: z.enum(["admin", "operator"]),
})

export const authTokensSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresIn: z.number().int(),
  user: authUserSchema,
})

export const contractorSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  isActive: z.boolean(),
})

export const unitTypeSchema = z.object({
  id: z.string(),
  code: z.string(),
  displayName: z.string(),
  activity: activitySchema,
  itemClass: z.string(),
  payloadBcm: nullableNumericSchema,
  flowM3PerHr: nullableNumericSchema,
  isActive: z.boolean(),
})

export const unitAliasSchema = z.object({
  id: z.string(),
  unitTypeId: z.string(),
  rawName: z.string(),
  normalizedName: z.string(),
  createdBy: z.string().nullable(),
})

export const unitProfileSchema = z.object({
  id: z.string(),
  unitTypeId: z.string(),
  code: z.string(),
  pa: nullableNumericSchema,
  ua: nullableNumericSchema,
  flowM3PerHr: nullableNumericSchema,
  notes: z.string().nullable(),
})

export const unitTypeDetailSchema = unitTypeSchema.extend({
  aliases: z.array(unitAliasSchema),
  profiles: z.array(unitProfileSchema),
})

export const fuelRangeSchema = z.object({
  id: z.string(),
  unitTypeId: z.string(),
  unitTypeCode: z.string(),
  lowLPerHr: numericSchema,
  midLPerHr: numericSchema,
  highLPerHr: numericSchema,
  effectiveFrom: z.string(),
  effectiveTo: z.string().nullable(),
  sourceNote: z.string().nullable(),
  /** Reference data lists more than one Average for this type; an admin must settle it. */
  hasConflict: z.boolean(),
})

export const availabilitySchema = z.object({
  id: z.string(),
  activity: activitySchema,
  pa: numericSchema,
  ua: numericSchema,
  effectiveFrom: z.string(),
  effectiveTo: z.string().nullable(),
})

export const monthlyPlanSchema = z.object({
  id: z.string(),
  contractorId: z.string(),
  contractorName: z.string(),
  year: z.number().int(),
  month: z.number().int(),
  obTargetBcm: numericSchema,
  haulDistanceKm: numericSchema,
  units: z.array(z.object({ unitTypeId: z.string(), code: z.string(), plannedQty: numericSchema })),
})

export const monthlyPlanUnitSchema = z.object({
  id: z.string().optional(),
  monthlyPlanId: z.string().optional(),
  unitTypeId: z.string(),
  code: z.string().optional(),
  plannedQty: numericSchema,
})

export const productivitySchema = z.object({
  id: z.string(),
  unitTypeId: z.string(),
  bcmPerHour: numericSchema,
  effectiveFrom: z.string(),
  effectiveTo: z.string().nullable(),
})

export const productionTargetSchema = z.object({
  id: z.string(),
  year: z.number().int(),
  targetBcm: numericSchema,
})

export const fuelPriceSchema = z.object({
  id: z.string(),
  contractorId: z.string().nullable(),
  priceIdrPerLiter: numericSchema,
  effectiveFrom: z.string(),
  effectiveTo: z.string().nullable(),
  sourceNote: z.string().nullable(),
})

export const ingestExceptionSchema = z.object({
  id: z.union([z.number().int(), z.string()]),
  batchId: z.string(),
  code: z.string(),
  severity: severitySchema,
  field: z.string().nullable(),
  rawValue: z.string().nullable(),
  message: z.string(),
  rowNumber: z.number().int().nullable(),
  status: reviewStatusSchema,
  contractorName: z.string().nullable(),
  createdAt: z.string().optional(),
})

export const batchRowSchema = z.object({
  id: z.union([z.string(), z.number().int()]),
  rowNumber: z.number().int(),
  payload: z.record(z.string(), z.unknown()),
  normalizedPayload: z.record(z.string(), z.unknown()),
  factId: z.union([z.string(), z.number().int()]).nullable(),
  unitTypeId: z.string().nullable(),
  tsHour: z.string().nullable(),
  exceptionId: z.union([z.string(), z.number().int()]).nullable(),
  exceptionCode: z.string().nullable(),
  exceptionStatus: reviewStatusSchema.nullable(),
})

export const batchSchema = z.object({
  id: z.string(),
  contractorId: z.string(),
  contractorName: z.string().nullable(),
  businessDate: z.string(),
  shift: shiftSchema,
  source: ingestSourceSchema,
  status: batchStatusSchema,
  fileName: z.string().nullable(),
  rowCountTotal: z.number().int(),
  rowCountAccepted: z.number().int(),
  rowCountRejected: z.number().int(),
  supersedesId: z.string().nullable(),
  importedBy: z.string().nullable(),
  startedAt: z.string().optional(),
  completedAt: z.string().nullable(),
  exceptions: z.array(ingestExceptionSchema).optional(),
  postProcess: z
    .object({
      status: z.enum(["pending", "running", "retry", "complete", "failed"]),
      attempts: z.number().int(),
      nextRunAt: z.string().nullable(),
      completedAt: z.string().nullable(),
    })
    .nullable()
    .optional(),
})

/** A shift with no batch at all. Absence is itself a finding. */
export const missingBatchSchema = z.object({
  contractorId: z.string(),
  contractorName: z.string(),
  businessDate: z.string(),
  shift: shiftSchema,
})

export const reviewCandidateSchema = z.object({
  unitTypeId: z.string(),
  code: z.string(),
  score: z.number(),
  reason: z.string(),
})

export const reviewItemSchema = z.object({
  id: z.string(),
  rawName: z.string(),
  normalizedName: z.string(),
  occurrenceCount: z.number().int(),
  qtyAtStake: z.number().nullable(),
  contractors: z.array(z.string()),
  candidates: z.array(reviewCandidateSchema),
  status: reviewStatusSchema,
  createdAt: z.string(),
})

export const replayResultSchema = z.object({
  aliasId: z.string().nullable(),
  rowsReplayed: z.number().int(),
  batchesTouched: z.number().int(),
  factsCreated: z.number().int(),
  frResultsRecomputed: z.number().int(),
})

export const frScopeSchema = z.object({
  contractorId: z.string().nullable(),
  contractorName: z.string().nullable(),
  activity: activitySchema.nullable(),
  periodType: periodTypeSchema,
  periodStart: z.string(),
  periodEnd: z.string(),
})

export const fuelRatioResultSchema = z.object({
  scope: frScopeSchema,
  frActual: z.number().nullable(),
  frBaseline: z.number().nullable(),
  deviationPct: z.number().nullable(),
  fuelLiters: z.number(),
  productionBcm: z.number().nullable(),
  productionSource: z.enum(["hauling", "loading"]).nullable(),
  version: z.number().int(),
  warnings: z.array(z.string()).default([]),
})

export const activityBreakdownItemSchema = z.object({
  activity: activitySchema,
  frActual: z.number().nullable(),
  frBaseline: z.number().nullable(),
  fuelLiters: z.number(),
  sharePct: z.number().nullable(),
})

export const unitTypeBreakdownItemSchema = z.object({
  unitTypeId: z.string(),
  code: z.string(),
  activity: activitySchema,
  qtyUnits: z.number(),
  operatingHours: z.number(),
  fuelLiters: z.number(),
  productionBcm: z.number(),
  impliedLPerHr: z.number().nullable(),
  spoLowLPerHr: z.number().nullable(),
  spoMidLPerHr: z.number().nullable(),
  spoHighLPerHr: z.number().nullable(),
  /** Set when implied consumption falls outside the SPO range. A signal, not an error. */
  flag: z.enum(["FC_ABOVE_HIGH", "FC_BELOW_LOW"]).nullable(),
})

export const breakdownSchema = z.object({
  total: fuelRatioResultSchema,
  byActivity: z.array(activityBreakdownItemSchema),
  byUnitType: z.array(unitTypeBreakdownItemSchema),
})

export const leverContributionSchema = z.object({
  value: z.number(),
  meaning: z.string(),
})

export const leverAttributionSchema = z.object({
  method: z.string(),
  order: z.array(z.string()),
  population: leverContributionSchema,
  fuelRate: leverContributionSchema,
  productivity: leverContributionSchema,
  total: z.number(),
})

export const trendPointSchema = z.object({
  t: z.string(),
  frActual: z.number().nullable(),
  frBaseline: z.number().nullable(),
  fuelLiters: z.number().nullable(),
  productionBcm: z.number().nullable(),
})

export const contractorRankSchema = z.object({
  contractorId: z.string(),
  contractorName: z.string(),
  frActual: z.number().nullable(),
  frBaseline: z.number().nullable(),
  deviationPct: z.number().nullable(),
  fuelLiters: z.number().nullable(),
  productionBcm: z.number().nullable(),
  openExceptions: z.number().int().nullable(),
})

export const dashboardSummarySchema = z.object({
  total: fuelRatioResultSchema,
  byActivity: z.array(activityBreakdownItemSchema),
  contractors: z.array(contractorRankSchema),
  trend: z.array(trendPointSchema),
  emissionKgCo2e: z.number().nullable(),
  costIdr: z.number().nullable(),
  openExceptions: z.number().int().nullable(),
  pendingReviewItems: z.number().int(),
  missingBatches: z.array(missingBatchSchema),
})

export const emissionSchema = z.object({
  emissionKgCo2e: z.number().nullable(),
  intensityKgPerBcm: z.number().nullable(),
  factorKgPerLiter: z.number().nullable(),
  factorSourceNote: z.string().nullable(),
  fuelLiters: z.number().nullable(),
})

export const costSchema = z.object({
  costIdr: z.number().nullable(),
  priceIdrPerLiter: z.number().nullable(),
  priceEffectiveFrom: z.string().nullable(),
  fuelLiters: z.number().nullable(),
  warning: z.string().nullable(),
})

export const forecastPointSchema = z.object({
  t: z.string(),
  yhat: z.number(),
  lower: z.number(),
  upper: z.number(),
})

export const forecastSchema = z.object({
  metric: metricSchema,
  method: z.enum(["moving_average", "linear_regression", "holt_winters", "random_forest"]),
  params: z.record(z.string(), z.unknown()),
  quality: z.object({ mape: z.number(), rmse: z.number() }),
  fitFrom: z.string(),
  fitTo: z.string(),
  history: z.array(z.object({ t: z.string(), value: z.number() })),
  points: z.array(forecastPointSchema),
})

export const simulationResultSchema = z.object({
  frBaselineSimulated: z.number().nullable(),
  frBaselineCurrent: z.number().nullable(),
  deltaFr: z.number().nullable(),
  byActivity: z.array(
    z.object({
      activity: activitySchema,
      simulated: z.number().nullable(),
      current: z.number().nullable(),
    })
  ),
  haulerProductivityBcmPerHr: z.number().nullable(),
})

export const gapAssessmentSchema = z.object({
  targetBcm: z.number(),
  actualToDateBcm: z.number().nullable(),
  gapBcm: z.number().nullable(),
  elapsedHours: z.number(),
  remainingHours: z.number(),
  currentRateBcmPerHr: z.number().nullable(),
  requiredRateBcmPerHr: z.number().nullable(),
  onTrack: z.boolean().nullable(),
})

/**
 * Every field is required. An option missing any of them is not rendered, because it
 * cannot be audited.
 */
export const solutionOptionSchema = z.object({
  lever: z.enum([
    "add_haul_units",
    "reduce_haul_distance",
    "raise_utilisation",
    "restore_outlier_fuel_rates",
  ]),
  summary: z.string(),
  formula: z.string(),
  inputs: z.record(
    z.string(),
    z.object({ value: z.union([z.number(), z.string()]), unit: z.string(), source: z.string() })
  ),
  assumptions: z.array(z.string()).min(1),
  impact: z.object({
    productionBcm: z.number(),
    frLPerBcm: z.number(),
    costIdr: z.number(),
    emissionKgCo2e: z.number(),
  }),
  sideEffects: z.array(z.string()).default([]),
  confidence: confidenceSchema,
})

export const gapSolverSchema = z.object({
  gap: gapAssessmentSchema,
  options: z.array(solutionOptionSchema),
})

export const claimReportSchema = z.object({
  contractorId: z.string(),
  contractorName: z.string().nullable(),
  periodStart: z.string(),
  periodEnd: z.string(),
  productionBcm: z.number().nullable(),
  fuelClaimedLiters: z.number().nullable(),
  fuelBaselineLiters: z.number().nullable(),
  varianceLiters: z.number().nullable(),
  variancePct: z.number().nullable(),
  varianceIdr: z.number().nullable(),
  attribution: leverAttributionSchema.nullable(),
  dataQuality: z.object({
    batchCoveragePct: z.number().nullable(),
    openExceptions: z.number().int().nullable(),
    fcAboveHighCount: z.number().int().nullable(),
  }),
})

export const insightSchema = z.object({
  id: z.string(),
  layer: z.enum(["batch", "period", "record"]),
  source: z.enum(["fresh", "cached", "deterministic_fallback"]),
  headline: z.string(),
  diagnosis: z.string(),
  primaryLever: z.enum(["productivity", "population", "fuel_rate", "data_quality"]),
  findings: z.array(
    z.object({
      observation: z.string(),
      lever: z.string(),
      severity: severitySchema,
      cites: z.array(z.string()),
    })
  ),
  recommendedChecks: z.array(z.string()),
  confidence: confidenceSchema,
  caveats: z.array(z.string()),
  model: z.string().nullable().optional(),
  promptVersion: z.string().nullable().optional(),
  createdAt: z.string(),
})

export const notificationSchema = z.object({
  id: z.string(),
  type: z.string(),
  severity: severitySchema,
  title: z.string(),
  body: z.string().nullable(),
  entityType: z.string().nullable(),
  entityId: z.string().nullable(),
  readAt: z.string().nullable(),
  createdAt: z.string(),
})

export const userSchema = z.object({
  id: z.string(),
  email: z.string(),
  fullName: z.string(),
  role: z.enum(["admin", "operator"]),
  isActive: z.boolean(),
  lastLoginAt: z.string().nullable(),
})

export const apiTokenSchema = z.object({
  id: z.string(),
  contractorId: z.string(),
  contractorName: z.string(),
  name: z.string(),
  lastUsedAt: z.string().nullable(),
  revokedAt: z.string().nullable(),
  createdAt: z.string(),
})

export const appSettingSchema = z.object({
  key: z.string(),
  value: z.union([z.string(), z.number(), z.boolean()]),
  sourceNote: z.string().nullable(),
  effectiveFrom: z.string(),
})

export const auditEventSchema = z.object({
  id: z.union([z.string(), z.number().int()]),
  actorUserId: z.string().nullable(),
  actorTokenId: z.string().nullable(),
  action: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  beforeState: z.record(z.string(), z.unknown()).nullable(),
  afterState: z.record(z.string(), z.unknown()).nullable(),
  context: z.record(z.string(), z.unknown()).nullable(),
  occurredAt: z.string(),
})

export type AuthUser = z.infer<typeof authUserSchema>
export type AuthTokens = z.infer<typeof authTokensSchema>
export type Contractor = z.infer<typeof contractorSchema>
export type UnitType = z.infer<typeof unitTypeSchema>
export type UnitTypeDetail = z.infer<typeof unitTypeDetailSchema>
export type UnitAlias = z.infer<typeof unitAliasSchema>
export type UnitProfile = z.infer<typeof unitProfileSchema>
export type FuelRange = z.infer<typeof fuelRangeSchema>
export type Availability = z.infer<typeof availabilitySchema>
export type MonthlyPlan = z.infer<typeof monthlyPlanSchema>
export type FuelPrice = z.infer<typeof fuelPriceSchema>
export type MonthlyPlanUnit = z.infer<typeof monthlyPlanUnitSchema>
export type Productivity = z.infer<typeof productivitySchema>
export type ProductionTarget = z.infer<typeof productionTargetSchema>
export type Batch = z.infer<typeof batchSchema>
export type MissingBatch = z.infer<typeof missingBatchSchema>
export type IngestException = z.infer<typeof ingestExceptionSchema>
export type BatchRow = z.infer<typeof batchRowSchema>
export type ReviewItem = z.infer<typeof reviewItemSchema>
export type ReviewCandidate = z.infer<typeof reviewCandidateSchema>
export type ReplayResult = z.infer<typeof replayResultSchema>
export type FuelRatioResult = z.infer<typeof fuelRatioResultSchema>
export type ActivityBreakdownItem = z.infer<typeof activityBreakdownItemSchema>
export type UnitTypeBreakdownItem = z.infer<typeof unitTypeBreakdownItemSchema>
export type Breakdown = z.infer<typeof breakdownSchema>
export type LeverAttribution = z.infer<typeof leverAttributionSchema>
export type TrendPoint = z.infer<typeof trendPointSchema>
export type ContractorRank = z.infer<typeof contractorRankSchema>
export type DashboardSummary = z.infer<typeof dashboardSummarySchema>
export type Emission = z.infer<typeof emissionSchema>
export type Cost = z.infer<typeof costSchema>
export type Forecast = z.infer<typeof forecastSchema>
export type ForecastPoint = z.infer<typeof forecastPointSchema>
export type SimulationResult = z.infer<typeof simulationResultSchema>
export type GapAssessment = z.infer<typeof gapAssessmentSchema>
export type SolutionOption = z.infer<typeof solutionOptionSchema>
export type GapSolver = z.infer<typeof gapSolverSchema>
export type ClaimReport = z.infer<typeof claimReportSchema>
export type Insight = z.infer<typeof insightSchema>
export type Notification = z.infer<typeof notificationSchema>
export type User = z.infer<typeof userSchema>
export type ApiToken = z.infer<typeof apiTokenSchema>
export type AppSetting = z.infer<typeof appSettingSchema>
export type AuditEvent = z.infer<typeof auditEventSchema>
