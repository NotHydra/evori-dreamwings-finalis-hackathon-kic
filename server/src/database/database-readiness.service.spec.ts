import type { DataSource, MigrationInterface } from "typeorm"

import { DatabaseConnectionService } from "@/database/database-connection.service"
import { DatabaseReadinessService } from "@/database/database-readiness.service"

interface DataSourceFixture {
  dataSource: DataSource
  destroy: jest.Mock<Promise<void>, []>
  initialize: jest.Mock<Promise<DataSource>, []>
  query: jest.Mock<Promise<unknown>, [string]>
}

function dataSourceFixture(options?: {
  initialized?: boolean
  migrations?: MigrationInterface[]
}): DataSourceFixture {
  const query = jest.fn<Promise<unknown>, [string]>()
  const destroy = jest.fn<Promise<void>, []>()
  const initialize = jest.fn<Promise<DataSource>, []>()
  const fixture = {
    destroy,
    initialize,
    isInitialized: options?.initialized ?? true,
    migrations: options?.migrations ?? [],
    query,
  } as unknown as DataSource
  initialize.mockResolvedValue(fixture)

  return { dataSource: fixture, destroy, initialize, query }
}

function migration(name: string): MigrationInterface {
  return {
    name,
    down: jest.fn(),
    up: jest.fn(),
  }
}

describe("DatabaseReadinessService", () => {
  it("reports ready only when the database and migrations are ready", async () => {
    const fixture = dataSourceFixture()
    fixture.query
      .mockResolvedValueOnce([{ ready: 1 }])
      .mockResolvedValueOnce([{ migrationTable: "migrations" }])
      .mockResolvedValueOnce([])
    const service = new DatabaseReadinessService(new DatabaseConnectionService(fixture.dataSource))

    await expect(service.check()).resolves.toEqual({
      checks: { database: "up", migrations: "up" },
      status: "ok",
    })
  })

  it("reports the database check when PostgreSQL is unavailable", async () => {
    const fixture = dataSourceFixture()
    fixture.query.mockRejectedValueOnce(new Error("connection refused"))
    const service = new DatabaseReadinessService(new DatabaseConnectionService(fixture.dataSource))

    await expect(service.check()).rejects.toMatchObject({
      response: { code: "SERVICE_UNAVAILABLE", details: { check: "database" } },
    })
  })

  it("reports the migration check when the migration table is absent", async () => {
    const fixture = dataSourceFixture()
    fixture.query
      .mockResolvedValueOnce([{ ready: 1 }])
      .mockResolvedValueOnce([{ migrationTable: null }])
    const service = new DatabaseReadinessService(new DatabaseConnectionService(fixture.dataSource))

    await expect(service.check()).rejects.toMatchObject({
      response: { code: "SERVICE_UNAVAILABLE", details: { check: "migrations" } },
    })
  })

  it("reports the migration check when a compiled migration is pending", async () => {
    const fixture = dataSourceFixture({ migrations: [migration("InitialSchema123")] })
    fixture.query
      .mockResolvedValueOnce([{ ready: 1 }])
      .mockResolvedValueOnce([{ migrationTable: "migrations" }])
      .mockResolvedValueOnce([])
    const service = new DatabaseReadinessService(new DatabaseConnectionService(fixture.dataSource))

    await expect(service.check()).rejects.toMatchObject({
      response: { code: "SERVICE_UNAVAILABLE", details: { check: "migrations" } },
    })
  })
})
