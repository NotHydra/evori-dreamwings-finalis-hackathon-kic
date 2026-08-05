import { addDays, toBusinessDate } from "@/lib/period"

import type { Batch, IngestException, MissingBatch, ReviewItem } from "../types"
import { DEMO_TODAY } from "./constants"
import { contractors, unitTypeByCode } from "./reference"

const today = new Date(`${DEMO_TODAY}T00:00:00`)

function dateBack(days: number): string {
  return toBusinessDate(addDays(today, -days))
}

interface BatchSeed {
  contractorId: string
  daysBack: number
  shift: "1" | "2"
  status: Batch["status"]
  total: number
  rejected: number
}

// Recent history, with one batch deliberately left open so the review queue is never empty.
const BATCH_SEEDS: BatchSeed[] = [
  {
    contractorId: "ctr-a",
    daysBack: 0,
    shift: "1",
    status: "needs_review",
    total: 312,
    rejected: 7,
  },
  { contractorId: "ctr-b", daysBack: 0, shift: "1", status: "accepted", total: 264, rejected: 0 },
  { contractorId: "ctr-c", daysBack: 0, shift: "1", status: "parsing", total: 0, rejected: 0 },
  { contractorId: "ctr-a", daysBack: 1, shift: "2", status: "accepted", total: 308, rejected: 0 },
  { contractorId: "ctr-a", daysBack: 1, shift: "1", status: "accepted", total: 310, rejected: 0 },
  {
    contractorId: "ctr-b",
    daysBack: 1,
    shift: "2",
    status: "needs_review",
    total: 259,
    rejected: 3,
  },
  { contractorId: "ctr-b", daysBack: 1, shift: "1", status: "accepted", total: 262, rejected: 0 },
  { contractorId: "ctr-c", daysBack: 1, shift: "2", status: "accepted", total: 148, rejected: 0 },
  { contractorId: "ctr-c", daysBack: 1, shift: "1", status: "accepted", total: 151, rejected: 0 },
  {
    contractorId: "ctr-a",
    daysBack: 2,
    shift: "2",
    status: "superseded",
    total: 305,
    rejected: 12,
  },
  { contractorId: "ctr-a", daysBack: 2, shift: "1", status: "accepted", total: 309, rejected: 0 },
  { contractorId: "ctr-b", daysBack: 2, shift: "2", status: "accepted", total: 261, rejected: 0 },
  { contractorId: "ctr-b", daysBack: 2, shift: "1", status: "rejected", total: 0, rejected: 0 },
  { contractorId: "ctr-c", daysBack: 2, shift: "1", status: "accepted", total: 149, rejected: 0 },
  { contractorId: "ctr-a", daysBack: 3, shift: "2", status: "accepted", total: 307, rejected: 0 },
  { contractorId: "ctr-a", daysBack: 3, shift: "1", status: "accepted", total: 311, rejected: 0 },
  { contractorId: "ctr-b", daysBack: 3, shift: "2", status: "accepted", total: 260, rejected: 0 },
  { contractorId: "ctr-b", daysBack: 3, shift: "1", status: "accepted", total: 263, rejected: 0 },
  { contractorId: "ctr-c", daysBack: 3, shift: "2", status: "accepted", total: 150, rejected: 0 },
  { contractorId: "ctr-c", daysBack: 3, shift: "1", status: "accepted", total: 147, rejected: 0 },
]

const contractorName = (id: string) => contractors.find((c) => c.id === id)?.name ?? id

export const batches: Batch[] = BATCH_SEEDS.map((seed, index) => {
  const businessDate = dateBack(seed.daysBack)
  const inFlight = seed.status === "parsing" || seed.status === "uploaded"
  return {
    id: `bt-${String(index + 1).padStart(3, "0")}`,
    contractorId: seed.contractorId,
    contractorName: contractorName(seed.contractorId),
    businessDate,
    shift: seed.shift,
    source: "excel_import",
    status: seed.status,
    fileName: `${seed.contractorId.toUpperCase()}_${businessDate}_S${seed.shift}.xlsx`,
    rowCountTotal: seed.total,
    rowCountAccepted: seed.total - seed.rejected,
    rowCountRejected: seed.rejected,
    supersedesId: seed.status === "superseded" ? null : null,
    importedBy: "Rani Puspita",
    startedAt: `${businessDate}T${seed.shift === "1" ? "18" : "06"}:12:00Z`,
    completedAt: inFlight ? null : `${businessDate}T${seed.shift === "1" ? "18" : "06"}:14:31Z`,
  }
})

// The batch that replaced the superseded one keeps the link, so both stay reconstructable.
const replacement = batches.find((b) => b.contractorId === "ctr-a" && b.status === "accepted")
const superseded = batches.find((b) => b.status === "superseded")
if (replacement && superseded) replacement.supersedesId = superseded.id

interface ExceptionSeed {
  batchIndex: number
  code: string
  severity: IngestException["severity"]
  field: string | null
  rawValue: string | null
  message: string
  rowNumber: number
}

/**
 * Every planted hazard from the source data appears here, so the pipeline can be shown
 * catching what the original spreadsheet silently swallowed.
 */
const EXCEPTION_SEEDS: ExceptionSeed[] = [
  {
    batchIndex: 0,
    code: "UNIT_UNKNOWN",
    severity: "critical",
    field: "unit_type",
    rawValue: "HD7857OTD",
    message: "Nama unit tidak cocok dengan tipe kanonik mana pun. Baris dikarantina.",
    rowNumber: 41,
  },
  {
    batchIndex: 0,
    code: "UNIT_AMBIGUOUS",
    severity: "critical",
    field: "unit_type",
    rawValue: "DREDGER 12/1",
    message: "Kandidat terkuat DREDGER 12/10 dengan skor 0.91, di bawah ambang otomatis.",
    rowNumber: 88,
  },
  {
    batchIndex: 0,
    code: "FC_ABOVE_HIGH",
    severity: "warning",
    field: "fuel_liters",
    rawValue: "1440",
    message: "Konsumsi tersirat 120.0 L/hr melewati batas High 93 L/hr untuk HD7857.",
    rowNumber: 112,
  },
  {
    batchIndex: 0,
    code: "FC_ABOVE_HIGH",
    severity: "warning",
    field: "fuel_liters",
    rawValue: "1308",
    message: "Konsumsi tersirat 109.0 L/hr melewati batas High 93 L/hr untuk HD7857.",
    rowNumber: 118,
  },
  {
    batchIndex: 0,
    code: "SPO_MISSING",
    severity: "warning",
    field: "unit_type",
    rawValue: "EGS380-6",
    message: "Tidak ada rentang konsumsi efektif untuk tipe ini. Baseline tidak tersedia.",
    rowNumber: 203,
  },
  {
    batchIndex: 0,
    code: "RIT_MISSING",
    severity: "warning",
    field: "rit_count",
    rawValue: null,
    message: "Baris hauling tanpa jumlah rit. Produktivitas per rit tidak dapat diturunkan.",
    rowNumber: 57,
  },
  {
    batchIndex: 0,
    code: "SHORTFALL_REASON_MISSING",
    severity: "warning",
    field: "shortfall_reason",
    rawValue: null,
    message: "Produksi jauh di bawah baseline tanpa alasan yang menyertai.",
    rowNumber: 73,
  },
  {
    batchIndex: 5,
    code: "NEGATIVE_VALUE",
    severity: "critical",
    field: "qty_units",
    rawValue: "-3",
    message: "Jumlah unit negatif. Baris dikarantina.",
    rowNumber: 19,
  },
  {
    batchIndex: 5,
    code: "QTY_SPIKE",
    severity: "warning",
    field: "qty_units",
    rawValue: "68",
    message: "Populasi 3x median 7 hari terakhir untuk GD825A2.",
    rowNumber: 44,
  },
  {
    batchIndex: 5,
    code: "HOURS_IMPLAUSIBLE",
    severity: "critical",
    field: "operating_hours",
    rawValue: "31.5",
    message: "Jam operasi melebihi jumlah unit dikali satu jam pada baris per jam.",
    rowNumber: 91,
  },
]

export const ingestExceptions: IngestException[] = EXCEPTION_SEEDS.map((seed, index) => {
  const batch = batches[seed.batchIndex]
  return {
    id: index + 1,
    batchId: batch.id,
    code: seed.code,
    severity: seed.severity,
    field: seed.field,
    rawValue: seed.rawValue,
    message: seed.message,
    rowNumber: seed.rowNumber,
    status: "pending" as const,
    contractorName: batch.contractorName,
    createdAt: batch.startedAt,
  }
})

const unitId = (code: string) => unitTypeByCode.get(code)?.id ?? ""

/**
 * A truncation and an unknown name. Neither may auto-resolve: a confident guess on a
 * truncated code is exactly the failure mode this queue exists to prevent.
 */
export const reviewItems: ReviewItem[] = [
  {
    id: "ri-001",
    rawName: "DREDGER 12/1",
    normalizedName: "DREDGER121",
    occurrenceCount: 46,
    qtyAtStake: 2,
    contractors: ["PT Bara Mandiri Utama"],
    candidates: [
      {
        unitTypeId: unitId("DREDGER 12/10"),
        code: "DREDGER 12/10",
        score: 0.91,
        reason: "Trigram tinggi, namun urutan digit berbeda (121 versus 1210)",
      },
      {
        unitTypeId: unitId("DREDGERPUMP"),
        code: "DREDGERPUMP",
        score: 0.62,
        reason: "Prefiks sama, angka model tidak cocok",
      },
    ],
    status: "pending",
    createdAt: `${dateBack(0)}T18:12:04Z`,
  },
  {
    id: "ri-002",
    rawName: "HD7857OTD",
    normalizedName: "HD7857OTD",
    occurrenceCount: 12,
    qtyAtStake: null,
    contractors: ["PT Bara Mandiri Utama"],
    candidates: [
      {
        unitTypeId: unitId("HD7857WT"),
        code: "HD7857WT",
        score: 0.68,
        reason: "Prefiks HD7857 sama, sufiks tidak dikenal",
      },
    ],
    status: "pending",
    createdAt: `${dateBack(0)}T18:12:04Z`,
  },
  {
    id: "ri-003",
    rawName: "MF420E",
    normalizedName: "MF420E",
    occurrenceCount: 8,
    qtyAtStake: 3,
    contractors: ["PT Sinar Tambang Nusantara"],
    candidates: [
      { unitTypeId: unitId("MF420E"), code: "MF420E", score: 0.94, reason: "Cocok persis" },
      {
        unitTypeId: unitId("MF420EX"),
        code: "MF420EX",
        score: 0.89,
        reason: "Selisih satu karakter",
      },
      {
        unitTypeId: unitId("MF420EXHV"),
        code: "MF420EXHV",
        score: 0.85,
        reason: "Prefiks sama, sufiks lebih panjang",
      },
    ],
    status: "pending",
    createdAt: `${dateBack(1)}T06:09:44Z`,
  },
  {
    id: "ri-004",
    rawName: "D85ESS-2",
    normalizedName: "D85ESS2",
    occurrenceCount: 63,
    qtyAtStake: 3,
    contractors: ["PT Bara Mandiri Utama", "PT Karya Bumi Sejahtera"],
    candidates: [
      {
        unitTypeId: unitId("D85ESS2"),
        code: "D85ESS2",
        score: 1,
        reason: "Cocok persis setelah normalisasi tanda hubung",
      },
    ],
    status: "resolved",
    createdAt: `${dateBack(3)}T06:04:12Z`,
  },
  {
    id: "ri-005",
    rawName: "RF-85MW",
    normalizedName: "RF85MW",
    occurrenceCount: 120,
    qtyAtStake: 5,
    contractors: ["PT Bara Mandiri Utama", "PT Sinar Tambang Nusantara"],
    candidates: [
      {
        unitTypeId: unitId("RF85MW"),
        code: "RF85MW",
        score: 1,
        reason: "Cocok persis setelah normalisasi tanda hubung",
      },
    ],
    status: "resolved",
    createdAt: `${dateBack(3)}T06:04:12Z`,
  },
  {
    id: "ri-006",
    rawName: "TRAILER PARKIR",
    normalizedName: "TRAILERPARKIR",
    occurrenceCount: 2,
    qtyAtStake: null,
    contractors: ["PT Karya Bumi Sejahtera"],
    candidates: [],
    status: "dismissed",
    createdAt: `${dateBack(2)}T18:22:10Z`,
  },
]

/** Shift 2 never arrived for KTR-C. A gap is itself a finding. */
export const missingBatches: MissingBatch[] = [
  {
    contractorId: "ctr-c",
    contractorName: contractorName("ctr-c"),
    businessDate: dateBack(2),
    shift: "2",
  },
]
