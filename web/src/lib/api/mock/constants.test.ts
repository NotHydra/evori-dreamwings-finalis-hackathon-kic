import { describe, expect, it } from "vitest"

import {
  ACTUAL_FR_TOTAL,
  BASELINE_FR,
  BASELINE_FR_TOTAL,
  EWH_DEWATERING,
  EWH_SUPPORTING,
  haulerProductivity,
} from "./constants"

// The fixtures are only defensible if they reproduce the verified model. If one of these
// fails, a demo figure has drifted away from the document it claims to come from.
describe("fixture anchors", () => {
  it("reproduces the corrected total Fuel Ratio", () => {
    expect(BASELINE_FR_TOTAL).toBeCloseTo(1.676682, 6)
  })

  it("keeps every corrected component", () => {
    expect(BASELINE_FR.loading).toBeCloseTo(0.169304, 6)
    expect(BASELINE_FR.hauling).toBeCloseTo(0.702778, 6)
    expect(BASELINE_FR.supporting).toBeCloseTo(0.38245, 6)
    expect(BASELINE_FR.dewatering).toBeCloseTo(0.42215, 6)
  })

  it("places the demo actual at the case study's 17% over plan", () => {
    const overrun = ACTUAL_FR_TOTAL / BASELINE_FR_TOTAL - 1
    expect(overrun).toBeGreaterThan(0.165)
    expect(overrun).toBeLessThan(0.175)
  })

  it("derives effective working hours from PA, UA, 24 hours and 360 days", () => {
    expect(EWH_SUPPORTING).toBeCloseTo(0.9 * 0.53 * 24 * 360, 6)
    expect(EWH_DEWATERING).toBeCloseTo(0.9 * 0.63 * 24 * 360, 6)
  })
})

describe("hauler cycle-time model", () => {
  it("hits the golden productivity at the reference distance", () => {
    expect(haulerProductivity(3.9)).toBeCloseTo(109.565217, 6)
  })

  it("matches the published lookup table", () => {
    expect(haulerProductivity(0.5)).toBeCloseTo(279.64, 1)
    expect(haulerProductivity(1.0)).toBeCloseTo(227.67, 1)
    expect(haulerProductivity(5.0)).toBeCloseTo(91.55, 1)
    expect(haulerProductivity(10.0)).toBeCloseTo(52.39, 1)
  })

  it("falls monotonically as the haul gets longer", () => {
    let previous = Number.POSITIVE_INFINITY
    for (let d = 0.5; d <= 10.4; d += 0.1) {
      const p = haulerProductivity(d)
      expect(p).not.toBeNull()
      expect(p!).toBeLessThan(previous)
      previous = p!
    }
  })

  it("returns null below the model floor instead of guessing", () => {
    expect(haulerProductivity(0.3)).toBeNull()
    expect(haulerProductivity(0.4)).toBeNull()
  })
})
