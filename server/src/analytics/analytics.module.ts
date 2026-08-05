import { Module } from "@nestjs/common"

import { AuthModule } from "@/auth/auth.module"
import { CalculationModule } from "@/calculation/calculation.module"
import { DatabaseModule } from "@/database/database.module"
import { InferenceModule } from "@/inference/inference.module"

import { AnalyticsController } from "./analytics.controller"
import { AnalyticsService } from "./analytics.service"

@Module({
  controllers: [AnalyticsController],
  imports: [AuthModule, CalculationModule, DatabaseModule, InferenceModule],
  providers: [AnalyticsService],
})
export class AnalyticsModule {}
