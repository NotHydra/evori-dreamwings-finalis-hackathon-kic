import { Module } from "@nestjs/common"

import { AuthModule } from "@/auth/auth.module"
import { DatabaseModule } from "@/database/database.module"

import { CalculationController } from "./calculation.controller"
import { CalculationService } from "./calculation.service"

@Module({
  controllers: [CalculationController],
  imports: [AuthModule, DatabaseModule],
  providers: [CalculationService],
  exports: [CalculationService],
})
export class CalculationModule {}
