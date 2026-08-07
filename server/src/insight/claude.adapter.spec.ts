import { ConfigService } from "@nestjs/config"

import { ClaudeNarrationAdapter } from "./claude.adapter"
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

function response(input: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: () => Promise.resolve({ content: [{ type: "tool_use", input }] }),
  } as Response
}

const valid = {
  headline: "Fuel Ratio perlu ditinjau",
  diagnosis: "Deviasi terdeteksi pada scope ini. Tinjau data dan baseline sebelum bertindak.",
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
}

describe("Claude narration adapter", () => {
  it("parses structured tool output", async () => {
    const request = jest.fn().mockResolvedValue(response(valid))
    const adapter = new ClaudeNarrationAdapter(
      new ConfigService({ ANTHROPIC_API_KEY: "test", LLM_MODEL: "test-model" }),
      request
    )

    await expect(adapter.narrate(payload)).resolves.toMatchObject({ headline: valid.headline })
    expect(request).toHaveBeenCalledWith(
      "https://api.anthropic.com/v1/messages",
      expect.any(Object)
    )
  })

  it("rejects an injected number", async () => {
    const request = jest.fn().mockResolvedValue(response({ ...valid, headline: "Fuel Ratio 999" }))
    const adapter = new ClaudeNarrationAdapter(
      new ConfigService({ ANTHROPIC_API_KEY: "test" }),
      request
    )

    await expect(adapter.narrate(payload)).rejects.toMatchObject({
      name: "INSIGHT_NUMERIC_VIOLATION",
    })
  })

  it("[D14] degrades provider failures to a typed error", async () => {
    const request = jest.fn().mockRejectedValue(new Error("network unavailable"))
    const adapter = new ClaudeNarrationAdapter(
      new ConfigService({ ANTHROPIC_API_KEY: "test" }),
      request
    )

    await expect(adapter.narrate(payload)).rejects.toMatchObject({ name: "CLAUDE_PROVIDER_ERROR" })
  })

  it("fails before network access when the provider is unavailable", async () => {
    const request = jest.fn()
    const adapter = new ClaudeNarrationAdapter(new ConfigService(), request)

    await expect(adapter.narrate(payload)).rejects.toMatchObject({ name: "CLAUDE_PROVIDER_ERROR" })
    expect(request).not.toHaveBeenCalled()
  })
})
