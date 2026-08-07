import { DataSource } from "typeorm"

import {
  createTestDatabase,
  destroyTestDatabase,
  TEST_MIGRATIONS,
  type TestDatabase,
} from "./database-test-helpers"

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
  "ingest_files",
  "ingest_batches",
  "ingest_exceptions",
  "insights",
  "monthly_plan_units",
  "monthly_plans",
  "notifications",
  "production_targets",
  "postprocess_jobs",
  "rate_limit_counters",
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
  let testDataSource: DataSource
  let testDatabase: TestDatabase | undefined

  beforeAll(async () => {
    testDatabase = await createTestDatabase(TEST_DATABASE_NAME)
    testDataSource = testDatabase.dataSource
  })

  afterAll(async () => {
    await destroyTestDatabase(testDatabase, TEST_DATABASE_NAME)
  })

  it("creates every domain table, required extension, and monthly partition", async () => {
    await expect(testDataSource.runMigrations()).resolves.toHaveLength(TEST_MIGRATIONS.length)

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

  it("[F0] is idempotent through migration tracking", async () => {
    await expect(testDataSource.runMigrations()).resolves.toEqual([])
  })

  it("stores calculation provenance only on fr_results", async () => {
    const resultColumns: unknown = await testDataSource.query(`
      SELECT column_name AS name
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'fr_results'
        AND column_name IN ('production_source', 'coverage', 'provisional')
      ORDER BY column_name
    `)
    const monthlyColumns: unknown = await testDataSource.query(`
      SELECT column_name AS name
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

  it("[D4] restricts the application role to insert-only audit access", async () => {
    const inserted: unknown = await testDataSource.query(
      `INSERT INTO audit_events
        (actor_user_id, action, entity_type, entity_id, before_state, after_state, context)
       VALUES (NULL, 'test', 'test', 'role-test', NULL, NULL, '{}'::jsonb)
       RETURNING id::text AS name`
    )
    const [event] = nameRows(inserted)
    if (event === undefined) throw new Error("Expected an audit event")

    await testDataSource.query("SET ROLE kideco_app")
    try {
      await expect(
        testDataSource.query("UPDATE audit_events SET action = 'changed' WHERE id = $1", [
          event.name,
        ])
      ).rejects.toThrow()
      await expect(
        testDataSource.query("DELETE FROM audit_events WHERE id = $1", [event.name])
      ).rejects.toThrow()
      await expect(
        testDataSource.query(
          `INSERT INTO audit_events
            (actor_user_id, action, entity_type, entity_id, before_state, after_state, context)
           VALUES (NULL, 'test-insert', 'test', 'role-test-2', NULL, NULL, '{}'::jsonb)`
        )
      ).resolves.toBeDefined()
    } finally {
      await testDataSource.query("RESET ROLE")
    }

    await testDataSource.query("ALTER ROLE kideco_app LOGIN PASSWORD 'migration-test-app'")
    const appUrl = new URL(testDatabase?.databaseUrl ?? "")
    appUrl.username = "kideco_app"
    appUrl.password = "migration-test-app"
    const applicationDataSource = new DataSource({ type: "postgres", url: appUrl.toString() })
    await applicationDataSource.initialize()
    try {
      const appInsert: unknown = await applicationDataSource.query(
        `INSERT INTO audit_events
          (actor_user_id, action, entity_type, entity_id, before_state, after_state, context)
         VALUES (NULL, 'app-test', 'test', 'app-role-test', NULL, NULL, '{}'::jsonb)
         RETURNING id::text AS name`
      )
      const [appEvent] = nameRows(appInsert)
      if (appEvent === undefined) throw new Error("Expected the application role to insert")
      await expect(
        applicationDataSource.query("UPDATE audit_events SET action = 'changed' WHERE id = $1", [
          appEvent.name,
        ])
      ).rejects.toThrow()
      await expect(
        applicationDataSource.query("DELETE FROM audit_events WHERE id = $1", [appEvent.name])
      ).rejects.toThrow()
      await testDataSource.query("DELETE FROM audit_events WHERE id = $1", [appEvent.name])
    } finally {
      await applicationDataSource.destroy()
    }
  })

  it("[B7] rolls back the whole batch when the fact uniqueness constraint fails", async () => {
    const contractorResult: unknown = await testDataSource.query(
      `INSERT INTO contractors (code, name) VALUES ('B7-CONTRACTOR', 'B7 Contractor')
       RETURNING id::text AS name`
    )
    const unitResult: unknown = await testDataSource.query(
      `INSERT INTO unit_types (code, display_name, activity, item_class)
       VALUES ('B7-UNIT', 'B7 Unit', 'loading', 'test')
       RETURNING id::text AS name`
    )
    const contractor = nameRows(contractorResult)[0]?.name
    const unit = nameRows(unitResult)[0]?.name
    if (contractor === undefined || unit === undefined) {
      throw new Error("Expected B7 reference rows")
    }

    await expect(
      testDataSource.transaction(async (manager) => {
        const batchRows: Array<{ id: string }> = await manager.query(
          `INSERT INTO ingest_batches
             (contractor_id, business_date, shift, source, status, row_count_total)
           VALUES ($1, '2026-08-14', '1', 'manual', 'accepted', 1)
           RETURNING id::text AS id`,
          [contractor]
        )
        const batchId = batchRows[0]?.id
        if (batchId === undefined) throw new Error("Expected B7 batch")
        const rawRows: Array<{ id: string }> = await manager.query(
          `INSERT INTO raw_ingest_rows (batch_id, row_number, payload)
           VALUES ($1, 1, '{}'::jsonb)
           RETURNING id::text AS id`,
          [batchId]
        )
        const rawRowId = rawRows[0]?.id
        if (rawRowId === undefined) throw new Error("Expected B7 raw row")
        const factSql = `
          INSERT INTO hourly_facts
            (batch_id, source_raw_row_id, contractor_id, unit_type_id, activity, ts_hour,
             business_date, shift, qty_units, operating_hours, fuel_liters, production_bcm, source)
          VALUES ($1, $2, $3, $4, 'loading', '2026-08-14T06:00:00Z', '2026-08-14', '1',
                  1, 1, 10, 100, 'manual')`
        await manager.query(factSql, [batchId, rawRowId, contractor, unit])
        await manager.query(factSql, [batchId, rawRowId, contractor, unit])
      })
    ).rejects.toThrow()

    const remaining: Array<{ count: number }> = await testDataSource.query(
      `SELECT COUNT(*)::int AS count FROM hourly_facts WHERE business_date = '2026-08-14'`
    )
    expect(remaining[0]?.count).toBe(0)
  })
})
