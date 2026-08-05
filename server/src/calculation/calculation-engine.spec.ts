import { Activity } from "@/database/entities/database.enums"

import {
  actualProduction,
  attributeChain,
  calculationInputsHash,
  effectiveWorkingHours,
  familyA,
  familyB,
  haulerProductivity,
  rollup,
  totalFromComponents,
} from "./calculation-engine"

describe("calculation engine", () => {
  it("computes the hauler cycle time and rejects the undefined floor", () => {
    expect(haulerProductivity(3.9)).toBeCloseTo(109.565217, 6)
    expect(haulerProductivity(0.5)).toBeGreaterThan(haulerProductivity(10))
    expect(() => haulerProductivity(0.4)).toThrow(RangeError)
  })

  it("reproduces the corrected reference model golden values", () => {
    const loading = [
      [3, 187, 920],
      [18, 59, 310],
      [12, 64, 320],
      [18, 100, 820],
      [16, 100, 480],
      [2, 195, 940],
      [1, 195, 1160],
    ].map(([qty, fuelRate, productivity]) => ({
      qty,
      fuelRate,
      productivity,
      activity: Activity.Loading,
    }))
    const hauling = [400, 15].map((qty) => ({
      activity: Activity.Hauling,
      fuelRate: 77,
      productivity: haulerProductivity(3.9),
      qty,
    }))
    const supporting = [
      [3, 16],
      [8, 29],
      [4, 29],
      [45, 29],
      [10, 67],
      [20, 67],
      [3, 27],
      [49, 29],
      [20, 44],
      [2, 23],
      [0, 77],
      [22, 77],
      [6, 26],
      [3, 26],
    ].map(([qty, fuelRate]) => ({
      activity: Activity.Supporting,
      ewh: effectiveWorkingHours(0.9, 0.53),
      fuelRate,
      productivity: null,
      qty,
    }))
    const dewatering = [
      [6, 40],
      [2, 75],
      [7, 64],
      [9, 45],
      [3, 10],
      [40, 40],
      [6, 25],
      [30, 40],
      [15, 40],
      [6, 40],
      [20, 40],
      [2, 13],
      [4, 13],
      [20, 40],
      [15, 50],
    ].map(([qty, fuelRate]) => ({
      activity: Activity.Dewatering,
      ewh: effectiveWorkingHours(0.9, 0.63),
      fuelRate,
      productivity: null,
      qty,
    }))
    const components = [
      familyA(loading),
      familyA(hauling),
      familyB(supporting, 86_930_000),
      familyB(dewatering, 86_930_000),
    ]
    expect(components[0]).toBeCloseTo(0.169304, 6)
    expect(components[1]).toBeCloseTo(0.702778, 6)
    expect(components[2]).toBeCloseTo(0.38245, 6)
    expect(components[3]).toBeCloseTo(0.42215, 6)
    expect(totalFromComponents(components)).toBeCloseTo(1.676682, 6)
    expect(familyB(supporting, 91_276_500)).toBeCloseTo(0.364238, 6)
    const legacyLoading = [
      [3, 187, 920],
      [18, 59, 310],
      [12, 64, 320],
      [18, 100, 820],
      [16, 100, 480],
      [2, 12, 940],
      [1, 21, 1160],
    ].map(([qty, fuelRate, productivity]) => ({ qty, fuelRate, productivity }))
    const legacySupporting = supporting.slice(0, 8).map((row, index) => ({
      ...row,
      qty: [3, 8, 4, 36, 10, 20, 0, 49][index] ?? row.qty,
    }))
    expect(familyA(legacyLoading)).toBeCloseTo(0.154965, 6)
    expect(familyB(legacySupporting, 91_276_500)).toBeCloseTo(0.219933, 6)
  })

  it("uses one production denominator and flags mismatched measurements", () => {
    const production = actualProduction(400, 100, 112)
    expect(production.productionSource).toBe("hauling")
    expect(production.productionBcm).toBe(100)
    expect(production.findings[0]?.code).toBe("PRODUCTION_MISMATCH")
  })

  it("rolls up fuel and production before dividing", () => {
    expect(
      rollup([
        { fuelLiters: 100, productionBcm: 200 },
        { fuelLiters: 300, productionBcm: 100 },
      ]).ratio
    ).toBeCloseTo(4 / 3, 10)
  })

  it("keeps the attribution chain exactly additive", () => {
    const baselineRows = [{ qty: 2, fuelRate: 10, productivity: 100 }]
    const actualRows = [{ qty: 3, fuelRate: 12, productivity: 80 }]
    const attribution = attributeChain(baselineRows, actualRows, 0.1, 0.2, "A", 86_930_000)
    expect(attribution).not.toBeNull()
    expect(attribution?.total).toBeCloseTo(0.1, 12)
    expect(
      (attribution?.population.value ?? 0) +
        (attribution?.fuelRate.value ?? 0) +
        (attribution?.productivity.value ?? 0)
    ).toBeCloseTo(0.1, 12)
  })

  it("versions the input hash when the engine version changes", () => {
    const inputs = { factIds: ["fact-1"], planIds: ["plan-1"], spoVersionIds: ["spo-1"] }
    expect(calculationInputsHash({ ...inputs, engineVersion: "phase-5.1" })).not.toBe(
      calculationInputsHash({ ...inputs, engineVersion: "phase-5.2" })
    )
  })
})
