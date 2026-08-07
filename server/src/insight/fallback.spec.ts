import { deterministicFallback } from "./fallback"

describe("deterministic insight fallback", () => {
  it("[D14] is available without a provider", () => {
    const result = deterministicFallback([
      {
        code: "COVERAGE_GAP",
        severity: "critical",
        message: "Coverage is incomplete",
        path: "context.top_flags",
      },
    ])
    expect(result.primary_lever).toBe("data_quality")
    expect(result.recommended_checks).toHaveLength(2)
  })
})
