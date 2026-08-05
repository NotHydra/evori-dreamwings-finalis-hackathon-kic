import { HttpException, HttpStatus } from "@nestjs/common"

export interface ApiError {
  code: string
  message: string
  details?: unknown
}

export interface ApiMeta {
  generatedAt: string
  requestId: string
}

export interface ApiEnvelope<T> {
  data: T | null
  error: ApiError | null
  meta: ApiMeta
}

interface NormalizedException {
  error: ApiError
  status: number
}

const STATUS_CODES: Partial<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: "VALIDATION_ERROR",
  [HttpStatus.UNAUTHORIZED]: "UNAUTHENTICATED",
  [HttpStatus.FORBIDDEN]: "FORBIDDEN",
  [HttpStatus.NOT_FOUND]: "NOT_FOUND",
  [HttpStatus.TOO_MANY_REQUESTS]: "RATE_LIMITED",
}

function messageFromResponse(response: unknown, fallback: string): string {
  if (typeof response === "string") {
    return response
  }

  if (typeof response === "object" && response !== null && "message" in response) {
    const message = response.message
    if (typeof message === "string") {
      return message
    }
    if (Array.isArray(message) && message.every((item) => typeof item === "string")) {
      return "Request validation failed"
    }
  }

  return fallback
}

function detailsFromResponse(response: unknown): unknown {
  if (typeof response !== "object" || response === null || !("message" in response)) {
    return undefined
  }

  return Array.isArray(response.message) ? { messages: response.message } : undefined
}

export function createMeta(requestId: string, generatedAt = new Date()): ApiMeta {
  return {
    generatedAt: generatedAt.toISOString(),
    requestId,
  }
}

export function successEnvelope<T>(data: T, requestId: string, generatedAt?: Date): ApiEnvelope<T> {
  return {
    data,
    error: null,
    meta: createMeta(requestId, generatedAt),
  }
}

export function normalizeException(exception: unknown): NormalizedException {
  if (exception instanceof HttpException) {
    const status = exception.getStatus()
    const response = exception.getResponse()
    const details = detailsFromResponse(response)

    return {
      status,
      error: {
        code: STATUS_CODES[status] ?? "HTTP_ERROR",
        message: messageFromResponse(response, exception.message),
        ...(details === undefined ? {} : { details }),
      },
    }
  }

  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred",
    },
  }
}
