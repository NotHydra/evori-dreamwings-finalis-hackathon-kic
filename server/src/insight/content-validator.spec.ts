import { validateInsightContent } from "./content-validator"
import type { InsightPayload } from "./insight.types"

const payload: InsightPayload = {
  schema_version: "1.0",
  layer: "period",
  scope: {},
  figures: { fr_actual: { value: 1.2, unit: "L/BCM" } },
  lever_attribution: {},
  context: { trend: [], top_flags: [], shortfall_reasons: [], data_quality: {} },
  domain_rules: { levers: {} },
}

describe("insight content validation", () => {
  it("accepts the auditable output shape", () => {
    expect(
      validateInsightContent(
        {
          headline: "Fuel Ratio perlu ditinjau",
          diagnosis:
            "Deviasi terdeteksi pada scope ini. Tinjau data dan baseline sebelum bertindak.",
          primary_lever: "data_quality",
          findings: [
            {
              observation: "Periksa cakupan data",
              lever: "data_quality",
              severity: "warning",
              cites: ["context.top_flags"],
            },
          ],
          recommended_checks: ["Verifikasi data sumber"],
          confidence: "medium",
          caveats: [],
        },
        payload
      )
    ).toHaveProperty("headline")
  })

  it("rejects non-investigative recommendations", () => {
    expect(() =>
      validateInsightContent(
        {
          headline: "Headline",
          diagnosis: "Kalimat pertama. Kalimat kedua.",
          primary_lever: "data_quality",
          findings: [],
          recommended_checks: ["Berikan penalti komersial"],
          confidence: "low",
          caveats: [],
        },
        payload
      )
    ).toThrow()
  })
})
