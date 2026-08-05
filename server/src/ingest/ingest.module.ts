import { Module } from "@nestjs/common"

import { AuthModule } from "@/auth/auth.module"
import { CalculationModule } from "@/calculation/calculation.module"
import { DatabaseModule } from "@/database/database.module"
import { InsightModule } from "@/insight/insight.module"
import { MasterDataModule } from "@/master-data/master-data.module"

import { ExcelParserService } from "./excel-parser.service"
import { IngestController } from "./ingest.controller"
import { IngestPipelineService } from "./ingest-pipeline.service"

@Module({
  controllers: [IngestController],
  imports: [AuthModule, CalculationModule, DatabaseModule, InsightModule, MasterDataModule],
  providers: [ExcelParserService, IngestPipelineService],
})
export class IngestModule {}
