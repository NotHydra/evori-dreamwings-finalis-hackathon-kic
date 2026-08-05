import type { OnModuleDestroy } from "@nestjs/common"
import { Inject, Injectable, ServiceUnavailableException } from "@nestjs/common"
import type { DataSource } from "typeorm"

import { DATABASE_DATA_SOURCE } from "@/database/database.constants"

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
export class DatabaseReadinessService implements OnModuleDestroy {
  private initialization: Promise<DataSource> | undefined

  constructor(@Inject(DATABASE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async check(): Promise<ReadinessStatus> {
    try {
      await this.ensureInitialized()
      await this.dataSource.query("SELECT 1")
    } catch {
      throw unavailable("database")
    }

    await this.assertMigrationsApplied()

    return {
      checks: {
        database: "up",
        migrations: "up",
      },
      status: "ok",
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.dataSource.isInitialized) {
      await this.dataSource.destroy()
    }
  }

  private async ensureInitialized(): Promise<void> {
    if (this.dataSource.isInitialized) {
      return
    }

    this.initialization ??= this.dataSource.initialize()
    try {
      await this.initialization
    } catch (error) {
      this.initialization = undefined
      throw error
    }
  }

  private async assertMigrationsApplied(): Promise<void> {
    let tableRows: unknown
    try {
      tableRows = await this.dataSource.query(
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
      migrationRows = await this.dataSource.query('SELECT "name" FROM "migrations"')
    } catch {
      throw unavailable("migrations")
    }

    if (!isMigrationNameRows(migrationRows)) {
      throw unavailable("migrations")
    }

    const executed = new Set(migrationRows.map(({ name }) => name))
    const hasPending = this.dataSource.migrations.some((migration) => {
      const name = migration.name ?? migration.constructor.name
      return !executed.has(name)
    })
    if (hasPending) {
      throw unavailable("migrations")
    }
  }
}
