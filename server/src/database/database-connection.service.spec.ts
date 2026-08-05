import type { DataSource } from "typeorm"

import { DatabaseConnectionService } from "@/database/database-connection.service"

interface Fixture {
  dataSource: DataSource
  destroy: jest.Mock<Promise<void>, []>
  initialize: jest.Mock<Promise<DataSource>, []>
}

function fixture(initialized = false): Fixture {
  const initialize = jest.fn<Promise<DataSource>, []>()
  const destroy = jest.fn<Promise<void>, []>()
  const dataSource = {
    destroy,
    initialize,
    isInitialized: initialized,
  } as unknown as DataSource
  initialize.mockResolvedValue(dataSource)
  return { dataSource, destroy, initialize }
}

describe("DatabaseConnectionService", () => {
  it("shares one initialization across concurrent consumers", async () => {
    const source = fixture()
    const service = new DatabaseConnectionService(source.dataSource)

    await expect(Promise.all([service.getDataSource(), service.getDataSource()])).resolves.toEqual([
      source.dataSource,
      source.dataSource,
    ])
    expect(source.initialize).toHaveBeenCalledTimes(1)
  })

  it("surfaces initialization failure as service unavailable", async () => {
    const source = fixture()
    source.initialize.mockRejectedValueOnce(new Error("connection refused"))
    const service = new DatabaseConnectionService(source.dataSource)

    await expect(service.getDataSource()).rejects.toMatchObject({
      response: { code: "SERVICE_UNAVAILABLE", details: { check: "database" } },
    })
  })

  it("destroys an initialized data source during shutdown", async () => {
    const source = fixture(true)
    const service = new DatabaseConnectionService(source.dataSource)

    await service.onModuleDestroy()
    expect(source.destroy).toHaveBeenCalledTimes(1)
  })
})
