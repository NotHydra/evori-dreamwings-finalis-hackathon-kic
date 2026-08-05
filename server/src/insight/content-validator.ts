import type { InsightContent, InsightPayload } from "./insight.types"

const levers = new Set(["productivity", "population", "fuel_rate", "data_quality"])
const severities = new Set(["info", "warning", "critical"])
const prohibited =
  /tuduh|menuduh|pelanggaran|penalti|denda|kontrak|komersial|commercial|claim|klaim/i

function sentenceCount(value: string): number {
  return value
    .split(/[.!?]+/)
    .map((item) => item.trim())
    .filter(Boolean).length
}

function pathExists(payload: InsightPayload, path: string): boolean {
  const parts = path.split(".")
  let current: unknown = payload
  for (const part of parts) {
    if (typeof current !== "object" || current === null || !(part in current)) return false
    current = (current as Record<string, unknown>)[part]
  }
  return true
}

export function validateInsightContent(content: unknown, payload: InsightPayload): InsightContent {
  if (typeof content !== "object" || content === null) throw new Error("Malformed insight content")
  const value = content as Record<string, unknown>
  if (typeof value.headline !== "string" || value.headline.length > 120)
    throw new Error("Insight headline is invalid")
  if (
    typeof value.diagnosis !== "string" ||
    sentenceCount(value.diagnosis) < 2 ||
    sentenceCount(value.diagnosis) > 4
  )
    throw new Error("Insight diagnosis must contain two to four sentences")
  if (typeof value.primary_lever !== "string" || !levers.has(value.primary_lever))
    throw new Error("Insight primary lever is invalid")
  if (
    !Array.isArray(value.findings) ||
    !Array.isArray(value.recommended_checks) ||
    !Array.isArray(value.caveats)
  )
    throw new Error("Insight arrays are invalid")
  if (value.recommended_checks.some((item) => typeof item !== "string" || prohibited.test(item)))
    throw new Error("Insight recommended checks are not investigative")
  for (const finding of value.findings) {
    if (typeof finding !== "object" || finding === null)
      throw new Error("Insight finding is invalid")
    const row = finding as Record<string, unknown>
    if (
      typeof row.observation !== "string" ||
      typeof row.lever !== "string" ||
      !levers.has(row.lever) ||
      typeof row.severity !== "string" ||
      !severities.has(row.severity) ||
      !Array.isArray(row.cites) ||
      row.cites.some((cite) => typeof cite !== "string" || !pathExists(payload, cite))
    )
      throw new Error("Insight finding is invalid")
  }
  if (!["high", "medium", "low"].includes(String(value.confidence)))
    throw new Error("Insight confidence is invalid")
  if (value.caveats.some((item) => typeof item !== "string" || prohibited.test(item)))
    throw new Error("Insight caveats are invalid")
  return value as unknown as InsightContent
}
