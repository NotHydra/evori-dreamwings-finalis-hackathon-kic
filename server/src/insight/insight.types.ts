import type { Activity } from "@/database/entities/database.enums"

export type InsightLayer = "batch" | "period" | "record"
export type InsightSource = "fresh" | "cached" | "deterministic_fallback"
export type InsightPrimaryLever = "productivity" | "population" | "fuel_rate" | "data_quality"
export type InsightSeverity = "info" | "warning" | "critical"

export interface NumericFigure {
  value: number
  unit: string
}

export interface InsightFlag {
  code:
    | "FC_ABOVE_HIGH"
    | "FC_BELOW_LOW"
    | "PRODUCTIVITY_BELOW_BASELINE"
    | "QTY_SPIKE"
    | "UNRESOLVED_UNIT"
    | "SHORTFALL_UNEXPLAINED"
    | "COVERAGE_GAP"
  severity: InsightSeverity
  message: string
  path?: string
}

export interface InsightPayload {
  schema_version: "1.0"
  layer: InsightLayer
  scope: Record<string, unknown>
  figures: Record<string, NumericFigure>
  lever_attribution: Record<string, unknown>
  context: {
    trend: Array<Record<string, unknown>>
    top_flags: Array<Record<string, unknown>>
    shortfall_reasons: string[]
    data_quality: Record<string, unknown>
    [key: string]: unknown
  }
  domain_rules: {
    levers: Record<string, string>
  }
}

export interface InsightFinding {
  observation: string
  lever: InsightPrimaryLever
  severity: InsightSeverity
  cites: string[]
}

export interface InsightContent {
  headline: string
  diagnosis: string
  primary_lever: InsightPrimaryLever
  findings: InsightFinding[]
  recommended_checks: string[]
  confidence: "high" | "medium" | "low"
  caveats: string[]
}

export interface RuleRecordInput {
  fuelLiters?: number | null
  operatingHours?: number | null
  productionBcm?: number | null
  productionBaseline?: number | null
  productivityBaseline?: number | null
  qtyUnits?: number | null
  trailingQtyMedian?: number | null
  fuelLowLPerHr?: number | null
  fuelHighLPerHr?: number | null
  shortfallReason?: string | null
  unresolvedUnit?: boolean
  expectedBatches?: number | null
  presentBatches?: number | null
  paths?: Partial<Record<InsightFlag["code"], string>>
}

export interface InsightResult {
  id?: string
  layer: InsightLayer
  scopeRef: string
  headline: string
  diagnosis: string
  primary_lever: InsightContent["primary_lever"]
  findings: InsightContent["findings"]
  recommended_checks: string[]
  confidence: InsightContent["confidence"]
  caveats: string[]
  source: InsightSource
  cached: boolean
  payloadHash: string
  createdAt?: string
}

export interface ClaudeAdapter {
  narrate(payload: InsightPayload): Promise<InsightContent>
}

export interface InsightPayloadInput {
  layer: InsightLayer
  scope: Record<string, unknown>
  snapshot: {
    frActual: number | null
    frBaseline: number | null
    deviationPct: number | null
    fuelLiters: number | null
    productionBcm: number | null
    attribution: Record<string, unknown> | null
    provenance: Record<string, unknown>
  }
  trend?: Array<{ period: string; frActual: number | null }>
  flags?: InsightFlag[]
  shortfallReasons?: string[]
  extraFigures?: Record<string, NumericFigure>
  extraContext?: Record<string, unknown>
}

export type InsightActivity = Activity | undefined
