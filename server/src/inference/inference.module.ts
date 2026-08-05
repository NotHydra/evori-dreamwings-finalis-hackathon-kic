import { Global, Module } from "@nestjs/common"
import { ConfigModule } from "@nestjs/config"

import { InferenceClient } from "./inference.client"

@Global()
@Module({
  imports: [ConfigModule],
  providers: [InferenceClient],
  exports: [InferenceClient],
})
export class InferenceModule {}
