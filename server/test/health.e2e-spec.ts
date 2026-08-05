import type { Server } from "node:http"

import type { NestExpressApplication } from "@nestjs/platform-express"
import { Test } from "@nestjs/testing"
import request from "supertest"

import { AppModule } from "@/app.module"
import { configureApp } from "@/configure-app"
import { DatabaseReadinessService } from "@/database/database-readiness.service"

interface EnvelopeMeta {
  generatedAt: string
  requestId: string
}

interface HealthEnvelope {
  data: {
    checks?: { database: "up"; migrations: "up" }
    status: "ok"
  }
  error: null
  meta: EnvelopeMeta
}

interface ErrorEnvelope {
  data: null
  error: { code: string; message: string }
  meta: EnvelopeMeta
}

describe("HTTP foundation (e2e)", () => {
  let app: NestExpressApplication
  let httpServer: Server

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DatabaseReadinessService)
      .useValue({
        check: jest.fn().mockResolvedValue({
          checks: { database: "up", migrations: "up" },
          status: "ok",
        }),
      })
      .compile()

    app = moduleFixture.createNestApplication<NestExpressApplication>()
    configureApp(app)
    await app.init()
    httpServer = app.getHttpServer()
  })

  afterAll(async () => {
    await app.close()
  })

  it("serves the unversioned live health endpoint in the global envelope", async () => {
    const response = await request(httpServer).get("/health/live").expect(200)
    const body = response.body as HealthEnvelope

    expect(body.data).toEqual({ status: "ok" })
    expect(body.error).toBeNull()
    expect(typeof body.meta.requestId).toBe("string")
    expect(Number.isNaN(Date.parse(body.meta.generatedAt))).toBe(false)
  })

  it("propagates the request ID through the header and envelope", async () => {
    const response = await request(httpServer)
      .get("/health/live")
      .set("x-request-id", "verification-request-123")
      .expect(200)
    const body = response.body as HealthEnvelope

    expect(response.get("x-request-id")).toBe("verification-request-123")
    expect(response.get("x-powered-by")).toBeUndefined()
    expect(body.meta.requestId).toBe("verification-request-123")
  })

  it("serves readiness only after its dependency checks pass", async () => {
    const response = await request(httpServer).get("/health/ready").expect(200)
    const body = response.body as HealthEnvelope

    expect(body.data).toEqual({
      checks: { database: "up", migrations: "up" },
      status: "ok",
    })
    expect(body.error).toBeNull()
  })

  it("returns unknown routes as a safe error envelope", async () => {
    const response = await request(httpServer).get("/api/v1/not-found").expect(404)
    const body = response.body as ErrorEnvelope

    expect(body.data).toBeNull()
    expect(body.error).toEqual({
      code: "NOT_FOUND",
      message: "Cannot GET /api/v1/not-found",
    })
    expect(typeof body.meta.requestId).toBe("string")
    expect(JSON.stringify(body)).not.toContain("stack")
  })
})
