import { forwardRef, Module } from "@nestjs/common"

import { AuditModule } from "@/audit/audit.module"
import { AuthModule } from "@/auth/auth.module"
import { CalculationModule } from "@/calculation/calculation.module"
import { DatabaseModule } from "@/database/database.module"
import { InsightModule } from "@/insight/insight.module"
import { MasterDataModule } from "@/master-data/master-data.module"

import { BatchReplaceController } from "./batch-replace.controller"
import { ExcelParserService } from "./excel-parser.service"
import { IngestController } from "./ingest.controller"
import { IngestPipelineService } from "./ingest-pipeline.service"
import { PostProcessService } from "./postprocess.service"

@Module({
  controllers: [IngestController, BatchReplaceController],
  imports: [
    AuthModule,
    AuditModule,
    CalculationModule,
    DatabaseModule,
    InsightModule,
    forwardRef(() => MasterDataModule),
  ],
  providers: [ExcelParserService, IngestPipelineService, PostProcessService],
  exports: [IngestPipelineService, PostProcessService],
})
export class IngestModule {}
