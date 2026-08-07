import type { Server } from "node:http"
import path from "node:path"

import { ConfigModule } from "@nestjs/config"
import type { NestExpressApplication } from "@nestjs/platform-express"
import { Test } from "@nestjs/testing"
import request from "supertest"
import { DataSource } from "typeorm"

import { AuthModule } from "@/auth/auth.module"
import type { AuthTokensResponse } from "@/auth/auth.types"
import { CalculationModule } from "@/calculation/calculation.module"
import { configureApp } from "@/configure-app"
import { DATABASE_DATA_SOURCE } from "@/database/database.constants"
import { AuditEventEntity } from "@/database/entities/audit-event.entity"
import { NotificationEntity } from "@/database/entities/notification.entity"
import { seedDatabase } from "@/database/seeds/seed-database"
import { ClaudeNarrationAdapter } from "@/insight/claude.adapter"
import { InsightModule } from "@/insight/insight.module"

import { createTestDatabase, destroyTestDatabase, type TestDatabase } from "./database-test-helpers"

const TEST_DATABASE_NAME = "kideco_insight_test"
const ADMIN_EMAIL = "insight.admin@example.test"
const ADMIN_PASSWORD = "insight-integration-password"

interface Envelope<T> {
  data: T | null
  error: { code: string; message: string } | null
  meta: { requestId: string }
}

function envelope<T>(body: unknown): Envelope<T> {
  return body as Envelope<T>
}

describe("insight HTTP provider fallback", () => {
  let dataSource: DataSource | undefined
  let testDatabase: TestDatabase | undefined
  let app: NestExpressApplication | undefined
  let httpServer: Server

  beforeAll(async () => {
    testDatabase = await createTestDatabase(TEST_DATABASE_NAME, [
      path.join(__dirname, "../src/database/entities/*.entity.ts"),
    ])
    dataSource = testDatabase.dataSource
    Object.assign(process.env, {
      ANTHROPIC_API_KEY: "insight-test-key",
      CORS_ORIGINS: "http://localhost:5173",
      DATABASE_URL: testDatabase.databaseUrl,
      JWT_ACCESS_SECRET: "insight-access-secret",
      JWT_ACCESS_TTL: "15m",
      JWT_REFRESH_SECRET: "insight-refresh-secret",
      JWT_REFRESH_TTL: "7d",
      LLM_ENABLED: "true",
      SEED_ADMIN_EMAIL: ADMIN_EMAIL,
      SEED_ADMIN_PASSWORD: ADMIN_PASSWORD,
      SEED_ADMIN_FULL_NAME: "Insight Admin",
    })

    await dataSource.runMigrations()
    await seedDatabase(dataSource)

    const moduleFixture = await Test.createTestingModule({
      imports: [
        AuthModule,
        CalculationModule,
        ConfigModule.forRoot({ isGlobal: true }),
        InsightModule,
      ],
    })
      .overrideProvider(DATABASE_DATA_SOURCE)
      .useValue(dataSource)
      .overrideProvider(ClaudeNarrationAdapter)
      .useValue({ narrate: jest.fn().mockRejectedValue(new Error("provider down")) })
      .compile()
    app = moduleFixture.createNestApplication<NestExpressApplication>()
    configureApp(app)
    await app.init()
    httpServer = app.getHttpServer()
  })

  afterAll(async () => {
    if (app !== undefined) await app.close()
    await destroyTestDatabase(testDatabase, TEST_DATABASE_NAME)
  })

  async function login(): Promise<AuthTokensResponse> {
    const response = await request(httpServer)
      .post("/api/v1/auth/login")
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD })
      .expect(200)
    const data = envelope<AuthTokensResponse>(response.body).data
    if (data === null) throw new Error("Expected login tokens")
    return data
  }

  it("[C28,D2] returns deterministic fallback and audits provider failure", async () => {
    if (dataSource === undefined) throw new Error("Insight database was not initialized")
    const tokens = await login()
    const response = await request(httpServer)
      .post("/api/v1/insights/generate")
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .send({
        force: true,
        layer: "period",
        scopeRef: "period:global:2026-08-01:2026-08-31",
      })
      .expect(200)
    const result = envelope<{ cached: boolean; source: string }>(response.body)
    expect(result.error).toBeNull()
    expect(result.data).toMatchObject({ cached: false, source: "deterministic_fallback" })

    const event = await dataSource.getRepository(AuditEventEntity).findOneByOrFail({
      action: "insight.generate",
    })
    expect(event.context).toMatchObject({ source: "deterministic_fallback", cached: false })
  })

  it("[C28,D2] notifies admins and requester for deterministic threshold flags", async () => {
    if (dataSource === undefined) throw new Error("Insight database was not initialized")
    const contractor = await dataSource.query<Array<{ id: string }>>(
      `INSERT INTO contractors (code, name, is_active)
       VALUES ('INSIGHT-FLAG', 'Insight Flag Contractor', true)
       RETURNING id::text`
    )
    const contractorId = contractor[0]?.id
    if (contractorId === undefined) throw new Error("Insight flag contractor was not created")
    const batch = await dataSource.query<Array<{ id: string }>>(
      `INSERT INTO ingest_batches
        (contractor_id, business_date, shift, source, status, row_count_total, row_count_accepted)
       VALUES ($1, '2026-08-20', '1', 'manual', 'accepted', 1, 1)
       RETURNING id::text`,
      [contractorId]
    )
    const batchId = batch[0]?.id
    if (batchId === undefined) throw new Error("Insight flag batch was not created")
    await dataSource.query(
      `INSERT INTO ingest_exceptions (batch_id, code, severity, message)
       VALUES ($1, 'UNIT_UNKNOWN', 'critical', 'Unknown unit requires review')`,
      [batchId]
    )

    const tokens = await login()
    await request(httpServer)
      .post("/api/v1/insights/generate")
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .send({
        force: true,
        layer: "period",
        scopeRef: "period:global:2026-08-01:2026-08-31",
      })
      .expect(200)

    const notifications = await dataSource.getRepository(NotificationEntity).findBy({
      type: "insight.flag",
    })
    expect(notifications.length).toBeGreaterThanOrEqual(1)
    expect(notifications.map(({ userId }) => userId)).toContain(tokens.user.id)
  })
})
