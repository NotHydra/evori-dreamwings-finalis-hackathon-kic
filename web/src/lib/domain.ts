export const ACTIVITIES = ["loading", "hauling", "supporting", "dewatering"] as const
export const INGEST_SOURCES = ["excel_import", "manual", "api_fms"] as const
export const BATCH_STATUSES = [
  "uploaded",
  "parsing",
  "validating",
  "needs_review",
  "accepted",
  "rejected",
  "superseded",
] as const
export const SHIFTS = ["1", "2"] as const
export const SEVERITIES = ["info", "warning", "critical"] as const
export const REVIEW_STATUSES = ["pending", "resolved", "dismissed"] as const
export const REVIEW_DECISIONS = ["merge", "create", "split", "dismiss"] as const
export const PERIOD_TYPES = ["hour", "shift", "day", "month", "year"] as const
export const SCOPE_TYPES = ["global", "contractor", "contractor_activity", "activity"] as const
export const METRICS = ["fuel_liters", "emission_kg", "cost_idr", "production_bcm"] as const
export const LEVERS = ["productivity", "population", "fuel_rate", "data_quality"] as const

export type Activity = (typeof ACTIVITIES)[number]
export type IngestSource = (typeof INGEST_SOURCES)[number]
export type BatchStatus = (typeof BATCH_STATUSES)[number]
export type Shift = (typeof SHIFTS)[number]
export type Severity = (typeof SEVERITIES)[number]
export type ReviewStatus = (typeof REVIEW_STATUSES)[number]
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number]
export type PeriodType = (typeof PERIOD_TYPES)[number]
export type ScopeType = (typeof SCOPE_TYPES)[number]
export type Metric = (typeof METRICS)[number]
export type Lever = (typeof LEVERS)[number]

/** Where a displayed figure came from. Never let a number reach a screen unlabelled. */
export const PROVENANCE_KINDS = [
  "measured",
  "derived",
  "baseline",
  "forecast",
  "simulated",
  "llm",
] as const

export type ProvenanceKind = (typeof PROVENANCE_KINDS)[number]
