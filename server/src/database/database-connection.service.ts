import type { OnModuleDestroy } from "@nestjs/common"
import { Inject, Injectable, ServiceUnavailableException } from "@nestjs/common"
import type { DataSource } from "typeorm"

import { DATABASE_DATA_SOURCE } from "@/database/database.constants"

function databaseUnavailable(): ServiceUnavailableException {
  return new ServiceUnavailableException({
    code: "SERVICE_UNAVAILABLE",
    details: { check: "database" },
    message: "Service is not ready",
  })
}

@Injectable()
export class DatabaseConnectionService implements OnModuleDestroy {
  private initialization: Promise<DataSource> | undefined

  constructor(@Inject(DATABASE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async getDataSource(): Promise<DataSource> {
    if (this.dataSource.isInitialized) {
      return this.dataSource
    }

    this.initialization ??= this.dataSource.initialize()
    try {
      return await this.initialization
    } catch {
      this.initialization = undefined
      throw databaseUnavailable()
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.dataSource.isInitialized) {
      await this.dataSource.destroy()
    }
  }
}
