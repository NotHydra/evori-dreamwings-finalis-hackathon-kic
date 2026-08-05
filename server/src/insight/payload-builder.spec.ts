import { InsightPayloadBuilder } from "./payload-builder"

describe("insight payload builder", () => {
  it("keeps explicit units and caps trend context at twelve points", () => {
    const builder = new InsightPayloadBuilder()
    const payload = builder.build({
      layer: "period",
      scope: { scope_ref: "period:global:2026-08-01:2026-08-31" },
      snapshot: {
        frActual: 1.2,
        frBaseline: 1,
        deviationPct: 20,
        fuelLiters: 1000,
        productionBcm: 800,
        attribution: { productivity: { value: 0.2, unit: "L/BCM" } },
        provenance: { coverage: { ratio: 1 }, openExceptions: 0, provisional: false },
      },
      trend: Array.from({ length: 14 }, (_, index) => ({
        period: `2026-${index + 1}`,
        frActual: index,
      })),
      flags: [],
    })

    expect(payload.figures.fr_actual).toEqual({ value: 1.2, unit: "L/BCM" })
    expect(payload.context.trend).toHaveLength(12)
    expect(payload.context.trend[0]).toEqual({ period: "2026-3", fr_actual: 2 })
    expect(payload.context.domain_rules).toBeUndefined()
    expect(payload.domain_rules.levers.productivity_up).toContain("FR")
  })
})
