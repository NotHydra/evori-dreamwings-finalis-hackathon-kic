import { Activity } from "../entities/database.enums"
import { FuelReferenceResolutionStatus } from "../entities/fuel-reference-entry.entity"
import {
  equipmentSeedData,
  type EquipmentSeedRow,
  referenceFuelSeedData,
  type ReferenceFuelSeedRow,
} from "./seed-data"

export const SEED_EFFECTIVE_FROM = "2026-01-01"

export interface CanonicalUnitSeed {
  code: string
  normalizedName: string
  displayName: string
  activity: Activity
  itemClass: string
  notes: string
}

export interface UnitAliasSeed {
  canonicalCode: string
  rawName: string
  normalizedName: string
}

export interface FuelReferenceEntrySeed extends ReferenceFuelSeedRow {
  canonicalCode: string | null
  resolutionStatus: FuelReferenceResolutionStatus
  resolutionNote: string | null
}

export interface SpoFuelRangeSeed {
  canonicalCode: string
  lowLitersPerHour: string
  midLitersPerHour: string
  highLitersPerHour: string
  sourceNote: string
}

export interface SpoProductivitySeed {
  canonicalCode: string
  bcmPerHour: string
}

export interface ReferenceSeedPlan {
  canonicalUnits: CanonicalUnitSeed[]
  aliases: UnitAliasSeed[]
  fuelReferenceEntries: FuelReferenceEntrySeed[]
  spoFuelRanges: SpoFuelRangeSeed[]
  spoProductivities: SpoProductivitySeed[]
}

function groupEquipmentRows(): Map<string, EquipmentSeedRow[]> {
  const groups = new Map<string, EquipmentSeedRow[]>()
  for (const row of equipmentSeedData.rows) {
    const current = groups.get(row.normalizedName) ?? []
    current.push(row)
    groups.set(row.normalizedName, current)
  }
  return groups
}

function canonicalUnit(rows: EquipmentSeedRow[]): CanonicalUnitSeed {
  const first = rows[0]
  if (first === undefined) {
    throw new Error("Cannot create a canonical unit from an empty equipment group")
  }
  if (rows.some(({ activity }) => activity !== first.activity)) {
    throw new Error(
      `Equipment variants cross activities for normalized name ${first.normalizedName}`
    )
  }

  const sourceRows = rows.map(({ sourceRowNumber }) => sourceRowNumber).join(", ")
  return {
    code: first.code.trim(),
    normalizedName: first.normalizedName,
    displayName: first.code.trim(),
    activity: first.activity,
    itemClass: first.itemClass,
    notes: `Equipment Summary source rows: ${sourceRows}`,
  }
}

function buildCanonicalUnits(groups: Map<string, EquipmentSeedRow[]>): CanonicalUnitSeed[] {
  return [...groups.values()].map(canonicalUnit)
}

function buildAliases(
  groups: Map<string, EquipmentSeedRow[]>,
  canonicalByNormalizedName: Map<string, CanonicalUnitSeed>
): UnitAliasSeed[] {
  const aliases = new Map<string, UnitAliasSeed>()
  for (const [normalizedName, rows] of groups) {
    const canonical = canonicalByNormalizedName.get(normalizedName)
    if (canonical === undefined) {
      throw new Error(`Canonical unit missing for normalized name ${normalizedName}`)
    }
    for (const variant of rows.slice(1)) {
      aliases.set(normalizedName, {
        canonicalCode: canonical.code,
        rawName: variant.code,
        normalizedName,
      })
    }
  }

  for (const reference of referenceFuelSeedData.rows) {
    const canonical = canonicalByNormalizedName.get(reference.normalizedName)
    if (canonical !== undefined && reference.sourceCode !== canonical.code) {
      if (!aliases.has(reference.normalizedName)) {
        aliases.set(reference.normalizedName, {
          canonicalCode: canonical.code,
          rawName: reference.sourceCode,
          normalizedName: reference.normalizedName,
        })
      }
    }
  }
  return [...aliases.values()]
}

function resolutionForReference(
  reference: ReferenceFuelSeedRow,
  canonicalByNormalizedName: Map<string, CanonicalUnitSeed>
): FuelReferenceEntrySeed {
  const low = Number(reference.lowLitersPerHour)
  const mid = Number(reference.midLitersPerHour)
  const high = Number(reference.highLitersPerHour)
  if (!(low <= mid && mid <= high)) {
    return {
      ...reference,
      canonicalCode: null,
      resolutionStatus: FuelReferenceResolutionStatus.NeedsReview,
      resolutionNote: `Invalid source range ordering: low ${low}, mid ${mid}, high ${high}`,
    }
  }
  const canonical = canonicalByNormalizedName.get(reference.normalizedName)
  if (canonical !== undefined) {
    return {
      ...reference,
      canonicalCode: canonical.code,
      resolutionStatus: FuelReferenceResolutionStatus.Mapped,
      resolutionNote: `Exact normalized match to Equipment Summary canonical code ${canonical.code}`,
    }
  }
  if (reference.sourceCode === "DREDGER 12/10") {
    return {
      ...reference,
      canonicalCode: null,
      resolutionStatus: FuelReferenceResolutionStatus.NeedsReview,
      resolutionNote: "Possible truncation match to DREDGER 12/1; automatic mapping is forbidden",
    }
  }
  return {
    ...reference,
    canonicalCode: null,
    resolutionStatus: FuelReferenceResolutionStatus.Unmatched,
    resolutionNote: null,
  }
}

function preferredReference(
  canonical: CanonicalUnitSeed,
  references: FuelReferenceEntrySeed[]
): FuelReferenceEntrySeed {
  const sorted = [...references].sort((left, right) => {
    const leftExact = left.sourceCode === canonical.code ? 0 : 1
    const rightExact = right.sourceCode === canonical.code ? 0 : 1
    return leftExact - rightExact || left.sourceRowNumber - right.sourceRowNumber
  })
  const first = sorted[0]
  if (first === undefined) {
    throw new Error(`Fuel-reference group is empty for canonical code ${canonical.code}`)
  }
  return first
}

function sourceNote(
  references: FuelReferenceEntrySeed[],
  selected: FuelReferenceEntrySeed
): string {
  const sourceRows = references
    .map(({ sourceRowNumber }) => sourceRowNumber)
    .sort((left, right) => left - right)
  const midValues = new Set<string>()
  for (const reference of references) {
    midValues.add(reference.midLitersPerHour)
    for (const otherMid of reference.otherMidLitersPerHour) {
      midValues.add(otherMid)
    }
  }
  const conflicts = [...midValues].filter((value) => value !== selected.midLitersPerHour)
  const conflictNote =
    conflicts.length > 0 ? `; conflicting mid values: ${conflicts.join(", ")}` : ""
  return `Ref_fuel source entries ${sourceRows.join(", ")}; selected ${selected.sourceRowNumber}${conflictNote}`
}

function buildSpoFuelRanges(
  canonicalByNormalizedName: Map<string, CanonicalUnitSeed>,
  references: FuelReferenceEntrySeed[]
): SpoFuelRangeSeed[] {
  const referencesByCanonicalCode = new Map<string, FuelReferenceEntrySeed[]>()
  for (const reference of references) {
    if (reference.canonicalCode === null) {
      continue
    }
    const current = referencesByCanonicalCode.get(reference.canonicalCode) ?? []
    current.push(reference)
    referencesByCanonicalCode.set(reference.canonicalCode, current)
  }

  const ranges: SpoFuelRangeSeed[] = []
  for (const canonical of canonicalByNormalizedName.values()) {
    const mappedReferences = referencesByCanonicalCode.get(canonical.code)
    if (mappedReferences === undefined) {
      continue
    }
    const selected = preferredReference(canonical, mappedReferences)
    ranges.push({
      canonicalCode: canonical.code,
      lowLitersPerHour: selected.lowLitersPerHour,
      midLitersPerHour: selected.midLitersPerHour,
      highLitersPerHour: selected.highLitersPerHour,
      sourceNote: sourceNote(mappedReferences, selected),
    })
  }
  return ranges
}

function buildSpoProductivities(
  groups: Map<string, EquipmentSeedRow[]>,
  canonicalByNormalizedName: Map<string, CanonicalUnitSeed>
): SpoProductivitySeed[] {
  const productivities: SpoProductivitySeed[] = []
  for (const [normalizedName, rows] of groups) {
    const source = rows.find(({ activity, productivityBcmPerHour }) => {
      return activity === Activity.Loading && productivityBcmPerHour !== null
    })
    if (source === undefined || source.productivityBcmPerHour === null) {
      continue
    }
    const canonical = canonicalByNormalizedName.get(normalizedName)
    if (canonical === undefined) {
      throw new Error(`Canonical unit missing for loader productivity ${normalizedName}`)
    }
    productivities.push({
      canonicalCode: canonical.code,
      bcmPerHour: source.productivityBcmPerHour,
    })
  }
  return productivities
}

export function buildReferenceSeedPlan(): ReferenceSeedPlan {
  const equipmentGroups = groupEquipmentRows()
  const canonicalUnits = buildCanonicalUnits(equipmentGroups)
  const canonicalByNormalizedName = new Map(
    canonicalUnits.map((unit) => [unit.normalizedName, unit])
  )
  const fuelReferenceEntries = referenceFuelSeedData.rows.map((reference) => {
    return resolutionForReference(reference, canonicalByNormalizedName)
  })

  return {
    canonicalUnits,
    aliases: buildAliases(equipmentGroups, canonicalByNormalizedName),
    fuelReferenceEntries,
    spoFuelRanges: buildSpoFuelRanges(canonicalByNormalizedName, fuelReferenceEntries),
    spoProductivities: buildSpoProductivities(equipmentGroups, canonicalByNormalizedName),
  }
}
