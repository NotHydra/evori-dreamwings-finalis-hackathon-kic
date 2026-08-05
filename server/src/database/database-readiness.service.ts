import { Injectable, ServiceUnavailableException } from "@nestjs/common"
import type { DataSource } from "typeorm"

import { DatabaseConnectionService } from "@/database/database-connection.service"

interface MigrationTableRow {
  migrationTable: string | null
}

interface MigrationNameRow {
  name: string
}

export interface ReadinessStatus {
  checks: {
    database: "up"
    migrations: "up"
  }
  status: "ok"
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function isMigrationTableRows(value: unknown): value is MigrationTableRow[] {
  if (!Array.isArray(value) || value.length !== 1) {
    return false
  }

  const first: unknown = value[0]
  if (!isRecord(first)) {
    return false
  }

  const migrationTable = first.migrationTable
  return typeof migrationTable === "string" || migrationTable === null
}

function isMigrationNameRows(value: unknown): value is MigrationNameRow[] {
  if (!Array.isArray(value)) {
    return false
  }

  const rows: unknown[] = value
  return rows.every((row) => isRecord(row) && typeof row.name === "string")
}

function unavailable(check: "database" | "migrations"): ServiceUnavailableException {
  return new ServiceUnavailableException({
    code: "SERVICE_UNAVAILABLE",
    details: { check },
    message: "Service is not ready",
  })
}

@Injectable()
export class DatabaseReadinessService {
  constructor(private readonly connection: DatabaseConnectionService) {}

  async check(): Promise<ReadinessStatus> {
    let dataSource: DataSource
    try {
      dataSource = await this.connection.getDataSource()
      await dataSource.query("SELECT 1")
    } catch {
      throw unavailable("database")
    }

    await this.assertMigrationsApplied(dataSource)

    return {
      checks: {
        database: "up",
        migrations: "up",
      },
      status: "ok",
    }
  }

  private async assertMigrationsApplied(dataSource: DataSource): Promise<void> {
    let tableRows: unknown
    try {
      tableRows = await dataSource.query(
        "SELECT to_regclass(current_schema() || '.migrations')::text AS \"migrationTable\""
      )
    } catch {
      throw unavailable("migrations")
    }

    if (!isMigrationTableRows(tableRows) || tableRows[0].migrationTable === null) {
      throw unavailable("migrations")
    }

    let migrationRows: unknown
    try {
      migrationRows = await dataSource.query('SELECT "name" FROM "migrations"')
    } catch {
      throw unavailable("migrations")
    }

    if (!isMigrationNameRows(migrationRows)) {
      throw unavailable("migrations")
    }

    const executed = new Set(migrationRows.map(({ name }) => name))
    const hasPending = dataSource.migrations.some((migration) => {
      const name = migration.name ?? migration.constructor.name
      return !executed.has(name)
    })
    if (hasPending) {
      throw unavailable("migrations")
    }
  }
}
