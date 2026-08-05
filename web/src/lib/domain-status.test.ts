import { describe, expect, it } from "vitest"

import { BATCH_STATUSES, REVIEW_STATUSES, SEVERITIES } from "./domain"
import {
  batchStatusBadge,
  frDeviationBadge,
  reviewStatusBadge,
  severityBadge,
} from "./domain-status"

describe("batch status", () => {
  it("maps every status onto its documented badge", () => {
    expect(batchStatusBadge("uploaded").status).toBe("draft")
    expect(batchStatusBadge("parsing").status).toBe("draft")
    expect(batchStatusBadge("validating").status).toBe("draft")
    expect(batchStatusBadge("needs_review").status).toBe("watch")
    expect(batchStatusBadge("accepted").status).toBe("normal")
    expect(batchStatusBadge("rejected").status).toBe("critical")
    expect(batchStatusBadge("superseded").status).toBe("draft")
  })

  it("gives states that share a colour distinct labels", () => {
    const collapsed = ["uploaded", "parsing", "validating", "superseded"] as const
    const labels = collapsed.map((s) => batchStatusBadge(s).labelKey)
    expect(new Set(labels).size).toBe(collapsed.length)
  })
})

describe("review status and severity", () => {
  it("maps review statuses", () => {
    expect(reviewStatusBadge("pending").status).toBe("watch")
    expect(reviewStatusBadge("resolved").status).toBe("normal")
    expect(reviewStatusBadge("dismissed").status).toBe("draft")
  })

  it("maps severities", () => {
    expect(severityBadge("info").status).toBe("normal")
    expect(severityBadge("warning").status).toBe("watch")
    expect(severityBadge("critical").status).toBe("critical")
  })
})

describe("coverage of every enum member", () => {
  it("leaves no domain value without a badge", () => {
    for (const s of BATCH_STATUSES) expect(batchStatusBadge(s)).toBeDefined()
    for (const s of REVIEW_STATUSES) expect(reviewStatusBadge(s)).toBeDefined()
    for (const s of SEVERITIES) expect(severityBadge(s)).toBeDefined()
  })
})

describe("fuel ratio against baseline", () => {
  const thresholds = { tolerance: 0.05, alert: 0.15 }

  it("reads within tolerance as normal", () => {
    expect(frDeviationBadge(0.72, 0.703, thresholds)?.status).toBe("normal")
  })

  it("reads below baseline as normal", () => {
    expect(frDeviationBadge(0.6, 0.703, thresholds)?.status).toBe("normal")
  })

  it("reads the band between tolerance and alert as watch", () => {
    expect(frDeviationBadge(0.79, 0.703, thresholds)?.status).toBe("watch")
  })

  it("reads past the alert threshold as critical", () => {
    expect(frDeviationBadge(0.9, 0.703, thresholds)?.status).toBe("critical")
  })

  it("returns null rather than implying health when a side is missing", () => {
    expect(frDeviationBadge(null, 0.703, thresholds)).toBeNull()
    expect(frDeviationBadge(0.812, null, thresholds)).toBeNull()
    expect(frDeviationBadge(0.812, 0, thresholds)).toBeNull()
  })
})
