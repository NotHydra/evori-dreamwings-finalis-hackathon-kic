import { DataSource } from "typeorm"

import { AppSettingEntity } from "@/database/entities/app-setting.entity"
import { FuelReferenceEntryEntity } from "@/database/entities/fuel-reference-entry.entity"
import { InsightEntity } from "@/database/entities/insight.entity"
import { NotificationEntity } from "@/database/entities/notification.entity"
import { ProductionTargetEntity } from "@/database/entities/production-target.entity"
import { SpoAvailabilityEntity } from "@/database/entities/spo-availability.entity"
import { SpoFuelRangeEntity } from "@/database/entities/spo-fuel-range.entity"
import { SpoProductivityEntity } from "@/database/entities/spo-productivity.entity"
import { UnitAliasEntity } from "@/database/entities/unit-alias.entity"
import { UnitTypeEntity } from "@/database/entities/unit-type.entity"
import { UserEntity } from "@/database/entities/user.entity"
import { runMaintenance } from "@/database/maintenance"
import { seedDatabase } from "@/database/seeds/seed-database"

import { createTestDatabase, destroyTestDatabase, type TestDatabase } from "./database-test-helpers"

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
  jest.setTimeout(60_000)

  let testDataSource: DataSource | undefined
  let testDatabase: TestDatabase | undefined

  beforeAll(async () => {
    process.env.SEED_ADMIN_EMAIL = "admin.seed@example.test"
    process.env.SEED_ADMIN_PASSWORD = "seed-integration-password"
    process.env.SEED_ADMIN_FULL_NAME = "Seed Integration Admin"

    testDatabase = await createTestDatabase(TEST_DATABASE_NAME, [
      AppSettingEntity,
      FuelReferenceEntryEntity,
      ProductionTargetEntity,
      SpoAvailabilityEntity,
      SpoFuelRangeEntity,
      SpoProductivityEntity,
      UnitAliasEntity,
      UnitTypeEntity,
      UserEntity,
      InsightEntity,
      NotificationEntity,
    ])
    testDataSource = testDatabase.dataSource
    await testDataSource.runMigrations()
  })

  afterAll(async () => {
    delete process.env.SEED_ADMIN_EMAIL
    delete process.env.SEED_ADMIN_PASSWORD
    delete process.env.SEED_ADMIN_FULL_NAME
    await destroyTestDatabase(testDatabase, TEST_DATABASE_NAME)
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

  it("seeds an idempotent 90-day demo with planted review and coverage gaps", async () => {
    if (testDataSource === undefined) {
      throw new Error("Test data source was not initialized")
    }
    process.env.SEED_DEMO = "true"
    process.env.DEMO_ANCHOR_DATE = "2026-08-08"
    try {
      await seedDatabase(testDataSource)
      const result: unknown = await testDataSource.query(`
        SELECT
          (SELECT count(*)::int FROM ingest_batches
           WHERE file_sha256 LIKE 'demo-%' AND source = 'manual') AS batches,
          (SELECT count(*)::int FROM contractors WHERE code LIKE 'DEMO-%') AS contractors,
          (SELECT count(*)::int FROM ingest_exceptions
           WHERE code = 'UNIT_UNKNOWN' AND status = 'pending') AS pending_review,
          (SELECT count(*)::int FROM insights) AS insights,
          (SELECT count(*)::int FROM contractors WHERE code LIKE 'DEMO-%') AS contractors_again,
          (SELECT count(*)::int FROM unit_profiles WHERE code LIKE 'DEMO-%') AS profiles,
          (SELECT count(*)::int FROM monthly_plans) AS monthly_plans,
          (SELECT count(*)::int FROM monthly_plan_units) AS monthly_plan_units,
          (SELECT count(*)::int FROM fuel_prices) AS fuel_prices,
          (SELECT count(*)::int FROM ingest_files) AS ingest_files,
          (SELECT count(*)::int FROM raw_ingest_rows) AS raw_rows,
          (SELECT count(*)::int FROM hourly_facts) AS hourly_facts,
          (SELECT count(*)::int FROM fact_daily) AS fact_daily,
          (SELECT count(*)::int FROM fact_monthly) AS fact_monthly,
          (SELECT count(*)::int FROM postprocess_jobs) AS postprocess_jobs,
          (SELECT count(*)::int FROM fr_results) AS fr_results,
          (SELECT count(*)::int FROM forecasts) AS forecasts,
          (SELECT count(*)::int FROM review_items) AS review_items,
          (SELECT count(*)::int FROM notifications) AS notifications,
          (SELECT count(*)::int FROM audit_events) AS audit_events,
          (SELECT count(*)::int FROM api_tokens) AS api_tokens,
          (SELECT count(*)::int FROM refresh_tokens) AS refresh_tokens,
          (SELECT count(*)::int FROM rate_limit_counters) AS rate_limit_counters,
          (SELECT to_char(min(business_date), 'YYYY-MM-DD') FROM ingest_batches
           WHERE file_sha256 LIKE 'demo-%') AS first_date,
          (SELECT to_char(max(business_date), 'YYYY-MM-DD') FROM ingest_batches
           WHERE file_sha256 LIKE 'demo-%') AS last_date
      `)
      const demoCounts = singleRow<Record<string, unknown>>(result)
      expect(demoCounts).toMatchObject({
        batches: 539,
        contractors: 3,
        pending_review: 1,
        contractors_again: 3,
        profiles: 4,
        monthly_plans: 12,
        monthly_plan_units: 48,
        fuel_prices: 3,
        ingest_files: 1,
        raw_rows: 2157,
        hourly_facts: 2156,
        postprocess_jobs: 539,
        forecasts: 1,
        review_items: 1,
        api_tokens: 1,
        refresh_tokens: 0,
        rate_limit_counters: 0,
        first_date: "2026-05-11",
        last_date: "2026-08-08",
      })
      for (const table of [
        "insights",
        "fact_daily",
        "fact_monthly",
        "fr_results",
        "notifications",
        "audit_events",
      ]) {
        expect(demoCounts[table]).toEqual(expect.any(Number))
        expect(Number(demoCounts[table])).toBeGreaterThan(0)
      }

      await seedDatabase(testDataSource)
      const beforeSecondSeed: unknown = await testDataSource.query(`
        SELECT
          (SELECT count(*)::int FROM ingest_batches) AS batches,
          (SELECT count(*)::int FROM raw_ingest_rows) AS raw_rows,
          (SELECT count(*)::int FROM hourly_facts) AS hourly_facts,
          (SELECT count(*)::int FROM fact_daily) AS fact_daily,
          (SELECT count(*)::int FROM fact_monthly) AS fact_monthly,
          (SELECT count(*)::int FROM fr_results) AS fr_results,
          (SELECT count(*)::int FROM forecasts) AS forecasts,
          (SELECT count(*)::int FROM insights) AS insights,
          (SELECT count(*)::int FROM audit_events) AS audit_events,
          (SELECT count(*)::int FROM notifications) AS notifications
      `)
      await seedDatabase(testDataSource)
      const afterSecondSeed: unknown = await testDataSource.query(`
        SELECT
          (SELECT count(*)::int FROM ingest_batches) AS batches,
          (SELECT count(*)::int FROM raw_ingest_rows) AS raw_rows,
          (SELECT count(*)::int FROM hourly_facts) AS hourly_facts,
          (SELECT count(*)::int FROM fact_daily) AS fact_daily,
          (SELECT count(*)::int FROM fact_monthly) AS fact_monthly,
          (SELECT count(*)::int FROM fr_results) AS fr_results,
          (SELECT count(*)::int FROM forecasts) AS forecasts,
          (SELECT count(*)::int FROM insights) AS insights,
          (SELECT count(*)::int FROM audit_events) AS audit_events,
          (SELECT count(*)::int FROM notifications) AS notifications
      `)
      expect(afterSecondSeed).toEqual(beforeSecondSeed)

      const maintenance = await runMaintenance(testDataSource, new Date("2026-08-08T00:00:00Z"))
      expect(maintenance.partitionsEnsured).toEqual([
        "hourly_facts_2026_08",
        "hourly_facts_2026_09",
      ])
    } finally {
      delete process.env.SEED_DEMO
      delete process.env.DEMO_ANCHOR_DATE
    }
  })
})
