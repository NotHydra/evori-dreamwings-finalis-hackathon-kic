import { RequestMethod, ValidationPipe } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import type { NestExpressApplication } from "@nestjs/platform-express"

import { AllExceptionsFilter } from "@/common/http/all-exceptions.filter"
import { RequestIdMiddleware } from "@/common/http/request-id.middleware"
import { RequestLoggingMiddleware } from "@/common/http/request-logging.middleware"
import { ResponseEnvelopeInterceptor } from "@/common/http/response-envelope.interceptor"

export function configureApp(app: NestExpressApplication): void {
  const config = app.get(ConfigService)
  const corsOrigins = config.getOrThrow<string>("CORS_ORIGINS").split(",")

  app.setGlobalPrefix("api/v1", {
    exclude: [
      { path: "health/live", method: RequestMethod.GET },
      { path: "health/ready", method: RequestMethod.GET },
    ],
  })
  app.use(new RequestIdMiddleware().use)
  app.use(new RequestLoggingMiddleware().use)
  app.useGlobalPipes(
    new ValidationPipe({
      forbidNonWhitelisted: true,
      transform: true,
      whitelist: true,
    })
  )
  app.useGlobalInterceptors(new ResponseEnvelopeInterceptor())
  app.useGlobalFilters(new AllExceptionsFilter())
  app.enableCors({
    credentials: true,
    origin: corsOrigins,
  })
  app.disable("x-powered-by")
}
