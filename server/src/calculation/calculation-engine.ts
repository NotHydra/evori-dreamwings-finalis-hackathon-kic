import { Shift } from "@/database/entities/database.enums"

import type {
  ActualProduction,
  Attribution,
  CalculationFinding,
  CalculationRow,
  RollupValue,
} from "./calculation.types"

export const ENGINE_VERSION = "phase-5.2"
export const ANNUAL_PRODUCTION_TARGET = 86_930_000
export const WORKBOOK_DENOMINATOR_LEGACY = 91_276_500
export const HOURS_PER_DAY = 24
export const DAYS_PER_YEAR = 360
export const COVERAGE_FLOOR = 0.8
export const PRODUCTION_MISMATCH_TOLERANCE = 0.05
export const PAYLOAD_CAPACITY = 42
export const LOAD_MINUTES = 3.3
export const DUMP_MINUTES = 0.5
export const HAUL_SPEED_KMH = 25
export const RETURN_SPEED_KMH = 35
export const ENDZONE_KM = 0.2
export const ENDZONE_SPEED_KMH = 10
export const ENDZONE_TOTAL_KM = ENDZONE_KM * 2

export interface ExpectedShiftSlot {
  businessDate: string
  contractorId: string
  shift: Shift
}

export function expectedShiftSlots(
  from: string,
  to: string,
  contractorIds: string[]
): ExpectedShiftSlot[] {
  const start = new Date(`${from}T00:00:00.000Z`)
  const end = new Date(`${to}T00:00:00.000Z`)
  const slots: ExpectedShiftSlot[] = []
  for (const contractorId of contractorIds) {
    for (const date = new Date(start); date <= end; date.setUTCDate(date.getUTCDate() + 1)) {
      const businessDate = date.toISOString().slice(0, 10)
      slots.push({ businessDate, contractorId, shift: Shift.One })
      slots.push({ businessDate, contractorId, shift: Shift.Two })
    }
  }
  return slots
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`
  if (typeof value === "object" && value !== null) {
    return `{${Object.keys(value as Record<string, unknown>)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableJson((value as Record<string, unknown>)[key])}`)
      .join(",")}}`
  }
  return JSON.stringify(value) ?? "null"
}

export function calculationInputsHash(value: unknown): string {
  return createHash("sha256").update(stableJson(value)).digest("hex")
}

export function effectiveWorkingHours(pa: number, ua: number): number {
  return pa * ua * HOURS_PER_DAY * DAYS_PER_YEAR
}

export function haulerProductivity(distanceKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= ENDZONE_TOTAL_KM) {
    throw new RangeError(`Haul distance must be greater than ${ENDZONE_TOTAL_KM} km`)
  }
  const middleKm = distanceKm - ENDZONE_TOTAL_KM
  const haulHours =
    ENDZONE_KM / ENDZONE_SPEED_KMH + middleKm / HAUL_SPEED_KMH + ENDZONE_KM / ENDZONE_SPEED_KMH
  const returnHours =
    ENDZONE_KM / ENDZONE_SPEED_KMH + middleKm / RETURN_SPEED_KMH + ENDZONE_KM / ENDZONE_SPEED_KMH
  const cycleHours = LOAD_MINUTES / 60 + haulHours + DUMP_MINUTES / 60 + returnHours
  return PAYLOAD_CAPACITY / cycleHours
}

export function familyA(rows: CalculationRow[]): number | null {
  const validRows = rows.filter(
    (row) => row.qty >= 0 && row.fuelRate !== null && row.productivity !== null
  )
  const fuelRateTotal = validRows.reduce((sum, row) => sum + row.qty * (row.fuelRate ?? 0), 0)
  const productivityTotal = validRows.reduce(
    (sum, row) => sum + row.qty * (row.productivity ?? 0),
    0
  )
  return productivityTotal > 0 && validRows.length === rows.length
    ? fuelRateTotal / productivityTotal
    : null
}

export function familyB(rows: CalculationRow[], denominator: number): number | null {
  if (!Number.isFinite(denominator) || denominator <= 0 || rows.length === 0) return null
  if (rows.some((row) => row.qty < 0 || row.fuelRate === null || row.ewh === null)) return null
  const annualFuel = rows.reduce(
    (sum, row) => sum + row.qty * (row.ewh ?? 0) * (row.fuelRate ?? 0),
    0
  )
  return annualFuel / denominator
}

export function actualProduction(
  fuelLiters: number,
  haulingProduction: number,
  loadingProduction: number,
  tolerance = PRODUCTION_MISMATCH_TOLERANCE
): ActualProduction {
  const findings: CalculationFinding[] = []
  const hasHauling = haulingProduction > 0
  const hasLoading = loadingProduction > 0
  if (hasHauling && hasLoading) {
    const divergence = Math.abs(haulingProduction - loadingProduction) / haulingProduction
    if (divergence > tolerance) {
      findings.push({
        code: "PRODUCTION_MISMATCH",
        message: "Loading and hauling production differ beyond the configured tolerance",
        details: { haulingProduction, loadingProduction, tolerance },
      })
    }
  }
  return {
    findings,
    fuelLiters,
    productionBcm: hasHauling ? haulingProduction : hasLoading ? loadingProduction : null,
    productionSource: hasHauling ? "hauling" : hasLoading ? "loading" : null,
  }
}

export function rollup(
  values: Array<Pick<RollupValue, "fuelLiters" | "productionBcm">>
): RollupValue {
  const fuelLiters = values.reduce((sum, value) => sum + value.fuelLiters, 0)
  const productionBcm = values.reduce((sum, value) => sum + value.productionBcm, 0)
  return {
    fuelLiters,
    productionBcm,
    ratio: productionBcm > 0 ? fuelLiters / productionBcm : null,
  }
}

export function coverage(
  expectedBatches: number,
  presentBatches: number,
  floor = COVERAGE_FLOOR
): {
  coverage: { expectedBatches: number; presentBatches: number; ratio: number; floor: number }
  provisional: boolean
} {
  const expected = Math.max(0, expectedBatches)
  const present = Math.max(0, Math.min(presentBatches, expected || presentBatches))
  const ratio = expected === 0 ? 1 : present / expected
  return {
    coverage: { expectedBatches: expected, presentBatches: present, ratio, floor },
    provisional: ratio < floor,
  }
}

export function attributeChain(
  baselineRows: CalculationRow[],
  actualRows: CalculationRow[],
  baseline: number | null,
  actual: number | null,
  family: "A" | "B",
  denominator: number
): Attribution | null {
  if (baseline === null || actual === null) return null
  const calculate = (rows: CalculationRow[]): number | null =>
    family === "A" ? familyA(rows) : familyB(rows, denominator)
  const actualById = new Map(actualRows.map((row) => [row.id, row]))
  const qOnly = baselineRows.map((row, index) => ({
    ...row,
    qty: actualById.get(row.id)?.qty ?? actualRows[index]?.qty ?? row.qty,
  }))
  const fOnly = qOnly.map((row, index) => ({
    ...row,
    fuelRate: actualById.get(row.id)?.fuelRate ?? actualRows[index]?.fuelRate ?? row.fuelRate,
  }))
  const population = (calculate(qOnly) ?? baseline) - baseline
  const fuelRate = (calculate(fOnly) ?? baseline) - (calculate(qOnly) ?? baseline)
  const productivity = actual - baseline - population - fuelRate
  const total = population + fuelRate + productivity
  return {
    method: "chain_decomposition",
    order: ["population", "fuel_rate", "productivity"],
    population: { value: population, meaning: "Unit population; infrastructure performance" },
    fuelRate: {
      value: fuelRate,
      meaning: "Fuel consumption per hour; equipment condition and age",
    },
    productivity: { value: productivity, meaning: "Productivity; contractor performance" },
    total,
  }
}

export function totalFromComponents(components: Array<number | null>): number | null {
  return components.every((component) => component !== null)
    ? components.reduce((sum, component) => sum + (component ?? 0), 0)
    : null
}

export function mismatchFinding(findings: CalculationFinding[]): CalculationFinding | null {
  return findings.find((finding) => finding.code === "PRODUCTION_MISMATCH") ?? null
}
import { createHash } from "node:crypto"
