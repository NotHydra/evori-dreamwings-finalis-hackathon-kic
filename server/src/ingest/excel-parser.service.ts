import { BadRequestException, Injectable } from "@nestjs/common"
import * as XLSX from "xlsx"

import type { IngestRowDto } from "./dto/ingest-payload.dto"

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

@Injectable()
export class ExcelParserService {
  parse(buffer: Buffer): IngestRowDto[] {
    try {
      const workbook = XLSX.read(buffer, { cellDates: true, type: "buffer" })
      const firstSheet = workbook.Sheets[workbook.SheetNames[0] ?? ""]
      if (firstSheet === undefined) throw new Error("Workbook has no sheets")
      const records = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
        defval: null,
        raw: true,
      })
      return records.map((record) => this.mapRow(record))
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
