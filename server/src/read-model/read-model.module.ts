import { Module } from "@nestjs/common"

import { AuditModule } from "@/audit/audit.module"
import { AuthModule } from "@/auth/auth.module"
import { DatabaseModule } from "@/database/database.module"

import { AdminDataService } from "./admin-data.service"
import { ReadModelController } from "./read-model.controller"
import { ReadModelService } from "./read-model.service"

@Module({
  controllers: [ReadModelController],
  imports: [AuthModule, AuditModule, DatabaseModule],
  providers: [AdminDataService, ReadModelService],
})
export class ReadModelModule {}
