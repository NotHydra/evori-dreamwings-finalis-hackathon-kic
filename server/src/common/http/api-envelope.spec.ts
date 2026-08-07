import { BadRequestException, ServiceUnavailableException } from "@nestjs/common"

import { normalizeException, successEnvelope } from "@/common/http/api-envelope"

describe("API envelope", () => {
  const generatedAt = new Date("2026-08-05T09:12:00.000Z")

  it("wraps successful data with request metadata", () => {
    expect(successEnvelope({ status: "ok" }, "request-123", generatedAt)).toEqual({
      data: { status: "ok" },
      error: null,
      meta: {
        generatedAt: "2026-08-05T09:12:00.000Z",
        requestId: "request-123",
      },
    })
  })

  it("[D15] normalizes validation errors without exposing internals", () => {
    expect(normalizeException(new BadRequestException(["name must be a string"]))).toEqual({
      status: 400,
      error: {
        code: "VALIDATION_ERROR",
        details: { messages: ["name must be a string"] },
        message: "Request validation failed",
      },
    })
  })

  it("[D15] normalizes unexpected failures without exposing their message", () => {
    expect(normalizeException(new Error("database password leaked"))).toEqual({
      status: 500,
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred",
      },
    })
  })

  it("preserves a stable service error code and safe readiness detail", () => {
    const exception = new ServiceUnavailableException({
      code: "SERVICE_UNAVAILABLE",
      details: { check: "database" },
      message: "Service is not ready",
    })

    expect(normalizeException(exception)).toEqual({
      status: 503,
      error: {
        code: "SERVICE_UNAVAILABLE",
        details: { check: "database" },
        message: "Service is not ready",
      },
    })
  })
})
