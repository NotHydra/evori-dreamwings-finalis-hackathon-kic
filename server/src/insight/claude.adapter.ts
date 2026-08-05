import { Inject, Injectable, Optional } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"

import { validateInsightContent } from "./content-validator"
import type { ClaudeAdapter, InsightContent, InsightPayload } from "./insight.types"
import { validateNumericTokens } from "./numeric-guard"

const SYSTEM_PROMPT = `Anda adalah mining operations analyst Kideco. Tulis insight dalam Bahasa Indonesia dengan technical terms Fuel Ratio, BCM, baseline, shift, dan SPO tetap dalam bahasa Inggris. Anda hanya boleh mengutip angka yang ada di payload. Jangan menghitung, mengestimasi, atau membuat angka baru. Hanya keluarkan JSON sesuai schema insight. Findings wajib mencantumkan path payload pada cites. Recommended checks hanya tindakan investigatif; jangan menuduh contractor dan jangan memberi rekomendasi komersial.`

export const CLAUDE_REQUEST = "CLAUDE_REQUEST"

export class ClaudeProviderError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "CLAUDE_PROVIDER_ERROR"
  }
}

@Injectable()
export class ClaudeNarrationAdapter implements ClaudeAdapter {
  private readonly request: typeof fetch

  constructor(
    private readonly config: ConfigService,
    @Optional() @Inject(CLAUDE_REQUEST) request?: typeof fetch
  ) {
    this.request = request ?? fetch
  }

  async narrate(payload: InsightPayload): Promise<InsightContent> {
    const key = this.config.get<string>("ANTHROPIC_API_KEY")
    if (key === undefined || key.trim() === "")
      throw new ClaudeProviderError("Claude API key is missing")
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 8_000)
    try {
      const response = await this.request("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
          "x-api-key": key,
        },
        body: JSON.stringify({
          model: this.config.get<string>("LLM_MODEL") ?? "claude-sonnet-5",
          max_tokens: 1024,
          system: SYSTEM_PROMPT,
          tools: [
            {
              name: "emit_insight",
              description: "Emit the validated insight JSON",
              input_schema: {
                type: "object",
                required: [
                  "headline",
                  "diagnosis",
                  "primary_lever",
                  "findings",
                  "recommended_checks",
                  "confidence",
                  "caveats",
                ],
                properties: {
                  headline: { type: "string" },
                  diagnosis: { type: "string" },
                  primary_lever: {
                    type: "string",
                    enum: ["productivity", "population", "fuel_rate", "data_quality"],
                  },
                  findings: { type: "array" },
                  recommended_checks: { type: "array", items: { type: "string" } },
                  confidence: { type: "string", enum: ["high", "medium", "low"] },
                  caveats: { type: "array", items: { type: "string" } },
                },
              },
            },
          ],
          tool_choice: { type: "tool", name: "emit_insight" },
          messages: [{ role: "user", content: JSON.stringify(payload) }],
        }),
      })
      if (!response.ok) throw new ClaudeProviderError(`Claude returned HTTP ${response.status}`)
      const body = (await response.json()) as {
        content?: Array<{ type?: string; input?: unknown; text?: string }>
      }
      const tool = body.content?.find((item) => item.type === "tool_use")
      const text = body.content?.find((item) => item.type === "text")?.text
      let parsed: unknown = tool?.input
      if (parsed === undefined && text !== undefined) parsed = JSON.parse(text)
      if (parsed === undefined) throw new ClaudeProviderError("Claude returned malformed JSON")
      const violation = validateNumericTokens(JSON.stringify(parsed), payload)
      if (violation !== null) {
        const error = new ClaudeProviderError(`INSIGHT_NUMERIC_VIOLATION: ${violation}`)
        error.name = "INSIGHT_NUMERIC_VIOLATION"
        throw error
      }
      return validateInsightContent(parsed, payload)
    } catch (error) {
      if (error instanceof ClaudeProviderError) throw error
      if (error instanceof Error && error.name === "AbortError")
        throw new ClaudeProviderError("Claude request timed out")
      throw new ClaudeProviderError(
        error instanceof Error ? error.message : "Claude request failed"
      )
    } finally {
      clearTimeout(timeout)
    }
  }
}
