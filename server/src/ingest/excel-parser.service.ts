import { BadRequestException, Injectable } from "@nestjs/common"
import * as XLSX from "xlsx"

import type { IngestRowDto } from "./dto/ingest-payload.dto"

export interface ParsedExcelFile {
  rawRows: Array<Record<string, unknown>>
  rows: IngestRowDto[]
}

const aliases: Record<string, keyof IngestRowDto> = {
  asset: "assetId",
  asset_id: "assetId",
  assetid: "assetId",
  fuel: "fuelLiters",
  fuel_liters: "fuelLiters",
  fuelliters: "fuelLiters",
  hour: "hour",
  operating_hours: "operatingHours",
  operatinghours: "operatingHours",
  production_bcm: "productionBcm",
  productionbcm: "productionBcm",
  qty: "qtyUnits",
  qty_units: "qtyUnits",
  qtyunits: "qtyUnits",
  rit: "ritCount",
  rit_count: "ritCount",
  ritcount: "ritCount",
  shortfall_reason: "shortfallReason",
  shortfallreason: "shortfallReason",
  unit: "unitType",
  unit_type: "unitType",
  unittype: "unitType",
  notes: "notes",
}

function key(value: unknown): string {
  return textValue(value)
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
}

function numberValue(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  if (typeof value !== "string" && typeof value !== "number") return null
  const parsed = Number(String(value).trim().replace(",", "."))
  return Number.isFinite(parsed) ? parsed : null
}

function textValue(value: unknown): string {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean")
    return String(value)
  return ""
}

function hasRecognizedSignature(buffer: Buffer): boolean {
  const isZip = buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))
  const isLegacyWorkbook = buffer
    .subarray(0, 8)
    .equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))
  const text = buffer.toString("utf8")
  const isCsv = text.includes("\n") && (text.includes(",") || text.includes("\t"))
  return isZip || isLegacyWorkbook || isCsv
}

function containsFormulaOrExternalReference(workbook: XLSX.WorkBook): boolean {
  if ((workbook as XLSX.WorkBook & { ExternalLinks?: unknown }).ExternalLinks !== undefined)
    return true
  return workbook.SheetNames.some((sheetName) => {
    const sheet = workbook.Sheets[sheetName]
    if (sheet === undefined) return false
    return Object.values(sheet).some((cell) => {
      if (typeof cell !== "object" || cell === null) return false
      const formula = (cell as { f?: unknown }).f
      return typeof formula === "string" && formula.trim() !== ""
    })
  })
}

@Injectable()
export class ExcelParserService {
  parse(buffer: Buffer): ParsedExcelFile {
    if (buffer.length === 0) return { rawRows: [], rows: [] }
    try {
      if (!hasRecognizedSignature(buffer)) throw new Error("Unrecognized file signature")
      const workbook = XLSX.read(buffer, {
        bookDeps: false,
        cellDates: true,
        cellFormula: true,
        type: "buffer",
      })
      if (containsFormulaOrExternalReference(workbook))
        throw new Error("Formulas and external workbook references are not allowed")
      const firstSheet = workbook.Sheets[workbook.SheetNames[0] ?? ""]
      if (firstSheet === undefined) throw new Error("Workbook has no sheets")
      const records = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
        defval: null,
        raw: true,
      })
      return { rawRows: records, rows: records.map((record) => this.mapRow(record)) }
    } catch {
      throw new BadRequestException({
        code: "FILE_PARSE_FAILED",
        message: "The uploaded file could not be parsed",
      })
    }
  }

  private mapRow(record: Record<string, unknown>): IngestRowDto {
    const mapped: Record<string, unknown> = {}
    for (const [rawKey, value] of Object.entries(record)) {
      const field = aliases[key(rawKey)]
      if (field === undefined) continue
      mapped[field] = field === "unitType" || field === "assetId" ? textValue(value) : value
    }
    for (const field of [
      "hour",
      "qtyUnits",
      "operatingHours",
      "fuelLiters",
      "productionBcm",
      "ritCount",
    ] as const) {
      if (field in mapped) mapped[field] = numberValue(mapped[field])
    }
    return mapped as unknown as IngestRowDto
  }
}
