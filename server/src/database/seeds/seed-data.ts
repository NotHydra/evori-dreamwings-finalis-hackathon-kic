import type { Activity } from "../entities/database.enums"
import equipmentSummaryPayload from "./data/equipment-summary.seed.json"
import referenceFuelPayload from "./data/reference-fuel.seed.json"

export interface EquipmentSeedRow {
  sourceRowNumber: number
  code: string
  normalizedName: string
  itemClass: string
  activity: Activity
  quantity: number
  productivityBcmPerHour: string | null
  note: string | null
}

export interface ReferenceFuelSeedRow {
  sourceRowNumber: number
  sourceCode: string
  normalizedName: string
  brands: string
  activityHint: string | null
  midLitersPerHour: string
  lowLitersPerHour: string
  highLitersPerHour: string
  otherMidLitersPerHour: string[]
  sourceOccurrenceCount: number
}

interface SeedPayload<Row> {
  source: string
  rows: Row[]
}

export const equipmentSeedData = equipmentSummaryPayload as SeedPayload<EquipmentSeedRow>
export const referenceFuelSeedData = referenceFuelPayload as SeedPayload<ReferenceFuelSeedRow>
