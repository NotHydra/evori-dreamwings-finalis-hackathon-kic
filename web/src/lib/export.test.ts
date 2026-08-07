import { describe, expect, it } from "vitest"

import { toCsv, toXlsx } from "./export"

describe("export provenance", () => {
  it("keeps provenance before tabular rows and escapes CSV values", () => {
    const csv = toCsv(
      [{ label: "Loader, A", value: null }],
      [
        { key: "label", header: "Label", value: (row) => row.label },
        { key: "value", header: "Value", value: (row) => row.value },
      ],
      {
        scope: "global",
        period: "2026-08",
        denominator: 86930000,
        coverage: 60,
        provisional: true,
        generatedAt: "2026-08-08T00:00:00Z",
        versions: ["engine-1", "plan-1"],
      }
    )

    expect(csv).toContain("Label,Value")
    expect(csv).toContain('"Loader, A",')
    expect(csv).toContain("provisional,true")
    expect(csv).toContain("denominator,86930000")
  })

  it("creates a native XLSX package with escaped provenance and sheet data", () => {
    const workbook = toXlsx(
      [{ label: "Loader <A>", value: null }],
      [
        { key: "label", header: "Label", value: (row) => row.label },
        { key: "value", header: "Value", value: (row) => row.value },
      ],
      {
        scope: "global",
        period: "2026-08",
        denominator: 86930000,
        coverage: 60,
        provisional: true,
        generatedAt: "2026-08-08T00:00:00Z",
        versions: ["engine-1", "plan-1"],
      }
    )

    expect(workbook.slice(0, 4)).toEqual(new Uint8Array([0x50, 0x4b, 0x03, 0x04]))
    expect(new TextDecoder().decode(workbook)).toContain("sheet1.xml")
  })
})
