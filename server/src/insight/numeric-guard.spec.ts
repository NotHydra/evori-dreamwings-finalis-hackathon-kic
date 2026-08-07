import type { InsightPayload } from "./insight.types"
import { normalizeNumericToken, numericTokens, validateNumericTokens } from "./numeric-guard"

const payload: InsightPayload = {
  schema_version: "1.0",
  layer: "period",
  scope: {},
  figures: {
    fr_actual: { value: 1.676682, unit: "L/BCM" },
    deviation_pct: { value: 15.5, unit: "%" },
  },
  lever_attribution: {},
  context: {
    trend: [],
    top_flags: [],
    shortfall_reasons: [],
    data_quality: {},
  },
  domain_rules: { levers: {} },
}

describe("insight numeric guard", () => {
  it("normalizes decimal and thousands separators", () => {
    expect(normalizeNumericToken("1.234,50")).toBe(1234.5)
    expect(normalizeNumericToken("1,234.50")).toBe(1234.5)
    expect(numericTokens("FR 1,676682 L/BCM dan deviasi 15,5%")).toEqual(["1,676682", "15,5%"])
  })

  it("[D13] accepts payload numbers and rejects injected numbers", () => {
    expect(validateNumericTokens("FR 1.676682 L/BCM dan deviasi 15.5%", payload)).toBeNull()
    expect(validateNumericTokens("FR 999 L/BCM", payload)).toBe("999")
  })
})
