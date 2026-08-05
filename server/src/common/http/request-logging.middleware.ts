import type { NextFunction, Response } from "express"

import type { RequestWithId } from "@/common/http/request-with-id"

interface RequestLogEntry {
  durationMs: number
  level: "info"
  method: string
  path: string
  requestId: string
  status: number
  timestamp: string
  userId: string | null
}

export class RequestLoggingMiddleware {
  readonly use = (request: RequestWithId, response: Response, next: NextFunction): void => {
    const startedAt = process.hrtime.bigint()

    response.once("finish", () => {
      const durationMs = Number((process.hrtime.bigint() - startedAt) / 1_000_000n)
      const entry: RequestLogEntry = {
        durationMs,
        level: "info",
        method: request.method,
        path: request.originalUrl,
        requestId: request.requestId,
        status: response.statusCode,
        timestamp: new Date().toISOString(),
        userId: request.authenticatedUserId ?? null,
      }

      process.stdout.write(`${JSON.stringify(entry)}\n`)
    })

    next()
  }
}
