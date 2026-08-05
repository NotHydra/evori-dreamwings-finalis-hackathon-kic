import { ConfigService } from "@nestjs/config"
import { NestFactory } from "@nestjs/core"
import type { NestExpressApplication } from "@nestjs/platform-express"

import { AppModule } from "@/app.module"
import { configureApp } from "@/configure-app"

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule)
  configureApp(app)

  const config = app.get(ConfigService)
  await app.listen(config.getOrThrow<number>("PORT"))
}

void bootstrap()
