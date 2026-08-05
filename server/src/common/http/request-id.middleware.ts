import { randomUUID } from "node:crypto"

import type { NextFunction, Request, Response } from "express"

import type { RequestWithId } from "@/common/http/request-with-id"

const REQUEST_ID_HEADER = "x-request-id"

function incomingRequestId(request: Request): string | undefined {
  const value = request.headers[REQUEST_ID_HEADER]
  const candidate = Array.isArray(value) ? value[0] : value

  if (typeof candidate !== "string") {
    return undefined
  }

  const trimmed = candidate.trim()
  return trimmed.length > 0 && trimmed.length <= 128 ? trimmed : undefined
}

export class RequestIdMiddleware {
  readonly use = (request: Request, response: Response, next: NextFunction): void => {
    const requestId = incomingRequestId(request) ?? randomUUID()
    const requestWithId = request as RequestWithId
    requestWithId.requestId = requestId
    response.setHeader(REQUEST_ID_HEADER, requestId)
    next()
  }
}
