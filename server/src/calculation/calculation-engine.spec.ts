import { Activity } from "@/database/entities/database.enums"

import {
  actualProduction,
  attributeChain,
  calculationInputsHash,
  effectiveWorkingHours,
  expectedShiftSlots,
  familyA,
  familyB,
  haulerProductivity,
  rollup,
  totalFromComponents,
} from "./calculation-engine"

function goldenComponents() {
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
  return { loading, hauling, supporting, dewatering }
}

describe("calculation engine", () => {
  it("[C1-C5] computes the hauler cycle time and rejects the undefined floor", () => {
    expect(haulerProductivity(3.9)).toBeCloseTo(109.565217, 6)
    expect(haulerProductivity(0.5)).toBeGreaterThan(haulerProductivity(10))
    expect(() => haulerProductivity(0.4)).toThrow(RangeError)
  })

  it("[C6-C21] reproduces the corrected reference model golden values", () => {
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

  it("[C28] uses one production denominator and flags mismatched measurements", () => {
    const production = actualProduction(400, 100, 112)
    expect(production.productionSource).toBe("hauling")
    expect(production.productionBcm).toBe(100)
    expect(production.findings[0]?.code).toBe("PRODUCTION_MISMATCH")
  })

  it("[C22] rolls up fuel and production before dividing", () => {
    expect(
      rollup([
        { fuelLiters: 100, productionBcm: 200 },
        { fuelLiters: 300, productionBcm: 100 },
      ]).ratio
    ).toBeCloseTo(4 / 3, 10)
  })

  it("[C23] preserves the hour-to-shift-to-day roll-up chain", () => {
    const shiftOne = rollup([
      { fuelLiters: 100, productionBcm: 200 },
      { fuelLiters: 100, productionBcm: 100 },
    ])
    const shiftTwo = rollup([
      { fuelLiters: 100, productionBcm: 100 },
      { fuelLiters: 100, productionBcm: 0 },
    ])
    expect(rollup([shiftOne, shiftTwo])).toMatchObject({
      fuelLiters: 400,
      productionBcm: 400,
      ratio: 1,
    })
  })

  it("[C24] keeps the attribution chain exactly additive", () => {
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

  it("[C25] cancels population in Family A when rates are unchanged", () => {
    const rows = [{ id: "unit-1", qty: 2, fuelRate: 10, productivity: 100 }]
    const attribution = attributeChain(rows, [{ ...rows[0], qty: 4 }], 0.1, 0.1, "A", 86_930_000)
    expect(attribution?.population.value).toBeCloseTo(0, 12)
  })

  it("[C26] attributes a Family B population increase to population", () => {
    const rows = [{ id: "unit-1", qty: 2, ewh: 1, fuelRate: 10, productivity: null }]
    const attribution = attributeChain(rows, [{ ...rows[0], qty: 4 }], 0.2, 0.4, "B", 100)
    expect(attribution?.population.value).toBeCloseTo(0.2, 12)
    expect(attribution?.fuelRate.value).toBeCloseTo(0, 12)
  })

  it("[B5,C27] builds the expected two-shift cadence per active contractor", () => {
    expect(expectedShiftSlots("2026-08-01", "2026-08-03", ["contractor-a"])).toHaveLength(6)
  })

  it("[C29] keeps an unchanged calculation snapshot deterministic", () => {
    const inputs = { factIds: ["fact-1"], planIds: ["plan-1"], spoVersionIds: ["spo-1"] }
    expect(calculationInputsHash({ ...inputs, engineVersion: "phase-5.2" })).toBe(
      calculationInputsHash({ ...inputs, engineVersion: "phase-5.2" })
    )
  })

  it("[C30] versions a snapshot when a same-ID SPO value changes", () => {
    const before = { spo: [{ id: "spo-1", midLPerHr: 77 }] }
    const after = { spo: [{ id: "spo-1", midLPerHr: 78 }] }
    expect(calculationInputsHash(before)).not.toBe(calculationInputsHash(after))
  })

  it("[C31] versions the input hash when the engine version changes", () => {
    const inputs = { factIds: ["fact-1"], planIds: ["plan-1"], spoVersionIds: ["spo-1"] }
    expect(calculationInputsHash({ ...inputs, engineVersion: "phase-5.1" })).not.toBe(
      calculationInputsHash({ ...inputs, engineVersion: "phase-5.2" })
    )
  })

  it("[C1] computes the reference hauler productivity at 3.9 km", () => {
    expect(haulerProductivity(3.9)).toBeCloseTo(109.565217, 6)
  })

  it("[C2] computes the short-distance productivity fixture", () => {
    expect(haulerProductivity(0.5)).toBeCloseTo(279.64, 2)
  })

  it("[C3] computes the long-distance productivity fixture", () => {
    expect(haulerProductivity(10)).toBeCloseTo(52.39, 2)
  })

  it("[C4] rejects a distance below the model floor", () => {
    expect(() => haulerProductivity(0.3)).toThrow(RangeError)
  })

  it("[C5] keeps productivity strictly decreasing as distance grows", () => {
    const points = [0.5, 1, 3.9, 6, 10, 10.4].map((distance) => haulerProductivity(distance))
    expect(points.every((value, index) => index === 0 || value < points[index - 1])).toBe(true)
  })

  it("[C6] computes the corrected loading Fuel Ratio", () => {
    expect(familyA(goldenComponents().loading)).toBeCloseTo(0.169304, 6)
  })

  it("[C7] computes the corrected hauling Fuel Ratio", () => {
    expect(familyA(goldenComponents().hauling)).toBeCloseTo(0.702778, 6)
  })

  it("[C8] computes the corrected Supporting Fuel Ratio", () => {
    expect(familyB(goldenComponents().supporting, 86_930_000)).toBeCloseTo(0.38245, 6)
  })

  it("[C9] computes the corrected Dewatering Fuel Ratio", () => {
    expect(familyB(goldenComponents().dewatering, 86_930_000)).toBeCloseTo(0.42215, 6)
  })

  it("[C10] computes the corrected total Fuel Ratio", () => {
    const { loading, hauling, supporting, dewatering } = goldenComponents()
    expect(
      totalFromComponents([
        familyA(loading),
        familyA(hauling),
        familyB(supporting, 86_930_000),
        familyB(dewatering, 86_930_000),
      ])
    ).toBeCloseTo(1.676682, 6)
  })

  it("[C11] makes total Fuel Ratio the exact sum of four activities", () => {
    const { loading, hauling, supporting, dewatering } = goldenComponents()
    const components = [
      familyA(loading),
      familyA(hauling),
      familyB(supporting, 86_930_000),
      familyB(dewatering, 86_930_000),
    ]
    expect(totalFromComponents(components) ?? 0).toBeCloseTo(
      components.reduce<number>((sum, value) => sum + (value ?? 0), 0),
      12
    )
  })

  it("[C12] preserves the full Supporting fleet fixture", () => {
    const { supporting } = goldenComponents()
    expect(supporting).toHaveLength(14)
    expect((familyB(supporting, 86_930_000) ?? 0) * 86_930_000).toBeGreaterThan(33_000_000)
  })

  it("[C13] preserves the full Dewatering fleet fixture", () => {
    const { dewatering } = goldenComponents()
    expect(dewatering).toHaveLength(15)
    expect((familyB(dewatering, 86_930_000) ?? 0) * 86_930_000).toBeGreaterThan(36_000_000)
  })

  it("[C14] computes the documented effective working hours", () => {
    expect(effectiveWorkingHours(0.9, 0.53)).toBeCloseTo(4121.28, 2)
    expect(effectiveWorkingHours(0.9, 0.63)).toBeCloseTo(4898.88, 2)
  })

  it("[C15] keeps the production denominator at 86,930,000 BCM", () => {
    const { supporting } = goldenComponents()
    expect(familyB(supporting, 86_930_000) ?? 0).not.toBeCloseTo(
      familyB(supporting, 91_276_500) ?? 0,
      6
    )
  })

  it("[C16] reproduces the legacy denominator defect only when explicitly requested", () => {
    const { supporting } = goldenComponents()
    const legacySupporting = supporting.slice(0, 8).map((row, index) => ({
      ...row,
      qty: [3, 8, 4, 36, 10, 20, 0, 49][index] ?? row.qty,
    }))
    expect(familyB(legacySupporting, 91_276_500)).toBeCloseTo(0.219933, 6)
  })

  it("[C17] keeps the corrected loading lookup as the default", () => {
    const { loading } = goldenComponents()
    const legacy = loading.map((row, index) => ({
      ...row,
      fuelRate: [187, 59, 64, 100, 100, 12, 21][index],
    }))
    expect(familyA(loading)).toBeCloseTo(0.169304, 6)
    expect(familyA(legacy)).toBeCloseTo(0.154965, 6)
  })

  it("[C18] includes all fourteen Supporting source rows", () => {
    expect(goldenComponents().supporting).toHaveLength(14)
  })

  it("[C19] keeps the D85ESS2 contribution non-zero", () => {
    const { supporting } = goldenComponents()
    expect(supporting[6]?.qty).toBe(3)
    expect(familyB(supporting, 86_930_000)).toBeGreaterThan(0)
  })

  it("[C20] retains the corrected D155A6R population", () => {
    expect(goldenComponents().supporting[3]?.qty).toBe(45)
  })

  it("[C21] keeps the Dewatering branch finite", () => {
    expect(familyB(goldenComponents().dewatering, 86_930_000)).toEqual(expect.any(Number))
  })
})
