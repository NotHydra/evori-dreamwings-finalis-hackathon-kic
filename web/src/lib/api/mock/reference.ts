import type {
  Availability,
  Contractor,
  FuelPrice,
  FuelRange,
  MonthlyPlan,
  UnitAlias,
  UnitProfile,
  UnitType,
} from "../types"
import { FUEL_PRICE_IDR_PER_LITER, HAULER } from "./constants"

export const contractors: Contractor[] = [
  { id: "ctr-a", code: "KTR-A", name: "PT Bara Mandiri Utama", isActive: true },
  { id: "ctr-b", code: "KTR-B", name: "PT Sinar Tambang Nusantara", isActive: true },
  { id: "ctr-c", code: "KTR-C", name: "PT Karya Bumi Sejahtera", isActive: true },
]

interface Seed {
  code: string
  displayName: string
  activity: UnitType["activity"]
  itemClass: string
  payloadBcm?: number
  flowM3PerHr?: number
  /** Absent means the reference document carries no range for this type. */
  range?: [low: number, mid: number, high: number]
  conflicts?: number[]
  sourceNote?: string
  productivityBcmPerHr?: number
  qty: number
}

// Fleet, rates and productivities are the verified model's corrected figures.
const SEEDS: Seed[] = [
  {
    code: "EX2600-6",
    displayName: "EX2600-6 (Hitachi)",
    activity: "loading",
    itemClass: "Excavator OB",
    range: [145, 187, 230],
    productivityBcmPerHr: 920,
    qty: 3,
  },
  {
    code: "PC1250-11R",
    displayName: "PC1250-11R",
    activity: "loading",
    itemClass: "Excavator OB",
    range: [48, 59, 81],
    productivityBcmPerHr: 310,
    qty: 18,
  },
  {
    code: "PC1250SP8",
    displayName: "PC1250SP8",
    activity: "loading",
    itemClass: "Excavator OB",
    range: [52, 64, 87],
    productivityBcmPerHr: 320,
    qty: 12,
  },
  {
    code: "PC2000-11R",
    displayName: "PC2000-11R",
    activity: "loading",
    itemClass: "Excavator OB",
    range: [84, 100, 147],
    productivityBcmPerHr: 820,
    qty: 18,
  },
  {
    code: "PC2000-8",
    displayName: "PC2000-8",
    activity: "loading",
    itemClass: "Excavator OB",
    range: [84, 100, 147],
    productivityBcmPerHr: 480,
    qty: 16,
  },
  {
    code: "PC3400",
    displayName: "PC3400",
    activity: "loading",
    itemClass: "Excavator OB",
    range: [145, 195, 235],
    productivityBcmPerHr: 940,
    qty: 2,
  },
  {
    code: "PC3400EX11",
    displayName: "PC3400EX11",
    activity: "loading",
    itemClass: "Excavator OB",
    range: [145, 195, 235],
    sourceNote: "No dedicated reference entry; PC3400 class rate applied and flagged",
    productivityBcmPerHr: 1160,
    qty: 1,
  },
  {
    code: "HD7857",
    displayName: "HD785-7",
    activity: "hauling",
    itemClass: "Dump Truck OB",
    payloadBcm: HAULER.payloadBcm,
    range: [58, 77, 93],
    qty: 400,
  },
  {
    code: "HD7858",
    displayName: "HD785-8",
    activity: "hauling",
    itemClass: "Dump Truck OB",
    payloadBcm: HAULER.payloadBcm,
    range: [58, 77, 93],
    qty: 15,
  },
  {
    code: "CAT14M3",
    displayName: "CAT 14M3",
    activity: "supporting",
    itemClass: "Grader",
    range: [11, 16, 23],
    conflicts: [25],
    qty: 3,
  },
  {
    code: "D155-6",
    displayName: "D155-6",
    activity: "supporting",
    itemClass: "Dozer",
    range: [17, 29, 40],
    sourceNote: "Rate borrowed from D155A6A; similar machine",
    qty: 8,
  },
  {
    code: "D155A6A",
    displayName: "D155A-6A",
    activity: "supporting",
    itemClass: "Dozer",
    range: [17, 29, 40],
    conflicts: [33],
    qty: 4,
  },
  {
    code: "D155A6R",
    displayName: "D155A-6R",
    activity: "supporting",
    itemClass: "Dozer",
    range: [17, 29, 40],
    qty: 45,
  },
  {
    code: "D375-6",
    displayName: "D375-6",
    activity: "supporting",
    itemClass: "Dozer",
    range: [47, 67, 80],
    sourceNote: "Rate borrowed from D375A6R; similar machine",
    qty: 10,
  },
  {
    code: "D375A6R",
    displayName: "D375A-6R",
    activity: "supporting",
    itemClass: "Dozer",
    range: [47, 67, 80],
    qty: 20,
  },
  {
    code: "D85ESS2",
    displayName: "D85ESS-2",
    activity: "supporting",
    itemClass: "Dozer",
    range: [18, 27, 37],
    conflicts: [30],
    qty: 3,
  },
  {
    code: "GD825A2",
    displayName: "GD825A-2",
    activity: "supporting",
    itemClass: "Grader",
    range: [18, 29, 35],
    qty: 49,
  },
  {
    code: "FMX440FT",
    displayName: "FMX440 Fuel Truck",
    activity: "supporting",
    itemClass: "Fuel Truck",
    range: [35, 44, 53],
    qty: 20,
  },
  {
    code: "FMX440WT",
    displayName: "FMX440 Water Truck",
    activity: "supporting",
    itemClass: "Water Truck",
    range: [12, 23, 28],
    qty: 2,
  },
  {
    code: "HD7857WT",
    displayName: "HD785-7 Water Truck",
    activity: "supporting",
    itemClass: "Water Truck",
    range: [58, 77, 93],
    conflicts: [68],
    qty: 22,
  },
  {
    code: "P360CB6X6WT",
    displayName: "P360CB6X6 Water Truck",
    activity: "supporting",
    itemClass: "Water Truck",
    range: [16, 26, 32],
    qty: 6,
  },
  {
    code: "P360CB6X6",
    displayName: "P360CB6X6",
    activity: "supporting",
    itemClass: "Support Truck",
    range: [16, 26, 32],
    sourceNote: "Rate borrowed from the water-truck variant",
    qty: 3,
  },
  {
    code: "FM9",
    displayName: "FM9",
    activity: "supporting",
    itemClass: "Fuel Truck",
    range: [18, 27, 32],
    qty: 3,
  },
  {
    code: "DNDLSA6X8",
    displayName: "KSB LSA 6X8-25",
    activity: "dewatering",
    itemClass: "Water Pump",
    flowM3PerHr: 250,
    range: [23, 40, 63],
    qty: 6,
  },
  {
    code: "DREDGER 12/10",
    displayName: "Dredger 12/10",
    activity: "dewatering",
    itemClass: "Dredger",
    flowM3PerHr: 400,
    range: [50, 75, 110],
    qty: 2,
  },
  {
    code: "DREDGERPUMP",
    displayName: "Dredger Pump 12/10 (Mud)",
    activity: "dewatering",
    itemClass: "Mud Pump",
    flowM3PerHr: 380,
    qty: 7,
  },
  {
    code: "DRHY85160B",
    displayName: "DRHY85/160B (Dragflow)",
    activity: "dewatering",
    itemClass: "Dredger",
    flowM3PerHr: 300,
    range: [28, 45, 68],
    qty: 9,
  },
  {
    code: "EGS380-6",
    displayName: "Genset EGS380-6",
    activity: "dewatering",
    itemClass: "Genset",
    qty: 3,
  },
  {
    code: "EWP420",
    displayName: "EWP420 (Warman)",
    activity: "dewatering",
    itemClass: "Water Pump",
    flowM3PerHr: 420,
    range: [23, 40, 63],
    conflicts: [13],
    qty: 40,
  },
  {
    code: "KSB",
    displayName: "KSB LCC-H200",
    activity: "dewatering",
    itemClass: "Water Pump",
    flowM3PerHr: 200,
    range: [20, 25, 30],
    conflicts: [20, 40],
    qty: 6,
  },
  {
    code: "MEB420EXHV",
    displayName: "MEB-420EXHV (Multiflo)",
    activity: "dewatering",
    itemClass: "Water Pump",
    flowM3PerHr: 420,
    range: [23, 40, 63],
    conflicts: [50],
    qty: 30,
  },
  {
    code: "MF420E",
    displayName: "MF420E",
    activity: "dewatering",
    itemClass: "Water Pump",
    flowM3PerHr: 420,
    range: [23, 40, 63],
    qty: 15,
  },
  {
    code: "MF420EX",
    displayName: "MF420EX",
    activity: "dewatering",
    itemClass: "Water Pump",
    flowM3PerHr: 420,
    range: [23, 40, 63],
    qty: 6,
  },
  {
    code: "MF420EXHV",
    displayName: "MF420EXHV",
    activity: "dewatering",
    itemClass: "Water Pump",
    flowM3PerHr: 420,
    range: [23, 40, 63],
    conflicts: [45],
    qty: 20,
  },
  {
    code: "MFV290",
    displayName: "MFV290",
    activity: "dewatering",
    itemClass: "Water Pump",
    flowM3PerHr: 290,
    range: [8, 13, 20],
    qty: 2,
  },
  {
    code: "MFV290C",
    displayName: "MFV290C",
    activity: "dewatering",
    itemClass: "Water Pump",
    flowM3PerHr: 290,
    range: [8, 13, 20],
    qty: 4,
  },
  {
    code: "MFV420EXHV",
    displayName: "MFV420EXHV",
    activity: "dewatering",
    itemClass: "Water Pump",
    flowM3PerHr: 420,
    range: [23, 40, 63],
    qty: 20,
  },
  {
    code: "RF85MW",
    displayName: "RF-85MW (Booster)",
    activity: "dewatering",
    itemClass: "Booster Pump",
    flowM3PerHr: 850,
    range: [33, 50, 73],
    qty: 15,
  },
]

export const unitTypes: UnitType[] = SEEDS.map((seed, index) => ({
  id: `ut-${String(index + 1).padStart(3, "0")}`,
  code: seed.code,
  displayName: seed.displayName,
  activity: seed.activity,
  itemClass: seed.itemClass,
  payloadBcm: seed.payloadBcm ?? null,
  flowM3PerHr: seed.flowM3PerHr ?? null,
  isActive: true,
}))

const seedByCode = new Map(SEEDS.map((seed) => [seed.code, seed]))
export const unitTypeByCode = new Map(unitTypes.map((unit) => [unit.code, unit]))

export function seedFor(code: string): Seed | undefined {
  return seedByCode.get(code)
}

export function plannedQty(code: string): number {
  return seedByCode.get(code)?.qty ?? 0
}

export function productivityFor(code: string): number | null {
  return seedByCode.get(code)?.productivityBcmPerHr ?? null
}

export const fuelRanges: FuelRange[] = unitTypes.flatMap((unit) => {
  const seed = seedByCode.get(unit.code)
  if (!seed?.range) return []
  const [low, mid, high] = seed.range
  const conflictNote = seed.conflicts?.length
    ? `Reference lists conflicting Average values: ${seed.conflicts.join(", ")} L/hr`
    : null
  return [
    {
      id: `fr-${unit.id}`,
      unitTypeId: unit.id,
      unitTypeCode: unit.code,
      lowLPerHr: low,
      midLPerHr: mid,
      highLPerHr: high,
      effectiveFrom: "2026-01-01",
      effectiveTo: null,
      sourceNote: [seed.sourceNote, conflictNote].filter(Boolean).join(". ") || null,
      hasConflict: Boolean(seed.conflicts?.length),
    },
  ]
})

// Spellings the contractors actually send, mapped onto canonical codes.
export const unitAliases: UnitAlias[] = [
  { rawName: "RF-85MW", normalizedName: "RF85MW", code: "RF85MW", auto: true },
  { rawName: "D155A-6R", normalizedName: "D155A6R", code: "D155A6R", auto: true },
  { rawName: "D85ESS-2", normalizedName: "D85ESS2", code: "D85ESS2", auto: true },
  { rawName: "MF-420E", normalizedName: "MF420E", code: "MF420E", auto: true },
  { rawName: "FM9 ", normalizedName: "FM9", code: "FM9", auto: true },
  { rawName: "HD785-7", normalizedName: "HD7857", code: "HD7857", auto: true },
  { rawName: "HD785-8", normalizedName: "HD7858", code: "HD7858", auto: true },
  {
    rawName: "PUMP, MULTIFLO, MF420EXHV, CAT C27",
    normalizedName: "MF420EXHV",
    code: "MF420EXHV",
    auto: true,
  },
  { rawName: "DREDGER 12/1", normalizedName: "DREDGER121", code: "DREDGER 12/10", auto: false },
].map((alias, index) => ({
  id: `al-${String(index + 1).padStart(3, "0")}`,
  unitTypeId: unitTypeByCode.get(alias.code)?.id ?? "",
  rawName: alias.rawName,
  normalizedName: alias.normalizedName,
  createdBy: alias.auto ? null : "usr-admin",
}))

// The expert's case: one name, two populations with different parameters.
export const unitProfiles: UnitProfile[] = [
  {
    id: "up-001",
    unitTypeId: unitTypeByCode.get("KSB")?.id ?? "",
    code: "KSB-1",
    pa: 0.9,
    ua: 0.63,
    flowM3PerHr: 200,
    notes: "Main pit sump, continuous duty",
  },
  {
    id: "up-002",
    unitTypeId: unitTypeByCode.get("KSB")?.id ?? "",
    code: "KSB-2",
    pa: 0.85,
    ua: 0.55,
    flowM3PerHr: 100,
    notes: "Secondary sump, intermittent duty",
  },
]

export const availability: Availability[] = [
  {
    id: "av-001",
    activity: "supporting",
    pa: 0.9,
    ua: 0.53,
    effectiveFrom: "2026-01-01",
    effectiveTo: null,
  },
  {
    id: "av-002",
    activity: "dewatering",
    pa: 0.9,
    ua: 0.63,
    effectiveFrom: "2026-01-01",
    effectiveTo: null,
  },
]

const PLAN_SHARE: Record<string, number> = { "ctr-a": 0.45, "ctr-b": 0.35, "ctr-c": 0.2 }
const PLAN_DISTANCE: Record<string, number> = { "ctr-a": 4.6, "ctr-b": 3.9, "ctr-c": 3.4 }

export const monthlyPlans: MonthlyPlan[] = contractors.flatMap((contractor) =>
  [6, 7, 8].map((month) => ({
    id: `mp-${contractor.id}-${String(month)}`,
    contractorId: contractor.id,
    contractorName: contractor.name,
    year: 2026,
    month,
    obTargetBcm: Math.round((86_930_000 / 12) * PLAN_SHARE[contractor.id]),
    haulDistanceKm: PLAN_DISTANCE[contractor.id],
    units: unitTypes.map((unit) => ({
      unitTypeId: unit.id,
      code: unit.code,
      plannedQty: Math.round(plannedQty(unit.code) * PLAN_SHARE[contractor.id]),
    })),
  }))
)

export const fuelPrices: FuelPrice[] = [
  {
    id: "fp-001",
    contractorId: null,
    priceIdrPerLiter: FUEL_PRICE_IDR_PER_LITER,
    effectiveFrom: "2026-01-01",
    effectiveTo: null,
    sourceNote: "Kontrak pasokan solar industri 2026",
  },
  {
    id: "fp-002",
    contractorId: "ctr-c",
    priceIdrPerLiter: 12_650,
    effectiveFrom: "2026-04-01",
    effectiveTo: null,
    sourceNote: "Harga kontrak khusus KTR-C",
  },
]

export const contractorById = new Map(contractors.map((c) => [c.id, c]))
