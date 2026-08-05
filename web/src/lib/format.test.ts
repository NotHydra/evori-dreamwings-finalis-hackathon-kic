import { describe, expect, it } from "vitest"

import {
  EMPTY_VALUE,
  formatBcm,
  formatBcmPerHr,
  formatCompact,
  formatCompactBcm,
  formatCompactCo2e,
  formatCompactIdr,
  formatCompactLiters,
  formatFr,
  formatFrPrecise,
  formatIdr,
  formatInt,
  formatLiters,
  formatLPerHr,
  formatPct,
  formatSigned,
} from "./format"

describe("null handling", () => {
  it("renders the empty marker rather than zero for every figure type", () => {
    for (const format of [formatFr, formatLiters, formatBcm, formatIdr, formatPct, formatInt]) {
      expect(format(null)).toBe(EMPTY_VALUE)
      expect(format(undefined)).toBe(EMPTY_VALUE)
    }
  })

  it("treats a non-finite number as absent, not as a figure", () => {
    expect(formatFr(Number.NaN)).toBe(EMPTY_VALUE)
    expect(formatFr(Number.POSITIVE_INFINITY)).toBe(EMPTY_VALUE)
  })

  it("still renders a real zero, which is a measurement not a gap", () => {
    expect(formatLiters(0, "en-US")).toBe("0 L")
  })
})

describe("fuel ratio", () => {
  it("displays three decimals", () => {
    expect(formatFr(1.676682, "en-US")).toBe("1.677 L/BCM")
    expect(formatFr(0.7, "en-US")).toBe("0.700 L/BCM")
  })

  it("keeps six decimals for the precise variant", () => {
    expect(formatFrPrecise(1.676682, "en-US")).toBe("1.676682 L/BCM")
  })
})

describe("locale separators", () => {
  it("uses a dot for thousands in Indonesian and a comma in English", () => {
    expect(formatLiters(4238100, "id-ID")).toBe("4.238.100 L")
    expect(formatLiters(4238100, "en-US")).toBe("4,238,100 L")
  })

  it("swaps the decimal mark with the locale", () => {
    expect(formatFr(1.677, "id-ID")).toBe("1,677 L/BCM")
    expect(formatFr(1.677, "en-US")).toBe("1.677 L/BCM")
  })
})

describe("rate units", () => {
  it("shows one decimal for L/hr and two for BCM/hr", () => {
    expect(formatLPerHr(77, "en-US")).toBe("77.0 L/hr")
    expect(formatBcmPerHr(109.565217, "en-US")).toBe("109.57 BCM/hr")
  })
})

describe("percentages", () => {
  it("carries one decimal", () => {
    expect(formatPct(15.53, "en-US")).toBe("15.5%")
  })

  it("marks direction when signed", () => {
    expect(formatPct(15.5, "en-US", { signed: true })).toBe("+15.5%")
    expect(formatPct(-4.2, "en-US", { signed: true })).toBe("-4.2%")
    expect(formatPct(0, "en-US", { signed: true })).toBe("0.0%")
  })
})

describe("currency and compact", () => {
  it("renders IDR without fractional rupiah", () => {
    expect(formatIdr(55095300000, "en-US")).toContain("55,095,300,000")
    expect(formatIdr(55095300000, "en-US")).not.toContain(".00")
  })

  it("abbreviates for axis labels", () => {
    expect(formatCompact(4238100, "en-US")).toBe("4.2M")
  })

  it("keeps units on compact dashboard figures", () => {
    expect(formatCompactBcm(6780000, "en-US")).toBe("6.8M BCM")
    expect(formatCompactLiters(11367103, "en-US")).toBe("11.4M L")
    expect(formatCompactCo2e(30536434, "en-US")).toBe("30.5M kg CO₂e")
  })

  it("uses compact currency notation for dashboard figures", () => {
    expect(formatCompactIdr(147772339000, "en-US")).toBe("IDR 147.8B")
    expect(formatCompactIdr(null, "en-US")).toBe(EMPTY_VALUE)
  })
})

describe("signed figures", () => {
  it("prefixes direction and formats the magnitude", () => {
    expect(formatSigned(-0.081, formatFr, "en-US")).toBe("-0.081 L/BCM")
    expect(formatSigned(0.081, formatFr, "en-US")).toBe("+0.081 L/BCM")
    expect(formatSigned(0, formatFr, "en-US")).toBe("0.000 L/BCM")
    expect(formatSigned(null, formatFr, "en-US")).toBe(EMPTY_VALUE)
  })
})
