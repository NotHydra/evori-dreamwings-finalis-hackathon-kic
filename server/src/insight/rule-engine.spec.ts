import { evaluateRuleFlags, summarizeFlags } from "./rule-engine"

describe("insight rule engine", () => {
  it("emits deterministic operational flags", () => {
    const flags = evaluateRuleFlags({
      fuelLiters: 120,
      operatingHours: 2,
      fuelHighLPerHr: 50,
      productionBcm: 80,
      productivityBaseline: 100,
      productionBaseline: 100,
      qtyUnits: 15,
      trailingQtyMedian: 10,
      shortfallReason: null,
      unresolvedUnit: true,
      expectedBatches: 2,
      presentBatches: 1,
    })

    expect(flags.map((item) => item.code)).toEqual([
      "FC_ABOVE_HIGH",
      "PRODUCTIVITY_BELOW_BASELINE",
      "QTY_SPIKE",
      "UNRESOLVED_UNIT",
      "SHORTFALL_UNEXPLAINED",
      "COVERAGE_GAP",
    ])
  })

  it("does not flag a documented shortfall or an in-range fuel rate", () => {
    expect(
      evaluateRuleFlags({
        fuelLiters: 80,
        operatingHours: 2,
        fuelLowLPerHr: 30,
        fuelHighLPerHr: 50,
        productionBcm: 100,
        productivityBaseline: 50,
        productionBaseline: 100,
        shortfallReason: "hujan",
      })
    ).toEqual([])
  })

  it("summarizes at most ten flag entries", () => {
    const flags = Array.from({ length: 12 }, (_, index) => ({
      code: index % 2 === 0 ? ("QTY_SPIKE" as const) : ("COVERAGE_GAP" as const),
      severity: "warning" as const,
      message: "flag",
    }))
    expect(summarizeFlags(flags)).toEqual([
      { code: "COVERAGE_GAP", count: 6 },
      { code: "QTY_SPIKE", count: 6 },
    ])
  })
})
