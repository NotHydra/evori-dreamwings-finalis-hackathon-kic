import { Module } from "@nestjs/common"
import { ConfigModule } from "@nestjs/config"

import { AuthModule } from "@/auth/auth.module"
import { CalculationModule } from "@/calculation/calculation.module"
import { validateEnvironment } from "@/config/environment"
import { DatabaseModule } from "@/database/database.module"
import { HealthModule } from "@/health/health.module"
import { IngestModule } from "@/ingest/ingest.module"
import { MasterDataModule } from "@/master-data/master-data.module"

@Module({
  imports: [
    ConfigModule.forRoot({
      cache: true,
      isGlobal: true,
      validate: validateEnvironment,
    }),
    AuthModule,
    CalculationModule,
    DatabaseModule,
    HealthModule,
    IngestModule,
    MasterDataModule,
  ],
})
export class AppModule {}
