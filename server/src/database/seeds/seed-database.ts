import { argon2id, hash } from "argon2"
import { type DataSource, type EntityManager, In } from "typeorm"

import { AppSettingEntity } from "../entities/app-setting.entity"
import { Activity, UserRole } from "../entities/database.enums"
import { FuelReferenceEntryEntity } from "../entities/fuel-reference-entry.entity"
import { ProductionTargetEntity } from "../entities/production-target.entity"
import { SpoAvailabilityEntity } from "../entities/spo-availability.entity"
import { SpoFuelRangeEntity } from "../entities/spo-fuel-range.entity"
import { SpoProductivityEntity } from "../entities/spo-productivity.entity"
import { UnitAliasEntity } from "../entities/unit-alias.entity"
import { UnitTypeEntity } from "../entities/unit-type.entity"
import { UserEntity } from "../entities/user.entity"
import { buildReferenceSeedPlan, SEED_EFFECTIVE_FROM } from "./reference-seed-plan"

interface AppSettingSeed {
  key: string
  value: number | string
  sourceNote: string
}

export interface SeedSummary {
  canonicalUnits: number
  aliases: number
  fuelReferenceEntries: number
  mappedFuelReferenceEntries: number
  fuelRanges: number
  productivities: number
  adminCreated: boolean
}

function requiredEnvironment(name: "SEED_ADMIN_EMAIL" | "SEED_ADMIN_PASSWORD"): string {
  const value = process.env[name]
  if (value === undefined || value.trim() === "") {
    throw new Error(`Environment variable ${name} is required for database seeding`)
  }
  return value.trim()
}

function numericEnvironment(name: string, fallback: number): number {
  const rawValue = process.env[name]
  const value = rawValue === undefined || rawValue.trim() === "" ? fallback : Number(rawValue)
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`Environment variable ${name} must be a number between 0 and 1`)
  }
  return value
}

function timeEnvironment(name: "SHIFT_1_START" | "SHIFT_2_START", fallback: string): string {
  const value = process.env[name]?.trim() || fallback
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    throw new Error(`Environment variable ${name} must use HH:mm format`)
  }
  return value
}

function appSettingSeeds(): AppSettingSeed[] {
  const autoMapThreshold = numericEnvironment("ALIAS_AUTO_MAP_THRESHOLD", 0.95)
  const reviewThreshold = numericEnvironment("ALIAS_REVIEW_THRESHOLD", 0.7)
  if (autoMapThreshold < reviewThreshold) {
    throw new Error(
      "ALIAS_AUTO_MAP_THRESHOLD must be greater than or equal to ALIAS_REVIEW_THRESHOLD"
    )
  }

  return [
    {
      key: "emission_factor_kg_co2e_per_liter",
      value: 2.68,
      sourceNote: "Default from docs/system-design/02-domain-model-and-glossary.md §5.4",
    },
    {
      key: "shift_1_start",
      value: timeEnvironment("SHIFT_1_START", "06:00"),
      sourceNote: "Bootstrap value from SHIFT_1_START",
    },
    {
      key: "shift_2_start",
      value: timeEnvironment("SHIFT_2_START", "18:00"),
      sourceNote: "Bootstrap value from SHIFT_2_START",
    },
    {
      key: "timezone",
      value: process.env.TIMEZONE?.trim() || "Asia/Makassar",
      sourceNote: "Bootstrap value from TIMEZONE",
    },
    {
      key: "coverage_floor",
      value: numericEnvironment("COVERAGE_FLOOR", 0.8),
      sourceNote: "Bootstrap value from COVERAGE_FLOOR",
    },
    {
      key: "production_mismatch_tolerance",
      value: numericEnvironment("PRODUCTION_MISMATCH_TOLERANCE", 0.05),
      sourceNote: "Bootstrap value from PRODUCTION_MISMATCH_TOLERANCE",
    },
    {
      key: "alias_auto_map_threshold",
      value: autoMapThreshold,
      sourceNote: "Bootstrap value from ALIAS_AUTO_MAP_THRESHOLD",
    },
    {
      key: "alias_review_threshold",
      value: reviewThreshold,
      sourceNote: "Bootstrap value from ALIAS_REVIEW_THRESHOLD",
    },
  ]
}

async function seedCanonicalUnits(manager: EntityManager): Promise<Map<string, string>> {
  const plan = buildReferenceSeedPlan()
  const repository = manager.getRepository(UnitTypeEntity)
  await repository
    .createQueryBuilder()
    .insert()
    .values(
      plan.canonicalUnits.map((unit) => ({
        code: unit.code,
        displayName: unit.displayName,
        activity: unit.activity,
        itemClass: unit.itemClass,
        payloadBcm: null,
        flowM3PerHr: null,
        isActive: true,
        notes: unit.notes,
      }))
    )
    .orIgnore()
    .execute()

  const units = await repository.findBy({ code: In(plan.canonicalUnits.map(({ code }) => code)) })
  if (units.length !== plan.canonicalUnits.length) {
    throw new Error("Not every canonical equipment type exists after seeding")
  }
  return new Map(units.map(({ code, id }) => [code, id]))
}

function requiredUnitId(unitIds: Map<string, string>, canonicalCode: string): string {
  const id = unitIds.get(canonicalCode)
  if (id === undefined) {
    throw new Error(`Canonical unit id missing for ${canonicalCode}`)
  }
  return id
}

async function seedAliases(manager: EntityManager, unitIds: Map<string, string>): Promise<void> {
  const aliases = buildReferenceSeedPlan().aliases
  const repository = manager.getRepository(UnitAliasEntity)
  await repository
    .createQueryBuilder()
    .insert()
    .values(
      aliases.map((alias) => ({
        unitTypeId: requiredUnitId(unitIds, alias.canonicalCode),
        rawName: alias.rawName,
        normalizedName: alias.normalizedName,
        createdBy: null,
      }))
    )
    .orIgnore()
    .execute()

  const stored = await repository.findBy({
    normalizedName: In(aliases.map(({ normalizedName }) => normalizedName)),
  })
  const storedByName = new Map(stored.map((alias) => [alias.normalizedName, alias]))
  for (const alias of aliases) {
    const existing = storedByName.get(alias.normalizedName)
    if (existing?.unitTypeId !== requiredUnitId(unitIds, alias.canonicalCode)) {
      throw new Error(`Alias ${alias.normalizedName} points to an unexpected canonical unit`)
    }
  }
}

async function seedFuelReferences(
  manager: EntityManager,
  unitIds: Map<string, string>
): Promise<void> {
  const references = buildReferenceSeedPlan().fuelReferenceEntries
  const repository = manager.getRepository(FuelReferenceEntryEntity)
  await repository
    .createQueryBuilder()
    .insert()
    .values(
      references.map((reference) => ({
        sourceRowNumber: reference.sourceRowNumber,
        sourceCode: reference.sourceCode,
        normalizedName: reference.normalizedName,
        brands: reference.brands,
        activityHint: reference.activityHint,
        lowLitersPerHour: reference.lowLitersPerHour,
        midLitersPerHour: reference.midLitersPerHour,
        highLitersPerHour: reference.highLitersPerHour,
        otherMidLitersPerHour: reference.otherMidLitersPerHour,
        sourceOccurrenceCount: reference.sourceOccurrenceCount,
        isConflicted: reference.otherMidLitersPerHour.length > 0,
        unitTypeId:
          reference.canonicalCode === null
            ? null
            : requiredUnitId(unitIds, reference.canonicalCode),
        resolutionStatus: reference.resolutionStatus,
        resolutionNote: reference.resolutionNote,
      }))
    )
    .orIgnore()
    .execute()

  const storedCount = await repository.countBy({
    sourceRowNumber: In(references.map(({ sourceRowNumber }) => sourceRowNumber)),
  })
  if (storedCount !== references.length) {
    throw new Error("Not every fuel-reference source entry exists after seeding")
  }
}

async function seedFuelRanges(manager: EntityManager, unitIds: Map<string, string>): Promise<void> {
  const ranges = buildReferenceSeedPlan().spoFuelRanges
  const repository = manager.getRepository(SpoFuelRangeEntity)
  const unitTypeIds = ranges.map(({ canonicalCode }) => requiredUnitId(unitIds, canonicalCode))
  const existing = await repository.findBy({
    unitTypeId: In(unitTypeIds),
    effectiveFrom: SEED_EFFECTIVE_FROM,
  })
  const existingUnitIds = new Set(existing.map(({ unitTypeId }) => unitTypeId))
  const missing = ranges.filter(({ canonicalCode }) => {
    return !existingUnitIds.has(requiredUnitId(unitIds, canonicalCode))
  })
  if (missing.length > 0) {
    await repository.insert(
      missing.map((range) => ({
        unitTypeId: requiredUnitId(unitIds, range.canonicalCode),
        lowLitersPerHour: range.lowLitersPerHour,
        midLitersPerHour: range.midLitersPerHour,
        highLitersPerHour: range.highLitersPerHour,
        sourceNote: range.sourceNote,
        effectiveFrom: SEED_EFFECTIVE_FROM,
        effectiveTo: null,
        createdBy: null,
      }))
    )
  }
}

async function seedAvailability(manager: EntityManager): Promise<void> {
  const repository = manager.getRepository(SpoAvailabilityEntity)
  const seeds = [
    { activity: Activity.Supporting, pa: "0.900", ua: "0.530" },
    { activity: Activity.Dewatering, pa: "0.900", ua: "0.630" },
  ]
  for (const seed of seeds) {
    const existing = await repository.findOneBy({
      activity: seed.activity,
      effectiveFrom: SEED_EFFECTIVE_FROM,
    })
    if (existing === null) {
      await repository.insert({
        ...seed,
        effectiveFrom: SEED_EFFECTIVE_FROM,
        effectiveTo: null,
        createdBy: null,
      })
    }
  }
}

async function seedProductivities(
  manager: EntityManager,
  unitIds: Map<string, string>
): Promise<void> {
  const productivities = buildReferenceSeedPlan().spoProductivities
  const repository = manager.getRepository(SpoProductivityEntity)
  for (const productivity of productivities) {
    const unitTypeId = requiredUnitId(unitIds, productivity.canonicalCode)
    const existing = await repository.findOneBy({
      unitTypeId,
      effectiveFrom: SEED_EFFECTIVE_FROM,
    })
    if (existing === null) {
      await repository.insert({
        unitTypeId,
        bcmPerHour: productivity.bcmPerHour,
        effectiveFrom: SEED_EFFECTIVE_FROM,
        effectiveTo: null,
        createdBy: null,
      })
    }
  }
}

async function seedProductionTarget(manager: EntityManager): Promise<void> {
  await manager
    .getRepository(ProductionTargetEntity)
    .createQueryBuilder()
    .insert()
    .values({ year: 2026, targetBcm: "86930000.00", createdBy: null })
    .orIgnore()
    .execute()
}

async function seedAppSettings(manager: EntityManager): Promise<void> {
  const repository = manager.getRepository(AppSettingEntity)
  for (const setting of appSettingSeeds()) {
    const existing = await repository.findOneBy({
      key: setting.key,
      effectiveFrom: SEED_EFFECTIVE_FROM,
    })
    if (existing === null) {
      await repository.insert({
        ...setting,
        effectiveFrom: SEED_EFFECTIVE_FROM,
        effectiveTo: null,
        updatedBy: null,
      })
    }
  }
}

async function seedAdmin(manager: EntityManager): Promise<boolean> {
  const email = requiredEnvironment("SEED_ADMIN_EMAIL").toLowerCase()
  const repository = manager.getRepository(UserEntity)
  const existing = await repository.findOneBy({ email })
  if (existing !== null) {
    return false
  }

  const passwordHash = await hash(requiredEnvironment("SEED_ADMIN_PASSWORD"), { type: argon2id })
  await repository.insert({
    email,
    passwordHash,
    fullName: process.env.SEED_ADMIN_FULL_NAME?.trim() || "System Administrator",
    role: UserRole.Admin,
    isActive: true,
    lastLoginAt: null,
  })
  return true
}

export async function seedDatabase(dataSource: DataSource): Promise<SeedSummary> {
  const plan = buildReferenceSeedPlan()
  return dataSource.transaction(async (manager) => {
    await manager.query(`SELECT pg_advisory_xact_lock(hashtext('kideco-phase-1b-seed'))`)
    const unitIds = await seedCanonicalUnits(manager)
    await seedAliases(manager, unitIds)
    await seedFuelReferences(manager, unitIds)
    await seedFuelRanges(manager, unitIds)
    await seedAvailability(manager)
    await seedProductivities(manager, unitIds)
    await seedProductionTarget(manager)
    await seedAppSettings(manager)
    const adminCreated = await seedAdmin(manager)

    return {
      canonicalUnits: plan.canonicalUnits.length,
      aliases: plan.aliases.length,
      fuelReferenceEntries: plan.fuelReferenceEntries.length,
      mappedFuelReferenceEntries: plan.fuelReferenceEntries.filter(({ canonicalCode }) => {
        return canonicalCode !== null
      }).length,
      fuelRanges: plan.spoFuelRanges.length,
      productivities: plan.spoProductivities.length,
      adminCreated,
    }
  })
}
