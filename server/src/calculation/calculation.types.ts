import type { Activity } from "@/database/entities/database.enums"

export interface CalculationRow {
  id?: string
  populationSource?: "planned" | "observed"
  activity?: Activity
  qty: number
  fuelRate: number | null
  productivity: number | null
  ewh?: number | null
}

export interface Coverage {
  expectedBatches: number
  presentBatches: number
  ratio: number
  floor: number
}

export interface CalculationFinding {
  code: string
  message: string
  details?: Record<string, unknown>
}

export interface ActualProduction {
  fuelLiters: number
  productionBcm: number | null
  productionSource: "hauling" | "loading" | null
  findings: CalculationFinding[]
}

export interface LeverContribution {
  value: number
  meaning: string
}

export interface Attribution {
  method: "chain_decomposition"
  order: ["population", "fuel_rate", "productivity"]
  population: LeverContribution
  fuelRate: LeverContribution
  productivity: LeverContribution
  total: number
}

export interface RollupValue {
  fuelLiters: number
  productionBcm: number
  ratio: number | null
}

export interface BaselineOverrides {
  annualTargetBcm?: number
  haulDistanceKm?: number
  populationByUnitType?: Record<string, number>
  fuelRateByUnitType?: Record<string, number>
  availabilityByActivity?: Partial<Record<Activity, { pa: number; ua: number }>>
}

export interface BaselinePreview {
  byActivity: Record<Activity, number | null>
  total: number | null
  denominator: number | null
  monthlyPlanIds: string[]
  spoVersionIds: string[]
  targetIds: string[]
}
