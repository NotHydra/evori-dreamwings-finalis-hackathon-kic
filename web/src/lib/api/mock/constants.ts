/**
 * Every figure below traces to docs/02_FUEL_RATIO_CALCULATION.md. Nothing here is invented:
 * the baselines are that document's corrected values, and the actuals are those baselines
 * moved by the case study's own stated root causes.
 */

export const ANNUAL_PRODUCTION_TARGET_BCM = 86_930_000
export const EMISSION_FACTOR_KG_PER_LITER = 2.68
export const EMISSION_FACTOR_SOURCE =
  "IPCC 2006 Guidelines, Vol. 2 Ch. 3, diesel oil default 74.1 kg CO2/GJ"

export const DAYS_PER_YEAR = 360
export const HOURS_PER_DAY = 24

export const EWH_SUPPORTING = 4121.28
export const EWH_DEWATERING = 4898.88

export const HAULER = {
  payloadBcm: 42,
  loadMin: 3.3,
  dumpMin: 0.5,
  haulSpeedKmh: 25,
  returnSpeedKmh: 35,
  endzoneKm: 0.2,
  endzoneSpeedKmh: 10,
  defaultDistanceKm: 3.9,
} as const

/** Corrected component Fuel Ratios from the verified model, in L/BCM. */
export const BASELINE_FR = {
  loading: 0.169304,
  hauling: 0.702778,
  supporting: 0.38245,
  dewatering: 0.42215,
} as const

/**
 * How far each component runs over its baseline. Hauling and loading carry the productivity
 * shortfall, supporting and dewatering the oversized population: the two root causes the case
 * study names. Together they land the total 17.0% over plan.
 */
export const ACTUAL_OVER_BASELINE = {
  loading: 1.09,
  hauling: 1.2,
  supporting: 1.14,
  dewatering: 1.18,
} as const

export const ACTUAL_FR = {
  loading: BASELINE_FR.loading * ACTUAL_OVER_BASELINE.loading,
  hauling: BASELINE_FR.hauling * ACTUAL_OVER_BASELINE.hauling,
  supporting: BASELINE_FR.supporting * ACTUAL_OVER_BASELINE.supporting,
  dewatering: BASELINE_FR.dewatering * ACTUAL_OVER_BASELINE.dewatering,
} as const

export const BASELINE_FR_TOTAL =
  BASELINE_FR.loading + BASELINE_FR.hauling + BASELINE_FR.supporting + BASELINE_FR.dewatering

export const ACTUAL_FR_TOTAL =
  ACTUAL_FR.loading + ACTUAL_FR.hauling + ACTUAL_FR.supporting + ACTUAL_FR.dewatering

/** Cycle-time model from the verified document; reproduces 109.565217 BCM/hr at 3.9 km. */
export function haulerProductivity(distanceKm: number): number | null {
  const endzoneTotal = HAULER.endzoneKm * 2
  if (distanceKm <= endzoneTotal) return null

  const midKm = distanceKm - endzoneTotal
  const endzoneHr = HAULER.endzoneKm / HAULER.endzoneSpeedKmh
  const haulHr = endzoneHr + midKm / HAULER.haulSpeedKmh + endzoneHr
  const returnHr = endzoneHr + midKm / HAULER.returnSpeedKmh + endzoneHr
  const cycleHr = HAULER.loadMin / 60 + haulHr + HAULER.dumpMin / 60 + returnHr

  return HAULER.payloadBcm / cycleHr
}

export const FUEL_PRICE_IDR_PER_LITER = 13_000

export const DEMO_TODAY = "2026-08-05"
export const DEMO_PERIOD = { start: "2026-07-01", end: "2026-07-31" } as const
