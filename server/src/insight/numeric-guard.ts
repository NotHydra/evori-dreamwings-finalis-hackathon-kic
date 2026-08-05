import type { InsightPayload } from "./insight.types"

export function numericTokens(value: string): string[] {
  return value.match(/(?<![A-Za-z])[-+]?\d[\d.,]*(?:%|\b)/g) ?? []
}

interface NormalizedNumber {
  value: number
  percent: boolean
}

function normalizeToken(token: string): NormalizedNumber | null {
  const percent = token.endsWith("%")
  const raw = token.replace(/%$/, "")
  const lastComma = raw.lastIndexOf(",")
  const lastDot = raw.lastIndexOf(".")
  let normalized = raw
  if (lastComma >= 0 && lastDot >= 0) {
    const decimalSeparator = lastComma > lastDot ? "," : "."
    const groupingSeparator = decimalSeparator === "," ? "." : ","
    normalized = raw.replaceAll(groupingSeparator, "").replace(decimalSeparator, ".")
  } else if (lastComma >= 0) {
    const decimals = raw.length - lastComma - 1
    normalized = decimals === 3 ? raw.replaceAll(",", "") : raw.replace(",", ".")
  } else if (lastDot >= 0) {
    const decimals = raw.length - lastDot - 1
    normalized = decimals === 3 ? raw.replaceAll(".", "") : raw
  }
  const value = Number(normalized)
  return Number.isFinite(value) ? { value, percent } : null
}

function payloadNumbers(payload: InsightPayload): NormalizedNumber[] {
  const result: NormalizedNumber[] = []
  for (const figure of Object.values(payload.figures)) {
    result.push({ value: figure.value, percent: figure.unit === "%" })
  }
  const visit = (value: unknown): void => {
    if (typeof value === "number" && Number.isFinite(value)) result.push({ value, percent: false })
    else if (Array.isArray(value)) value.forEach(visit)
    else if (typeof value === "object" && value !== null) Object.values(value).forEach(visit)
  }
  visit(payload.lever_attribution)
  visit(payload.context)
  return result
}

export function normalizeNumericToken(token: string): number | null {
  return normalizeToken(token)?.value ?? null
}

export function validateNumericTokens(output: string, payload: InsightPayload): string | null {
  const allowed = payloadNumbers(payload)
  for (const token of numericTokens(output)) {
    const normalized = normalizeToken(token)
    if (normalized === null) continue
    const matches = allowed.some(
      (candidate) =>
        candidate.percent === normalized.percent &&
        Math.abs(candidate.value - normalized.value) <=
          Math.max(1e-9, Math.abs(candidate.value) * 1e-9)
    )
    if (!matches) return token
  }
  return null
}
