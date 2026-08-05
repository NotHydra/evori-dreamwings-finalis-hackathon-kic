import { Module } from "@nestjs/common"

import { AuthModule } from "@/auth/auth.module"
import { DatabaseModule } from "@/database/database.module"
import { MasterDataModule } from "@/master-data/master-data.module"

import { ExcelParserService } from "./excel-parser.service"
import { IngestController } from "./ingest.controller"
import { IngestPipelineService } from "./ingest-pipeline.service"

@Module({
  controllers: [IngestController],
  imports: [AuthModule, DatabaseModule, MasterDataModule],
  providers: [ExcelParserService, IngestPipelineService],
})
export class IngestModule {}
