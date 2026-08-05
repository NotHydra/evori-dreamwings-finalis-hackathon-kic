import { Module } from "@nestjs/common"

import { DatabaseModule } from "@/database/database.module"

import { CalculationController } from "./calculation.controller"
import { CalculationService } from "./calculation.service"

@Module({
  controllers: [CalculationController],
  imports: [DatabaseModule],
  providers: [CalculationService],
  exports: [CalculationService],
})
export class CalculationModule {}
