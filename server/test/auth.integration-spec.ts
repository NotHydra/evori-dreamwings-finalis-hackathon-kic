import { createHash } from "node:crypto"
import type { Server } from "node:http"

import { Controller, Module, Post, Req, UseGuards } from "@nestjs/common"
import { ConfigModule } from "@nestjs/config"
import type { NestExpressApplication } from "@nestjs/platform-express"
import { Test } from "@nestjs/testing"
import request from "supertest"
import { DataSource } from "typeorm"

import { ApiTokenGuard } from "@/auth/api-token.guard"
import { AuthModule } from "@/auth/auth.module"
import type { AuthTokensResponse } from "@/auth/auth.types"
import type { PrincipalRequest } from "@/auth/auth-request"
import {
  AllowAuthModes,
  AuthMode,
  Capability,
  FmsApiTokenRoute,
  RequireCapabilities,
} from "@/auth/authz"
import { CapabilityGuard } from "@/auth/capability.guard"
import { configureApp } from "@/configure-app"
import { DATABASE_DATA_SOURCE } from "@/database/database.constants"
import { DatabaseModule } from "@/database/database.module"
import { ApiTokenEntity } from "@/database/entities/api-token.entity"
import { AppSettingEntity } from "@/database/entities/app-setting.entity"
import { AuditEventEntity } from "@/database/entities/audit-event.entity"
import { ContractorEntity } from "@/database/entities/contractor.entity"
import { UserRole } from "@/database/entities/database.enums"
import { FuelReferenceEntryEntity } from "@/database/entities/fuel-reference-entry.entity"
import { ProductionTargetEntity } from "@/database/entities/production-target.entity"
import { RefreshTokenEntity } from "@/database/entities/refresh-token.entity"
import { SpoAvailabilityEntity } from "@/database/entities/spo-availability.entity"
import { SpoFuelRangeEntity } from "@/database/entities/spo-fuel-range.entity"
import { SpoProductivityEntity } from "@/database/entities/spo-productivity.entity"
import { UnitAliasEntity } from "@/database/entities/unit-alias.entity"
import { UnitTypeEntity } from "@/database/entities/unit-type.entity"
import { UserEntity } from "@/database/entities/user.entity"
import { InitialSchema1785890400000 } from "@/database/migrations/1785890400000-initial-schema"
import { AddFuelReferenceEntries1785901200000 } from "@/database/migrations/1785901200000-add-fuel-reference-entries"
import { AllowInvalidFuelReferenceSourceRanges1785904800000 } from "@/database/migrations/1785904800000-allow-invalid-fuel-reference-source-ranges"
import { seedDatabase } from "@/database/seeds/seed-database"

const TEST_DATABASE_NAME = "kideco_auth_test"
const ADMIN_EMAIL = "auth.admin@example.test"
const ADMIN_PASSWORD = "auth-integration-password"

interface Envelope<T> {
  data: T | null
  error: { code: string; message: string } | null
  meta: { requestId: string }
}

interface TextRow {
  value: string
}

interface CountRow {
  count: number
}

function requiredAdminUrl(): string {
  const value = process.env.TEST_DATABASE_ADMIN_URL
  if (value === undefined || value.trim() === "") {
    throw new Error("TEST_DATABASE_ADMIN_URL is required")
  }
  return value.trim()
}

function databaseUrl(adminUrl: string): string {
  const parsed = new URL(adminUrl)
  parsed.pathname = `/${TEST_DATABASE_NAME}`
  return parsed.toString()
}

function singleRow<Row>(value: unknown): Row {
  if (!Array.isArray(value) || value.length !== 1) {
    throw new Error("Expected exactly one database row")
  }
  return value[0] as Row
}

function envelope<T>(body: unknown): Envelope<T> {
  return body as Envelope<T>
}

@Controller("ingest")
@UseGuards(ApiTokenGuard, CapabilityGuard)
@FmsApiTokenRoute()
@AllowAuthModes(AuthMode.ApiToken)
@RequireCapabilities(Capability.SubmitFms)
class FmsBoundaryProbeController {
  @Post("fms")
  probe(@Req() request: PrincipalRequest): { contractorId: string } {
    const principal = request.authPrincipal
    if (principal?.kind !== "api-token") {
      throw new Error("FMS boundary probe requires an API token principal")
    }
    return { contractorId: principal.contractorId }
  }
}

@Module({
  controllers: [FmsBoundaryProbeController],
  imports: [AuthModule, DatabaseModule],
})
class FmsBoundaryProbeModule {}

describe("auth sessions", () => {
  let adminDataSource: DataSource | undefined
  let testDataSource: DataSource | undefined
  let app: NestExpressApplication | undefined
  let httpServer: Server

  beforeAll(async () => {
    const adminUrl = requiredAdminUrl()
    const authDatabaseUrl = databaseUrl(adminUrl)
    Object.assign(process.env, {
      CORS_ORIGINS: "http://localhost:5173",
      DATABASE_URL: authDatabaseUrl,
      JWT_ACCESS_SECRET: "auth-integration-access-secret",
      JWT_ACCESS_TTL: "15m",
      JWT_REFRESH_SECRET: "auth-integration-refresh-secret",
      JWT_REFRESH_TTL: "7d",
      SEED_ADMIN_EMAIL: ADMIN_EMAIL,
      SEED_ADMIN_PASSWORD: ADMIN_PASSWORD,
      SEED_ADMIN_FULL_NAME: "Auth Integration Admin",
    })

    adminDataSource = new DataSource({ type: "postgres", url: adminUrl })
    await adminDataSource.initialize()
    await adminDataSource.query(`DROP DATABASE IF EXISTS ${TEST_DATABASE_NAME} WITH (FORCE)`)
    await adminDataSource.query(`CREATE DATABASE ${TEST_DATABASE_NAME}`)

    testDataSource = new DataSource({
      type: "postgres",
      url: authDatabaseUrl,
      entities: [
        ApiTokenEntity,
        AppSettingEntity,
        AuditEventEntity,
        ContractorEntity,
        FuelReferenceEntryEntity,
        ProductionTargetEntity,
        RefreshTokenEntity,
        SpoAvailabilityEntity,
        SpoFuelRangeEntity,
        SpoProductivityEntity,
        UnitAliasEntity,
        UnitTypeEntity,
        UserEntity,
      ],
      migrations: [
        InitialSchema1785890400000,
        AddFuelReferenceEntries1785901200000,
        AllowInvalidFuelReferenceSourceRanges1785904800000,
      ],
      migrationsRun: false,
      migrationsTableName: "migrations",
      synchronize: false,
    })
    await testDataSource.initialize()
    await testDataSource.runMigrations()
    await seedDatabase(testDataSource)

    const moduleFixture = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true }), FmsBoundaryProbeModule],
    })
      .overrideProvider(DATABASE_DATA_SOURCE)
      .useValue(testDataSource)
      .compile()
    app = moduleFixture.createNestApplication<NestExpressApplication>()
    configureApp(app)
    await app.init()
    httpServer = app.getHttpServer()
  })

  afterAll(async () => {
    if (app !== undefined) {
      await app.close()
    } else if (testDataSource?.isInitialized === true) {
      await testDataSource.destroy()
    }
    if (adminDataSource?.isInitialized === true) {
      await adminDataSource.query(`DROP DATABASE IF EXISTS ${TEST_DATABASE_NAME} WITH (FORCE)`)
      await adminDataSource.destroy()
    }
  })

  async function login(
    email = ADMIN_EMAIL,
    password = ADMIN_PASSWORD
  ): Promise<AuthTokensResponse> {
    if (app === undefined) {
      throw new Error("Auth test application was not initialized")
    }
    const response = await request(httpServer)
      .post("/api/v1/auth/login")
      .send({ email, password })
      .expect(200)
    const body = envelope<AuthTokensResponse>(response.body)
    if (body.data === null) {
      throw new Error("Expected login tokens")
    }
    return body.data
  }

  it("issues enveloped tokens and stores only the refresh hash", async () => {
    const tokens = await login()
    expect(tokens.expiresIn).toBe(900)
    expect(tokens.user).toMatchObject({ fullName: "Auth Integration Admin", role: "admin" })
    expect(tokens.refreshToken).toMatch(/^[A-Za-z0-9_-]{43}$/)

    if (testDataSource === undefined) {
      throw new Error("Auth test data source was not initialized")
    }
    const result: unknown = await testDataSource.query(
      `SELECT token_hash AS value FROM refresh_tokens ORDER BY created_at DESC LIMIT 1`
    )
    const stored = singleRow<TextRow>(result).value
    expect(stored).toMatch(/^[a-f0-9]{64}$/)
    expect(stored).not.toBe(tokens.refreshToken)
  })

  it("returns the same generic error for unknown, invalid, and inactive accounts", async () => {
    if (app === undefined || testDataSource === undefined) {
      throw new Error("Auth integration fixture was not initialized")
    }
    const unknown = await request(httpServer)
      .post("/api/v1/auth/login")
      .send({ email: "unknown@example.test", password: "incorrect" })
      .expect(401)
    const invalid = await request(httpServer)
      .post("/api/v1/auth/login")
      .send({ email: ADMIN_EMAIL, password: "incorrect" })
      .expect(401)
    await testDataSource
      .getRepository(UserEntity)
      .update({ email: ADMIN_EMAIL }, { isActive: false })
    const inactive = await request(httpServer)
      .post("/api/v1/auth/login")
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD })
      .expect(401)
    await testDataSource
      .getRepository(UserEntity)
      .update({ email: ADMIN_EMAIL }, { isActive: true })

    const errors = [unknown, invalid, inactive].map((response) => envelope(response.body).error)
    expect(errors).toEqual([
      { code: "UNAUTHENTICATED", message: "Invalid or expired credentials" },
      { code: "UNAUTHENTICATED", message: "Invalid or expired credentials" },
      { code: "UNAUTHENTICATED", message: "Invalid or expired credentials" },
    ])
  })

  it("rotates refresh tokens and rejects the previous token", async () => {
    if (app === undefined) {
      throw new Error("Auth test application was not initialized")
    }
    const tokens = await login()
    const rotated = await request(httpServer)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: tokens.refreshToken })
      .expect(200)
    const rotatedBody = envelope<AuthTokensResponse>(rotated.body)
    expect(rotatedBody.data?.refreshToken).not.toBe(tokens.refreshToken)

    await request(httpServer)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: tokens.refreshToken })
      .expect(401)
  })

  it("rejects an expired refresh token", async () => {
    if (app === undefined || testDataSource === undefined) {
      throw new Error("Auth integration fixture was not initialized")
    }
    const tokens = await login()
    const tokenHash = createHash("sha256").update(tokens.refreshToken, "utf8").digest("hex")
    await testDataSource
      .getRepository(RefreshTokenEntity)
      .update({ tokenHash }, { expiresAt: new Date("2026-08-04T00:00:00.000Z") })

    await request(httpServer)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: tokens.refreshToken })
      .expect(401)
  })

  it("allows exactly one concurrent rotation of the same token", async () => {
    if (app === undefined) {
      throw new Error("Auth test application was not initialized")
    }
    const tokens = await login()
    const responses = await Promise.all([
      request(httpServer).post("/api/v1/auth/refresh").send({ refreshToken: tokens.refreshToken }),
      request(httpServer).post("/api/v1/auth/refresh").send({ refreshToken: tokens.refreshToken }),
    ])
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 401])
  })

  it("logs out one session idempotently without revoking another device", async () => {
    if (app === undefined) {
      throw new Error("Auth test application was not initialized")
    }
    const first = await login()
    const second = await login()
    const logout = () => {
      return request(httpServer)
        .post("/api/v1/auth/logout")
        .set("authorization", `Bearer ${first.accessToken}`)
        .send({ refreshToken: first.refreshToken })
        .expect(200)
    }
    expect(envelope<{ revoked: true }>((await logout()).body).data).toEqual({ revoked: true })
    await logout()
    await request(httpServer)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: first.refreshToken })
      .expect(401)
    await request(httpServer)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: second.refreshToken })
      .expect(200)
  })

  it("does not let one user revoke another user's refresh token", async () => {
    if (testDataSource === undefined) {
      throw new Error("Auth test data source was not initialized")
    }
    const repository = testDataSource.getRepository(UserEntity)
    const adminUser = await repository.findOneByOrFail({ email: ADMIN_EMAIL })
    const operatorEmail = "auth.operator@example.test"
    await repository.insert({
      email: operatorEmail,
      passwordHash: adminUser.passwordHash,
      fullName: "Auth Integration Operator",
      role: UserRole.Operator,
      isActive: true,
      lastLoginAt: null,
    })
    const adminTokens = await login()
    const operatorTokens = await login(operatorEmail, ADMIN_PASSWORD)

    await request(httpServer)
      .post("/api/v1/auth/logout")
      .set("authorization", `Bearer ${adminTokens.accessToken}`)
      .send({ refreshToken: operatorTokens.refreshToken })
      .expect(200)
    await request(httpServer)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: operatorTokens.refreshToken })
      .expect(200)
  })

  it("loads the current role and active state from the database for me", async () => {
    if (app === undefined || testDataSource === undefined) {
      throw new Error("Auth integration fixture was not initialized")
    }
    const tokens = await login()
    await testDataSource
      .getRepository(UserEntity)
      .update({ email: ADMIN_EMAIL }, { role: UserRole.Operator })
    const current = await request(httpServer)
      .get("/api/v1/auth/me")
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .expect(200)
    expect(envelope<{ role: UserRole }>(current.body).data?.role).toBe(UserRole.Operator)

    await testDataSource
      .getRepository(UserEntity)
      .update({ email: ADMIN_EMAIL }, { isActive: false })
    await request(httpServer)
      .get("/api/v1/auth/me")
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .expect(401)
    await testDataSource
      .getRepository(UserEntity)
      .update({ email: ADMIN_EMAIL }, { isActive: true, role: UserRole.Admin })
  })

  it("rejects malformed DTOs at the HTTP boundary", async () => {
    if (app === undefined) {
      throw new Error("Auth test application was not initialized")
    }
    await request(httpServer)
      .post("/api/v1/auth/login")
      .send({ email: "not-an-email", password: "" })
      .expect(400)
    await request(httpServer)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: "not-base64url" })
      .expect(400)
  })

  it("audits auth actions without storing plaintext credentials", async () => {
    if (testDataSource === undefined) {
      throw new Error("Auth test data source was not initialized")
    }
    const tokens = await login()
    const countResult: unknown = await testDataSource.query(`
      SELECT count(*)::int AS count
      FROM audit_events
      WHERE action IN ('auth.login', 'auth.login_failed', 'auth.refresh', 'auth.logout')
    `)
    expect(singleRow<CountRow>(countResult).count).toBeGreaterThan(0)

    const textResult: unknown = await testDataSource.query(`
      SELECT COALESCE(jsonb_agg(to_jsonb(event))::text, '[]') AS value
      FROM audit_events event
      WHERE action LIKE 'auth.%'
    `)
    const auditText = singleRow<TextRow>(textResult).value
    expect(auditText).not.toContain(ADMIN_PASSWORD)
    expect(auditText).not.toContain("auth-integration-access-secret")
    expect(auditText).not.toContain(tokens.accessToken)
    expect(auditText).not.toContain(tokens.refreshToken)
  })

  it("issues hash-only contractor tokens and restricts token administration to admins", async () => {
    if (app === undefined || testDataSource === undefined) {
      throw new Error("Auth integration fixture was not initialized")
    }
    const contractor = await testDataSource.getRepository(ContractorEntity).save({
      code: "KTR-A",
      isActive: true,
      name: "Contractor A",
    })
    const adminTokens = await login()
    const issued = await request(httpServer)
      .post("/api/v1/api-tokens")
      .set("authorization", `Bearer ${adminTokens.accessToken}`)
      .send({ contractorId: contractor.id, name: "FMS primary" })
      .expect(201)
    const issuedBody = envelope<{
      contractorId: string
      id: string
      name: string
      token: string
    }>(issued.body)
    expect(issuedBody.data).toMatchObject({
      contractorId: contractor.id,
      name: "FMS primary",
    })
    const secret = issuedBody.data?.token
    expect(secret).toMatch(/^[A-Za-z0-9_-]{43}$/)

    const fmsAccepted = await request(httpServer)
      .post("/api/v1/ingest/fms")
      .set("authorization", `Bearer ${secret}`)
      .send({ contractor_code: contractor.code, rows: [] })
      .expect(201)
    expect(envelope<{ contractorId: string }>(fmsAccepted.body).data).toEqual({
      contractorId: contractor.id,
    })
    await request(httpServer)
      .post("/api/v1/ingest/fms")
      .set("authorization", `Bearer ${adminTokens.accessToken}`)
      .send({ contractor_code: contractor.code, rows: [] })
      .expect(401)

    const stored: unknown = await testDataSource.query(
      `SELECT token_hash AS value FROM api_tokens WHERE id = $1`,
      [issuedBody.data?.id]
    )
    expect(singleRow<TextRow>(stored).value).toBe(
      createHash("sha256")
        .update(secret ?? "", "utf8")
        .digest("hex")
    )
    const listed = await request(httpServer)
      .get("/api/v1/api-tokens")
      .set("authorization", `Bearer ${adminTokens.accessToken}`)
      .expect(200)
    const listedText = JSON.stringify(listed.body)
    expect(listedText).not.toContain(secret ?? "")
    expect(envelope<{ totalItems: number }>(listed.body).data?.totalItems).toBeGreaterThanOrEqual(1)

    const operatorUser = await testDataSource
      .getRepository(UserEntity)
      .findOneByOrFail({ email: "auth.operator@example.test" })
    const operatorTokens = await login(operatorUser.email, ADMIN_PASSWORD)
    await testDataSource
      .getRepository(UserEntity)
      .update({ id: operatorUser.id }, { role: UserRole.Operator })
    await request(httpServer)
      .get("/api/v1/api-tokens")
      .set("authorization", `Bearer ${operatorTokens.accessToken}`)
      .expect(403)
    await testDataSource
      .getRepository(UserEntity)
      .update({ id: operatorUser.id }, { role: UserRole.Operator })

    await request(httpServer)
      .delete(`/api/v1/api-tokens/${issuedBody.data?.id}`)
      .set("authorization", `Bearer ${adminTokens.accessToken}`)
      .expect(204)
    const revoked = await testDataSource.getRepository(ApiTokenEntity).findOneByOrFail({
      id: issuedBody.data?.id,
    })
    expect(revoked.revokedAt).not.toBeNull()
    await request(httpServer)
      .get("/api/v1/api-tokens")
      .set("authorization", `Bearer ${secret}`)
      .expect(401)
  })

  it("returns a safe service-unavailable envelope when PostgreSQL cannot initialize", async () => {
    if (testDataSource === undefined) {
      throw new Error("Auth test data source was not initialized")
    }
    await testDataSource.destroy()
    jest.spyOn(testDataSource, "initialize").mockRejectedValueOnce(new Error("connection refused"))

    const response = await request(httpServer)
      .post("/api/v1/auth/login")
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD })
      .expect(503)
    expect(envelope(response.body).error).toEqual({
      code: "SERVICE_UNAVAILABLE",
      details: { check: "database" },
      message: "Service is not ready",
    })
  })
})
