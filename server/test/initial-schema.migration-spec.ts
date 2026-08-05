import { DataSource } from "typeorm"

import { InitialSchema1785890400000 } from "@/database/migrations/1785890400000-initial-schema"
import { AddFuelReferenceEntries1785901200000 } from "@/database/migrations/1785901200000-add-fuel-reference-entries"
import { AllowInvalidFuelReferenceSourceRanges1785904800000 } from "@/database/migrations/1785904800000-allow-invalid-fuel-reference-source-ranges"
import { AddIngestIdempotencyAndReplacements1785912000000 } from "@/database/migrations/1785912000000-add-ingest-idempotency-and-replacements"
import { AddCalculationResultMetadata1785926400000 } from "@/database/migrations/1785926400000-add-calculation-result-metadata"
import { AddAnalyticsCacheMetadata1785930000000 } from "@/database/migrations/1785930000000-add-analytics-cache-metadata"
import { AddInsightMetadata1785933600000 } from "@/database/migrations/1785933600000-add-insight-metadata"

const TEST_DATABASE_NAME = "kideco_migration_test"

const EXPECTED_TABLES = [
  "api_tokens",
  "app_settings",
  "audit_events",
  "contractors",
  "fact_daily",
  "fact_monthly",
  "forecasts",
  "fr_results",
  "fuel_reference_entries",
  "fuel_prices",
  "hourly_facts",
  "hourly_facts_2026_08",
  "hourly_facts_2026_09",
  "ingest_batches",
  "ingest_exceptions",
  "insights",
  "monthly_plan_units",
  "monthly_plans",
  "notifications",
  "production_targets",
  "raw_ingest_rows",
  "refresh_tokens",
  "review_items",
  "spo_availability",
  "spo_fuel_ranges",
  "spo_productivity",
  "unit_aliases",
  "unit_profiles",
  "unit_types",
  "users",
] as const

interface NameRow {
  name: string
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

function nameRows(value: unknown): NameRow[] {
  if (!Array.isArray(value)) {
    throw new Error("Expected an array of database rows")
  }

  const result: NameRow[] = []
  const rows: unknown[] = value
  for (const row of rows) {
    if (
      typeof row !== "object" ||
      row === null ||
      !("name" in row) ||
      typeof row.name !== "string"
    ) {
      throw new Error("Expected every database row to contain a name")
    }
    result.push({ name: row.name })
  }

  return result
}

describe("database migrations", () => {
  let adminDataSource: DataSource
  let testDataSource: DataSource

  beforeAll(async () => {
    const adminUrl = requiredAdminUrl()
    adminDataSource = new DataSource({ type: "postgres", url: adminUrl })
    await adminDataSource.initialize()
    await adminDataSource.query(`DROP DATABASE IF EXISTS ${TEST_DATABASE_NAME} WITH (FORCE)`)
    await adminDataSource.query(`CREATE DATABASE ${TEST_DATABASE_NAME}`)

    testDataSource = new DataSource({
      type: "postgres",
      url: databaseUrl(adminUrl),
      migrations: [
        InitialSchema1785890400000,
        AddFuelReferenceEntries1785901200000,
        AllowInvalidFuelReferenceSourceRanges1785904800000,
        AddIngestIdempotencyAndReplacements1785912000000,
        AddCalculationResultMetadata1785926400000,
        AddAnalyticsCacheMetadata1785930000000,
        AddInsightMetadata1785933600000,
      ],
      migrationsRun: false,
      migrationsTableName: "migrations",
      synchronize: false,
    })
    await testDataSource.initialize()
  })

  afterAll(async () => {
    if (testDataSource?.isInitialized === true) {
      await testDataSource.destroy()
    }
    if (adminDataSource?.isInitialized === true) {
      await adminDataSource.query(`DROP DATABASE IF EXISTS ${TEST_DATABASE_NAME} WITH (FORCE)`)
      await adminDataSource.destroy()
    }
  })

  it("creates every domain table, required extension, and monthly partition", async () => {
    await expect(testDataSource.runMigrations()).resolves.toHaveLength(7)

    const tableResult: unknown = await testDataSource.query(`
      SELECT tablename AS name
      FROM pg_tables
      WHERE schemaname = 'public' AND tablename <> 'migrations'
      ORDER BY tablename
    `)
    const extensionResult: unknown = await testDataSource.query(`
      SELECT extname AS name FROM pg_extension
      WHERE extname IN ('citext', 'pg_trgm', 'pgcrypto')
      ORDER BY extname
    `)
    const partitionResult: unknown = await testDataSource.query(`
      SELECT child.relname AS name
      FROM pg_inherits
      JOIN pg_class parent ON pg_inherits.inhparent = parent.oid
      JOIN pg_class child ON pg_inherits.inhrelid = child.oid
      WHERE parent.relname = 'hourly_facts'
      ORDER BY child.relname
    `)

    expect(nameRows(tableResult).map(({ name }) => name)).toEqual([...EXPECTED_TABLES].sort())
    expect(nameRows(extensionResult).map(({ name }) => name)).toEqual([
      "citext",
      "pg_trgm",
      "pgcrypto",
    ])
    expect(nameRows(partitionResult).map(({ name }) => name)).toEqual([
      "hourly_facts_2026_08",
      "hourly_facts_2026_09",
    ])
  })

  it("is idempotent through migration tracking", async () => {
    await expect(testDataSource.runMigrations()).resolves.toEqual([])
  })

  it("stores calculation provenance only on fr_results", async () => {
    const resultColumns: unknown = await testDataSource.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'fr_results'
        AND column_name IN ('production_source', 'coverage', 'provisional')
      ORDER BY column_name
    `)
    const monthlyColumns: unknown = await testDataSource.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'fact_monthly'
        AND column_name IN ('production_source', 'coverage', 'provisional')
      ORDER BY column_name
    `)
    expect(nameRows(resultColumns).map(({ name }) => name)).toEqual([
      "coverage",
      "production_source",
      "provisional",
    ])
    expect(nameRows(monthlyColumns)).toEqual([])

    const nullability: unknown = await testDataSource.query(`
      SELECT is_nullable AS name
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'fr_results'
        AND column_name = 'production_bcm'
    `)
    expect(nameRows(nullability).map(({ name }) => name)).toEqual(["YES"])
  })

  it("adds auditable insight source and ownership metadata", async () => {
    const result: unknown = await testDataSource.query(`
      SELECT column_name AS name
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'insights'
        AND column_name IN ('requested_by', 'source', 'provenance', 'payload_metadata')
      ORDER BY column_name
    `)
    expect(nameRows(result).map(({ name }) => name)).toEqual([
      "payload_metadata",
      "provenance",
      "requested_by",
      "source",
    ])
  })

  it("enforces the haul-distance floor", async () => {
    const contractorResult: unknown = await testDataSource.query(`
      INSERT INTO contractors (code, name) VALUES ('TEST', 'Test Contractor') RETURNING id::text AS name
    `)
    const [contractor] = nameRows(contractorResult)
    if (contractor === undefined) {
      throw new Error("Expected the contractor insert to return an id")
    }

    await expect(
      testDataSource.query(
        `INSERT INTO monthly_plans
          (contractor_id, year, month, ob_target_bcm, haul_distance_km)
         VALUES ($1, 2026, 8, 1000, 0.4)`,
        [contractor.name]
      )
    ).rejects.toThrow()
  })

  it("allows one nullable whole-day roll-up but rejects its duplicate", async () => {
    const contractorResult: unknown = await testDataSource.query(`
      SELECT id::text AS name FROM contractors WHERE code = 'TEST'
    `)
    const unitResult: unknown = await testDataSource.query(`
      INSERT INTO unit_types (code, display_name, activity, item_class)
      VALUES ('TEST-UNIT', 'Test Unit', 'loading', 'Excavator OB')
      RETURNING id::text AS name
    `)
    const [contractor] = nameRows(contractorResult)
    const [unit] = nameRows(unitResult)
    if (contractor === undefined || unit === undefined) {
      throw new Error("Expected test master data to exist")
    }

    const insert = `
      INSERT INTO fact_daily
        (contractor_id, unit_type_id, activity, business_date, shift, qty_units_avg,
         operating_hours, fuel_liters, production_bcm, row_count)
      VALUES ($1, $2, 'loading', '2026-08-05', NULL, 1, 1, 1, 1, 1)
    `
    await expect(testDataSource.query(insert, [contractor.name, unit.name])).resolves.toBeDefined()
    await expect(testDataSource.query(insert, [contractor.name, unit.name])).rejects.toThrow()
  })

  it("requires a mapped fuel reference to identify its canonical unit type", async () => {
    const insert = `
      INSERT INTO fuel_reference_entries
        (source_row_number, source_code, normalized_name, brands, low_l_per_hr, mid_l_per_hr,
         high_l_per_hr, source_occurrence_count, is_conflicted, resolution_status)
      VALUES (1, 'SOURCE', 'SOURCE', 'Brand', 1, 2, 3, 1, false, 'mapped')
    `

    await expect(testDataSource.query(insert)).rejects.toThrow()
  })

  it("retains an unmatched fuel reference without inventing a unit mapping", async () => {
    const insert = `
      INSERT INTO fuel_reference_entries
        (source_row_number, source_code, normalized_name, brands, low_l_per_hr, mid_l_per_hr,
         high_l_per_hr, source_occurrence_count, is_conflicted, resolution_status)
      VALUES (2, 'UNMATCHED', 'UNMATCHED', 'Brand', 1, 2, 3, 1, false, 'unmatched')
      RETURNING unit_type_id
    `
    const result: unknown = await testDataSource.query(insert)

    expect(result).toEqual([{ unit_type_id: null }])
  })
})
