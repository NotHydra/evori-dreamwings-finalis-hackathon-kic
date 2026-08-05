import { Module } from "@nestjs/common"

import { AuthModule } from "@/auth/auth.module"
import { CalculationModule } from "@/calculation/calculation.module"
import { DatabaseModule } from "@/database/database.module"

import { ClaudeNarrationAdapter } from "./claude.adapter"
import { InsightController } from "./insight.controller"
import { InsightService } from "./insight.service"
import { InsightPayloadBuilder } from "./payload-builder"

@Module({
  controllers: [InsightController],
  exports: [InsightService],
  imports: [AuthModule, CalculationModule, DatabaseModule],
  providers: [ClaudeNarrationAdapter, InsightPayloadBuilder, InsightService],
})
export class InsightModule {}
