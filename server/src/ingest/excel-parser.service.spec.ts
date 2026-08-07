import * as XLSX from "xlsx"

import { ExcelParserService } from "./excel-parser.service"

function workbookBuffer(rows: unknown[][]): Buffer {
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), "Import")
  return XLSX.write(workbook, { bookType: "xlsx", type: "buffer" }) as Buffer
}

describe("ExcelParserService", () => {
  const parser = new ExcelParserService()

  it("maps supported header aliases and normalizes numeric cells", () => {
    const parsed = parser.parse(
      workbookBuffer([
        [
          "UNIT TYPE",
          "Asset-ID",
          "HOUR",
          "QTY-UNITS",
          "OPERATING HOURS",
          "FUEL-LITERS",
          "PRODUCTION BCM",
          "RIT COUNT",
          "EXTRA COLUMN",
        ],
        [" HD7857 ", "asset-1", "7", "10", "1,5", "120.25", "500", "30", "kept"],
      ])
    )

    expect(parsed.rows).toEqual([
      {
        assetId: "asset-1",
        fuelLiters: 120.25,
        hour: 7,
        operatingHours: 1.5,
        productionBcm: 500,
        qtyUnits: 10,
        ritCount: 30,
        unitType: " HD7857 ",
      },
    ])
    expect(parsed.rawRows[0]).toMatchObject({ "EXTRA COLUMN": "kept" })
  })

  it("preserves null numeric cells for downstream validation", () => {
    const parsed = parser.parse(
      workbookBuffer([
        ["unit", "hour", "fuel"],
        ["HD7857", null, null],
      ])
    )

    expect(parsed.rows).toEqual([{ fuelLiters: null, hour: null, unitType: "HD7857" }])
  })

  it("returns no rows for an empty workbook payload", () => {
    expect(parser.parse(Buffer.alloc(0))).toEqual({ rawRows: [], rows: [] })
  })
})
