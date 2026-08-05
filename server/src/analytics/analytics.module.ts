import { Module } from "@nestjs/common"

import { CalculationModule } from "@/calculation/calculation.module"
import { DatabaseModule } from "@/database/database.module"

import { AnalyticsController } from "./analytics.controller"
import { AnalyticsService } from "./analytics.service"

@Module({
  controllers: [AnalyticsController],
  imports: [CalculationModule, DatabaseModule],
  providers: [AnalyticsService],
})
export class AnalyticsModule {}
