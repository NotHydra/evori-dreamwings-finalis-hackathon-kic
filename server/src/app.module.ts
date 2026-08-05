import { Module } from "@nestjs/common"
import { ConfigModule } from "@nestjs/config"

import { AnalyticsModule } from "@/analytics/analytics.module"
import { AuthModule } from "@/auth/auth.module"
import { CalculationModule } from "@/calculation/calculation.module"
import { validateEnvironment } from "@/config/environment"
import { DatabaseModule } from "@/database/database.module"
import { HealthModule } from "@/health/health.module"
import { InferenceModule } from "@/inference/inference.module"
import { IngestModule } from "@/ingest/ingest.module"
import { InsightModule } from "@/insight/insight.module"
import { MasterDataModule } from "@/master-data/master-data.module"
import { ReadModelModule } from "@/read-model/read-model.module"

@Module({
  imports: [
    ConfigModule.forRoot({
      cache: true,
      isGlobal: true,
      validate: validateEnvironment,
    }),
    AuthModule,
    AnalyticsModule,
    CalculationModule,
    DatabaseModule,
    HealthModule,
    IngestModule,
    InferenceModule,
    InsightModule,
    MasterDataModule,
    ReadModelModule,
  ],
})
export class AppModule {}
