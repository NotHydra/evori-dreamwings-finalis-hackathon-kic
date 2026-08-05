import type { Activity } from "@/database/entities/database.enums"

export interface InferenceAliasCandidate {
  id: string
  code: string
  activity: Activity | string
  normalized_name: string
}

export interface InferenceAliasRequest {
  raw_name: string
  declared_activity?: Activity | string
  candidates: InferenceAliasCandidate[]
}

export interface InferenceAliasResult {
  id: string
  code: string
  activity: string
  normalized_name: string
  rank: number
  score: number
}

export interface InferenceAliasResponse {
  status: "ready"
  model_version: string
  candidates: InferenceAliasResult[]
  provenance?: InferenceProvenance
}

export interface InferenceDailyPoint {
  date: string
  value: number
}

export interface InferenceForecastRequest {
  series: InferenceDailyPoint[]
  horizon_days: number
}

export interface InferenceForecastPoint {
  t: string
  yhat: number
  lower: number
  upper: number
}

export interface InferenceProvenance {
  artifact_kind?: string
  artifact_hash?: string
  model_version?: string
  training_source?: string
  findings?: string[]
}

export interface InferenceForecastResponse {
  status: "ready"
  model_version: string
  t: string[]
  yhat: number[]
  lower: number[]
  upper: number[]
  method: string
  params: Record<string, unknown>
  fit_from: string
  fit_to: string
  quality: { mape: number; rmse: number }
  provenance: InferenceProvenance
}

export interface InferenceReadinessResponse {
  status: "ready"
  models: {
    alias: { model_version: string; artifact_hash: string }
    forecast: { model_version: string; artifact_hash: string }
  }
}
