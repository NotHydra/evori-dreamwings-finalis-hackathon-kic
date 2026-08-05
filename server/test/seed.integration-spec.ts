import { DataSource } from "typeorm"

import { AppSettingEntity } from "@/database/entities/app-setting.entity"
import { FuelReferenceEntryEntity } from "@/database/entities/fuel-reference-entry.entity"
import { ProductionTargetEntity } from "@/database/entities/production-target.entity"
import { SpoAvailabilityEntity } from "@/database/entities/spo-availability.entity"
import { SpoFuelRangeEntity } from "@/database/entities/spo-fuel-range.entity"
import { SpoProductivityEntity } from "@/database/entities/spo-productivity.entity"
import { UnitAliasEntity } from "@/database/entities/unit-alias.entity"
import { UnitTypeEntity } from "@/database/entities/unit-type.entity"
import { UserEntity } from "@/database/entities/user.entity"
import { InitialSchema1785890400000 } from "@/database/migrations/1785890400000-initial-schema"
import { AddFuelReferenceEntries1785901200000 } from "@/database/migrations/1785901200000-add-fuel-reference-entries"
import { AllowInvalidFuelReferenceSourceRanges1785904800000 } from "@/database/migrations/1785904800000-allow-invalid-fuel-reference-source-ranges"
import { seedDatabase } from "@/database/seeds/seed-database"

const TEST_DATABASE_NAME = "kideco_seed_test"
const SEEDED_TABLES = [
  "app_settings",
  "fuel_reference_entries",
  "production_targets",
  "spo_availability",
  "spo_fuel_ranges",
  "spo_productivity",
  "unit_aliases",
  "unit_types",
  "users",
] as const

interface FingerprintRow {
  fingerprint: string
}

interface SeedCountRow {
  aliases: number
  availability: number
  canonical_units: number
  fuel_ranges: number
  mapped_references: number
  needs_review_references: number
  productivities: number
  reference_entries: number
  settings: number
  targets: number
  unmatched_references: number
  users: number
}

interface AdminRow {
  password_hash: string
  role: string
}

interface DredgerRow {
  resolution_status: string
  unit_type_id: string | null
}

function requiredAdminUrl(): string {
  const value = process.env.TEST_DATABASE_ADMIN_URL
  if (value === undefined || value.trim() === "") {
    throw new Error("TEST_DATABASE_ADMIN_URL is required")
  }
  return value.trim()
}

function databaseUrl(adminUrl: string): string {
  const parsed = new URL(adminUrl)
  parsed.pathname = `/${TEST_DATABASE_NAME}`
  return parsed.toString()
}

function singleRow<Row>(value: unknown): Row {
  if (!Array.isArray(value) || value.length !== 1) {
    throw new Error("Expected exactly one database row")
  }
  return value[0] as Row
}

async function fingerprints(dataSource: DataSource): Promise<Record<string, string>> {
  const result: Record<string, string> = {}
  for (const table of SEEDED_TABLES) {
    const queryResult: unknown = await dataSource.query(`
      SELECT md5(COALESCE(jsonb_agg(to_jsonb(seed_row) ORDER BY seed_row.id)::text, '[]'))
        AS fingerprint
      FROM ${table} seed_row
    `)
    result[table] = singleRow<FingerprintRow>(queryResult).fingerprint
  }
  return result
}

describe("database seed", () => {
  let adminDataSource: DataSource | undefined
  let testDataSource: DataSource | undefined

  beforeAll(async () => {
    process.env.SEED_ADMIN_EMAIL = "admin.seed@example.test"
    process.env.SEED_ADMIN_PASSWORD = "seed-integration-password"
    process.env.SEED_ADMIN_FULL_NAME = "Seed Integration Admin"

    const adminUrl = requiredAdminUrl()
    adminDataSource = new DataSource({ type: "postgres", url: adminUrl })
    await adminDataSource.initialize()
    await adminDataSource.query(`DROP DATABASE IF EXISTS ${TEST_DATABASE_NAME} WITH (FORCE)`)
    await adminDataSource.query(`CREATE DATABASE ${TEST_DATABASE_NAME}`)

    testDataSource = new DataSource({
      type: "postgres",
      url: databaseUrl(adminUrl),
      entities: [
        AppSettingEntity,
        FuelReferenceEntryEntity,
        ProductionTargetEntity,
        SpoAvailabilityEntity,
        SpoFuelRangeEntity,
        SpoProductivityEntity,
        UnitAliasEntity,
        UnitTypeEntity,
        UserEntity,
      ],
      migrations: [
        InitialSchema1785890400000,
        AddFuelReferenceEntries1785901200000,
        AllowInvalidFuelReferenceSourceRanges1785904800000,
      ],
      migrationsRun: false,
      migrationsTableName: "migrations",
      synchronize: false,
    })
    await testDataSource.initialize()
    await testDataSource.runMigrations()
  })

  afterAll(async () => {
    delete process.env.SEED_ADMIN_EMAIL
    delete process.env.SEED_ADMIN_PASSWORD
    delete process.env.SEED_ADMIN_FULL_NAME
    if (testDataSource?.isInitialized === true) {
      await testDataSource.destroy()
    }
    if (adminDataSource?.isInitialized === true) {
      await adminDataSource.query(`DROP DATABASE IF EXISTS ${TEST_DATABASE_NAME} WITH (FORCE)`)
      await adminDataSource.destroy()
    }
  })

  it("seeds every reference category without inventing unresolved mappings", async () => {
    if (testDataSource === undefined) {
      throw new Error("Test data source was not initialized")
    }
    const summary = await seedDatabase(testDataSource)
    expect(summary).toEqual({
      canonicalUnits: 47,
      aliases: 13,
      fuelReferenceEntries: 524,
      mappedFuelReferenceEntries: 31,
      fuelRanges: 27,
      productivities: 7,
      adminCreated: true,
    })

    const countResult: unknown = await testDataSource.query(`
      SELECT
        (SELECT count(*)::int FROM unit_types) AS canonical_units,
        (SELECT count(*)::int FROM unit_aliases) AS aliases,
        (SELECT count(*)::int FROM fuel_reference_entries) AS reference_entries,
        (SELECT count(*)::int FROM fuel_reference_entries WHERE resolution_status = 'mapped')
          AS mapped_references,
        (SELECT count(*)::int FROM fuel_reference_entries WHERE resolution_status = 'needs_review')
          AS needs_review_references,
        (SELECT count(*)::int FROM fuel_reference_entries WHERE resolution_status = 'unmatched')
          AS unmatched_references,
        (SELECT count(*)::int FROM spo_fuel_ranges) AS fuel_ranges,
        (SELECT count(*)::int FROM spo_availability) AS availability,
        (SELECT count(*)::int FROM spo_productivity) AS productivities,
        (SELECT count(*)::int FROM production_targets) AS targets,
        (SELECT count(*)::int FROM app_settings) AS settings,
        (SELECT count(*)::int FROM users) AS users
    `)
    expect(singleRow<SeedCountRow>(countResult)).toEqual({
      canonical_units: 47,
      aliases: 13,
      reference_entries: 524,
      mapped_references: 31,
      needs_review_references: 5,
      unmatched_references: 488,
      fuel_ranges: 27,
      availability: 2,
      productivities: 7,
      targets: 1,
      settings: 8,
      users: 1,
    })

    const dredgerResult: unknown = await testDataSource.query(`
      SELECT resolution_status, unit_type_id
      FROM fuel_reference_entries
      WHERE source_code = 'DREDGER 12/10'
    `)
    expect(singleRow<DredgerRow>(dredgerResult)).toEqual({
      resolution_status: "needs_review",
      unit_type_id: null,
    })

    const adminResult: unknown = await testDataSource.query(`
      SELECT password_hash, role::text FROM users WHERE email = 'admin.seed@example.test'
    `)
    const admin = singleRow<AdminRow>(adminResult)
    expect(admin.password_hash).toMatch(/^\$argon2id\$/)
    expect(admin.role).toBe("admin")
  })

  it("changes nothing when the same seed is run again", async () => {
    if (testDataSource === undefined) {
      throw new Error("Test data source was not initialized")
    }
    const before = await fingerprints(testDataSource)
    const summary = await seedDatabase(testDataSource)
    const after = await fingerprints(testDataSource)

    expect(summary.adminCreated).toBe(false)
    expect(after).toEqual(before)
  })
})
