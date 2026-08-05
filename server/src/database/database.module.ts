import { Module } from "@nestjs/common"

import AppDataSource from "@/database/data-source"
import { DATABASE_DATA_SOURCE } from "@/database/database.constants"
import { DatabaseReadinessService } from "@/database/database-readiness.service"

@Module({
  providers: [
    {
      provide: DATABASE_DATA_SOURCE,
      useValue: AppDataSource,
    },
    DatabaseReadinessService,
  ],
  exports: [DatabaseReadinessService],
})
export class DatabaseModule {}
