import type { ArgumentsHost, ExceptionFilter } from "@nestjs/common"
import { Catch, Logger } from "@nestjs/common"
import type { Response } from "express"

import type { ApiEnvelope } from "@/common/http/api-envelope"
import { createMeta, normalizeException } from "@/common/http/api-envelope"
import type { RequestWithId } from "@/common/http/request-with-id"

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name)

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp()
    const request = http.getRequest<RequestWithId>()
    const response = http.getResponse<Response>()
    const normalized = normalizeException(exception)
    this.logger.error(exception instanceof Error ? exception.stack : String(exception))
    const body: ApiEnvelope<never> = {
      data: null,
      error: normalized.error,
      meta: createMeta(request.requestId),
    }

    response.status(normalized.status).json(body)
  }
}
