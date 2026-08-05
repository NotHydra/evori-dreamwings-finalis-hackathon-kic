import { Module } from "@nestjs/common"

import AppDataSource from "@/database/data-source"
import { DATABASE_DATA_SOURCE } from "@/database/database.constants"
import { DatabaseConnectionService } from "@/database/database-connection.service"
import { DatabaseReadinessService } from "@/database/database-readiness.service"

@Module({
  providers: [
    {
      provide: DATABASE_DATA_SOURCE,
      useValue: AppDataSource,
    },
    DatabaseConnectionService,
    DatabaseReadinessService,
  ],
  exports: [DatabaseConnectionService, DatabaseReadinessService],
})
export class DatabaseModule {}
