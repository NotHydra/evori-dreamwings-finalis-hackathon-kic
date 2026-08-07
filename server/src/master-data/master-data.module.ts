import { forwardRef, Module } from "@nestjs/common"

import { AuditModule } from "@/audit/audit.module"
import { AuthModule } from "@/auth/auth.module"
import { CalculationModule } from "@/calculation/calculation.module"
import { DatabaseModule } from "@/database/database.module"
import { InferenceModule } from "@/inference/inference.module"
import { IngestModule } from "@/ingest/ingest.module"

import { AliasResolutionService } from "./alias-resolution.service"
import { AliasController, MasterDataController } from "./master-data.controller"
import { MasterDataService } from "./master-data.service"
import { ReplayService } from "./replay.service"
import { ReviewController } from "./review.controller"
import { ReviewService } from "./review.service"

@Module({
  controllers: [AliasController, MasterDataController, ReviewController],
  imports: [
    AuthModule,
    AuditModule,
    CalculationModule,
    DatabaseModule,
    InferenceModule,
    forwardRef(() => IngestModule),
  ],
  providers: [AliasResolutionService, MasterDataService, ReplayService, ReviewService],
  exports: [AliasResolutionService, MasterDataService, ReplayService, ReviewService],
})
export class MasterDataModule {}
