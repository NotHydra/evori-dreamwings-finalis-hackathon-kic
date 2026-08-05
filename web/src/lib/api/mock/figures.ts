import { addDays, toBusinessDate } from "@/lib/period"

import type { ActivityBreakdownItem, ContractorRank, TrendPoint } from "../types"
import {
  ACTUAL_FR,
  ACTUAL_FR_TOTAL,
  BASELINE_FR,
  BASELINE_FR_TOTAL,
  DEMO_TODAY,
  EMISSION_FACTOR_KG_PER_LITER,
  FUEL_PRICE_IDR_PER_LITER,
} from "./constants"
import { createRandom, jitter } from "./prng"
import { contractors } from "./reference"

/** One month of overburden, below the 7,244,167 BCM the annual target implies. */
export const PERIOD_PRODUCTION_BCM = 6_780_000
export const PERIOD_PLAN_BCM = Math.round(86_930_000 / 12)

export const PERIOD_FUEL_LITERS = ACTUAL_FR_TOTAL * PERIOD_PRODUCTION_BCM
export const PERIOD_BASELINE_FUEL_LITERS = BASELINE_FR_TOTAL * PERIOD_PRODUCTION_BCM

export const byActivity: ActivityBreakdownItem[] = (
  ["loading", "hauling", "supporting", "dewatering"] as const
).map((activity) => ({
  activity,
  frActual: ACTUAL_FR[activity],
  frBaseline: BASELINE_FR[activity],
  fuelLiters: ACTUAL_FR[activity] * PERIOD_PRODUCTION_BCM,
  sharePct: (ACTUAL_FR[activity] / ACTUAL_FR_TOTAL) * 100,
}))

const SHARE: Record<string, number> = { "ctr-a": 0.45, "ctr-b": 0.35, "ctr-c": 0.2 }
const PERFORMANCE: Record<string, number> = { "ctr-a": 1.045, "ctr-b": 0.985, "ctr-c": 0.94 }
const OPEN_EXCEPTIONS: Record<string, number> = { "ctr-a": 9, "ctr-b": 3, "ctr-c": 1 }

/**
 * Contractor fuel is scaled so the totals reconcile exactly. Fuel Ratio for the group is then
 * the ratio of the sums, never the mean of the parts.
 */
export const contractorRanks: ContractorRank[] = (() => {
  const raw = contractors.map((contractor) => {
    const production = PERIOD_PRODUCTION_BCM * SHARE[contractor.id]
    return {
      contractor,
      production,
      fuel: production * ACTUAL_FR_TOTAL * PERFORMANCE[contractor.id],
    }
  })

  const rawFuelTotal = raw.reduce((sum, row) => sum + row.fuel, 0)
  const scale = PERIOD_FUEL_LITERS / rawFuelTotal

  return raw
    .map(({ contractor, production, fuel }) => {
      const fuelLiters = fuel * scale
      const frActual = fuelLiters / production
      return {
        contractorId: contractor.id,
        contractorName: contractor.name,
        frActual,
        frBaseline: BASELINE_FR_TOTAL,
        deviationPct: (frActual / BASELINE_FR_TOTAL - 1) * 100,
        fuelLiters,
        productionBcm: production,
        openExceptions: OPEN_EXCEPTIONS[contractor.id],
      }
    })
    .sort((a, b) => (b.frActual ?? 0) - (a.frActual ?? 0))
})()

const TREND_DAYS = 120

/** A gradual climb, a weekend dip, and noise; a flat line would make the forecast meaningless. */
export function buildTrend(contractorId?: string | null): TrendPoint[] {
  const random = createRandom(contractorId ? contractorId.length * 7919 : 1337)
  const performance = contractorId ? (PERFORMANCE[contractorId] ?? 1) : 1
  const share = contractorId ? (SHARE[contractorId] ?? 1) : 1
  const today = new Date(`${DEMO_TODAY}T00:00:00`)

  return Array.from({ length: TREND_DAYS }, (_, index) => {
    const date = addDays(today, index - (TREND_DAYS - 1))
    const progress = index / (TREND_DAYS - 1)
    const climb = 0.9 + 0.19 * progress
    const weekend = date.getDay() === 0 || date.getDay() === 6 ? 1.045 : 1
    const frActual = ACTUAL_FR_TOTAL * performance * climb * weekend * jitter(random, 0.035)
    const production = (PERIOD_PRODUCTION_BCM / 31) * share * jitter(random, 0.08)

    return {
      t: toBusinessDate(date),
      frActual,
      frBaseline: BASELINE_FR_TOTAL,
      fuelLiters: frActual * production,
      productionBcm: production,
    }
  })
}

export function emissionFor(fuelLiters: number): number {
  return fuelLiters * EMISSION_FACTOR_KG_PER_LITER
}

export function costFor(fuelLiters: number, contractorId?: string | null): number {
  const price = contractorId === "ctr-c" ? 12_650 : FUEL_PRICE_IDR_PER_LITER
  return fuelLiters * price
}

export function rankFor(contractorId: string): ContractorRank | undefined {
  return contractorRanks.find((rank) => rank.contractorId === contractorId)
}
