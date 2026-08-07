import { DataSource, type DataSourceOptions } from "typeorm"

import { InitialSchema1785890400000 } from "@/database/migrations/1785890400000-initial-schema"
import { AddFuelReferenceEntries1785901200000 } from "@/database/migrations/1785901200000-add-fuel-reference-entries"
import { AllowInvalidFuelReferenceSourceRanges1785904800000 } from "@/database/migrations/1785904800000-allow-invalid-fuel-reference-source-ranges"
import { AddIngestIdempotencyAndReplacements1785912000000 } from "@/database/migrations/1785912000000-add-ingest-idempotency-and-replacements"
import { AddCalculationResultMetadata1785926400000 } from "@/database/migrations/1785926400000-add-calculation-result-metadata"
import { AddAnalyticsCacheMetadata1785930000000 } from "@/database/migrations/1785930000000-add-analytics-cache-metadata"
import { AddInsightMetadata1785933600000 } from "@/database/migrations/1785933600000-add-insight-metadata"
import { AddForecastModelMetadata1785937200000 } from "@/database/migrations/1785937200000-add-forecast-model-metadata"
import { AddIngestIntegrityAndPostprocess1785940800000 } from "@/database/migrations/1785940800000-add-ingest-integrity-and-postprocess"
import { AddDatabaseRolePrivileges1785944400000 } from "@/database/migrations/1785944400000-add-database-role-privileges"
import { AddRateLimitCounters1785948000000 } from "@/database/migrations/1785948000000-add-rate-limit-counters"

export const TEST_MIGRATIONS = [
  InitialSchema1785890400000,
  AddFuelReferenceEntries1785901200000,
  AllowInvalidFuelReferenceSourceRanges1785904800000,
  AddIngestIdempotencyAndReplacements1785912000000,
  AddCalculationResultMetadata1785926400000,
  AddAnalyticsCacheMetadata1785930000000,
  AddInsightMetadata1785933600000,
  AddForecastModelMetadata1785937200000,
  AddIngestIntegrityAndPostprocess1785940800000,
  AddDatabaseRolePrivileges1785944400000,
  AddRateLimitCounters1785948000000,
]

export interface TestDatabase {
  adminDataSource: DataSource
  dataSource: DataSource
  databaseUrl: string
}

export function requiredTestDatabaseAdminUrl(): string {
  const value = process.env.TEST_DATABASE_ADMIN_URL
  if (value === undefined || value.trim() === "") {
    throw new Error(
      "TEST_DATABASE_ADMIN_URL is required; provide a PostgreSQL admin URL for integration tests"
    )
  }

  return value.trim()
}

export function testDatabaseUrl(adminUrl: string, databaseName: string): string {
  const parsed = new URL(adminUrl)
  parsed.pathname = `/${databaseName}`
  return parsed.toString()
}

export async function createTestDatabase(
  databaseName: string,
  entities?: DataSourceOptions["entities"]
): Promise<TestDatabase> {
  const adminUrl = requiredTestDatabaseAdminUrl()
  const adminDataSource = new DataSource({ type: "postgres", url: adminUrl })
  await adminDataSource.initialize()
  await adminDataSource.query(`DROP DATABASE IF EXISTS ${databaseName} WITH (FORCE)`)
  await adminDataSource.query(`CREATE DATABASE ${databaseName}`)

  const databaseUrl = testDatabaseUrl(adminUrl, databaseName)
  const dataSource = new DataSource({
    type: "postgres",
    url: databaseUrl,
    entities,
    migrations: TEST_MIGRATIONS,
    migrationsRun: false,
    migrationsTableName: "migrations",
    synchronize: false,
  })
  await dataSource.initialize()

  return { adminDataSource, dataSource, databaseUrl }
}

export async function destroyTestDatabase(
  database: TestDatabase | undefined,
  databaseName: string
): Promise<void> {
  if (database?.dataSource.isInitialized === true) {
    await database.dataSource.destroy()
  }
  if (database?.adminDataSource.isInitialized === true) {
    await database.adminDataSource.query(`DROP DATABASE IF EXISTS ${databaseName} WITH (FORCE)`)
    await database.adminDataSource.destroy()
  }
}
