import { Module } from "@nestjs/common"

import { AuthModule } from "@/auth/auth.module"
import { DatabaseModule } from "@/database/database.module"

import { ReadModelController } from "./read-model.controller"
import { ReadModelService } from "./read-model.service"

@Module({
  controllers: [ReadModelController],
  imports: [AuthModule, DatabaseModule],
  providers: [ReadModelService],
})
export class ReadModelModule {}
