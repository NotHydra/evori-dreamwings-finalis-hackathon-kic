import { Module } from "@nestjs/common"

import { AuthModule } from "@/auth/auth.module"
import { CalculationModule } from "@/calculation/calculation.module"
import { DatabaseModule } from "@/database/database.module"
import { InferenceModule } from "@/inference/inference.module"

import { AliasResolutionService } from "./alias-resolution.service"
import { AliasController, MasterDataController } from "./master-data.controller"
import { MasterDataService } from "./master-data.service"
import { ReplayService } from "./replay.service"
import { ReviewController } from "./review.controller"
import { ReviewService } from "./review.service"

@Module({
  controllers: [AliasController, MasterDataController, ReviewController],
  imports: [AuthModule, CalculationModule, DatabaseModule, InferenceModule],
  providers: [AliasResolutionService, MasterDataService, ReplayService, ReviewService],
  exports: [AliasResolutionService, MasterDataService, ReplayService, ReviewService],
})
export class MasterDataModule {}
