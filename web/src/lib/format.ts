export type Locale = "id-ID" | "en-US"

/** A figure that could not be computed renders as this, never as 0. */
export const EMPTY_VALUE = "—"

export const UNIT = {
  fr: "L/BCM",
  liters: "L",
  bcm: "BCM",
  lPerHr: "L/hr",
  bcmPerHr: "BCM/hr",
  co2e: "kg CO₂e",
  km: "km",
  hr: "hr",
} as const

type Figure = number | null | undefined

function isPresent(value: Figure): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function decimal(value: number, locale: Locale, min: number, max: number): string {
  return value.toLocaleString(locale, {
    minimumFractionDigits: min,
    maximumFractionDigits: max,
  })
}

function withUnit(text: string, unit: string): string {
  return `${text} ${unit}`
}

/** Fuel Ratio, 3 decimals. Tooltips may show more via formatFrPrecise. */
export function formatFr(value: Figure, locale: Locale = "id-ID"): string {
  if (!isPresent(value)) return EMPTY_VALUE
  return withUnit(decimal(value, locale, 3, 3), UNIT.fr)
}

/** Full stored precision, for tooltips and audit views. */
export function formatFrPrecise(value: Figure, locale: Locale = "id-ID"): string {
  if (!isPresent(value)) return EMPTY_VALUE
  return withUnit(decimal(value, locale, 6, 6), UNIT.fr)
}

export function formatLiters(value: Figure, locale: Locale = "id-ID"): string {
  if (!isPresent(value)) return EMPTY_VALUE
  return withUnit(decimal(value, locale, 0, 0), UNIT.liters)
}

export function formatBcm(value: Figure, locale: Locale = "id-ID"): string {
  if (!isPresent(value)) return EMPTY_VALUE
  return withUnit(decimal(value, locale, 0, 0), UNIT.bcm)
}

export function formatCo2e(value: Figure, locale: Locale = "id-ID"): string {
  if (!isPresent(value)) return EMPTY_VALUE
  return withUnit(decimal(value, locale, 0, 0), UNIT.co2e)
}

export function formatLPerHr(value: Figure, locale: Locale = "id-ID"): string {
  if (!isPresent(value)) return EMPTY_VALUE
  return withUnit(decimal(value, locale, 1, 1), UNIT.lPerHr)
}

export function formatBcmPerHr(value: Figure, locale: Locale = "id-ID"): string {
  if (!isPresent(value)) return EMPTY_VALUE
  return withUnit(decimal(value, locale, 2, 2), UNIT.bcmPerHr)
}

export function formatKm(value: Figure, locale: Locale = "id-ID"): string {
  if (!isPresent(value)) return EMPTY_VALUE
  return withUnit(decimal(value, locale, 1, 1), UNIT.km)
}

export function formatHours(value: Figure, locale: Locale = "id-ID"): string {
  if (!isPresent(value)) return EMPTY_VALUE
  return withUnit(decimal(value, locale, 1, 1), UNIT.hr)
}

export function formatIdr(value: Figure, locale: Locale = "id-ID"): string {
  if (!isPresent(value)) return EMPTY_VALUE
  return value.toLocaleString(locale, {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
}

/** Percentages carry 1 decimal. Pass signed for deviations, where direction is the point. */
export function formatPct(
  value: Figure,
  locale: Locale = "id-ID",
  options: { signed?: boolean } = {}
): string {
  if (!isPresent(value)) return EMPTY_VALUE
  if (!options.signed) return `${decimal(value, locale, 1, 1)}%`
  const sign = value > 0 ? "+" : value < 0 ? "-" : ""
  return `${sign}${decimal(Math.abs(value), locale, 1, 1)}%`
}

export function formatInt(value: Figure, locale: Locale = "id-ID"): string {
  if (!isPresent(value)) return EMPTY_VALUE
  return decimal(value, locale, 0, 0)
}

/** Axis and tile labels where the full number would not fit. */
export function formatCompact(value: Figure, locale: Locale = "id-ID"): string {
  if (!isPresent(value)) return EMPTY_VALUE
  return value.toLocaleString(locale, {
    notation: "compact",
    maximumFractionDigits: 1,
  })
}

function compactWithUnit(value: Figure, unit: string, locale: Locale): string {
  const compact = formatCompact(value, locale)
  return compact === EMPTY_VALUE ? compact : withUnit(compact, unit)
}

export function formatCompactLiters(value: Figure, locale: Locale = "id-ID"): string {
  return compactWithUnit(value, UNIT.liters, locale)
}

export function formatCompactBcm(value: Figure, locale: Locale = "id-ID"): string {
  return compactWithUnit(value, UNIT.bcm, locale)
}

export function formatCompactCo2e(value: Figure, locale: Locale = "id-ID"): string {
  return compactWithUnit(value, UNIT.co2e, locale)
}

export function formatCompactIdr(value: Figure, locale: Locale = "id-ID"): string {
  if (!isPresent(value)) return EMPTY_VALUE
  return value.toLocaleString(locale, {
    style: "currency",
    currency: "IDR",
    notation: "compact",
    maximumFractionDigits: 1,
  })
}

/** Prefix a formatted figure with its direction, for delta chips. */
export function formatSigned(
  value: Figure,
  format: (v: Figure, locale: Locale) => string,
  locale: Locale = "id-ID"
): string {
  if (!isPresent(value)) return EMPTY_VALUE
  const body = format(Math.abs(value), locale)
  if (value === 0) return body
  return `${value > 0 ? "+" : "-"}${body}`
}
