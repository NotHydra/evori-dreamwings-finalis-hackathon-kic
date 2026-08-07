import type { Server } from "node:http"

import { ConfigModule } from "@nestjs/config"
import type { NestExpressApplication } from "@nestjs/platform-express"
import { Test } from "@nestjs/testing"
import request from "supertest"
import { DataSource } from "typeorm"

import type { AuthTokensResponse } from "@/auth/auth.types"
import { configureApp } from "@/configure-app"
import { DATABASE_DATA_SOURCE } from "@/database/database.constants"
import { ApiTokenEntity } from "@/database/entities/api-token.entity"
import { AppSettingEntity } from "@/database/entities/app-setting.entity"
import { AuditEventEntity } from "@/database/entities/audit-event.entity"
import { ContractorEntity } from "@/database/entities/contractor.entity"
import { UserRole } from "@/database/entities/database.enums"
import { FuelPriceEntity } from "@/database/entities/fuel-price.entity"
import { FuelReferenceEntryEntity } from "@/database/entities/fuel-reference-entry.entity"
import { HourlyFactEntity } from "@/database/entities/hourly-fact.entity"
import { IngestBatchEntity } from "@/database/entities/ingest-batch.entity"
import { IngestExceptionEntity } from "@/database/entities/ingest-exception.entity"
import { IngestFileEntity } from "@/database/entities/ingest-file.entity"
import { MonthlyPlanEntity } from "@/database/entities/monthly-plan.entity"
import { MonthlyPlanUnitEntity } from "@/database/entities/monthly-plan-unit.entity"
import { PostProcessJobEntity } from "@/database/entities/postprocess-job.entity"
import { ProductionTargetEntity } from "@/database/entities/production-target.entity"
import { RawIngestRowEntity } from "@/database/entities/raw-ingest-row.entity"
import { RefreshTokenEntity } from "@/database/entities/refresh-token.entity"
import { ReviewItemEntity } from "@/database/entities/review-item.entity"
import { SpoAvailabilityEntity } from "@/database/entities/spo-availability.entity"
import { SpoFuelRangeEntity } from "@/database/entities/spo-fuel-range.entity"
import { SpoProductivityEntity } from "@/database/entities/spo-productivity.entity"
import { UnitAliasEntity } from "@/database/entities/unit-alias.entity"
import { UnitProfileEntity } from "@/database/entities/unit-profile.entity"
import { UnitTypeEntity } from "@/database/entities/unit-type.entity"
import { UserEntity } from "@/database/entities/user.entity"
import { seedDatabase } from "@/database/seeds/seed-database"
import { AliasResolutionService } from "@/master-data/alias-resolution.service"
import { MasterDataModule } from "@/master-data/master-data.module"
import { MasterDataService } from "@/master-data/master-data.service"
import { ReadModelModule } from "@/read-model/read-model.module"

import { createTestDatabase, destroyTestDatabase, type TestDatabase } from "./database-test-helpers"

const TEST_DATABASE_NAME = "kideco_master_data_test"
const ADMIN_EMAIL = "master-data.admin@example.test"
const ADMIN_PASSWORD = "master-data-integration-password"

interface Envelope<T> {
  data: T | null
  error: { code: string; message: string } | null
  meta: {
    requestId: string
    page?: { number: number; size: number; totalItems: number; totalPages: number }
  }
}

function envelope<T>(body: unknown): Envelope<T> {
  return body as Envelope<T>
}

describe("master data and alias resolution", () => {
  let testDataSource: DataSource | undefined
  let testDatabase: TestDatabase | undefined
  let app: NestExpressApplication | undefined
  let httpServer: Server

  beforeAll(async () => {
    testDatabase = await createTestDatabase(TEST_DATABASE_NAME, [
      ApiTokenEntity,
      AppSettingEntity,
      AuditEventEntity,
      ContractorEntity,
      FuelReferenceEntryEntity,
      FuelPriceEntity,
      HourlyFactEntity,
      IngestBatchEntity,
      IngestExceptionEntity,
      IngestFileEntity,
      MonthlyPlanEntity,
      MonthlyPlanUnitEntity,
      PostProcessJobEntity,
      ProductionTargetEntity,
      RawIngestRowEntity,
      RefreshTokenEntity,
      ReviewItemEntity,
      SpoAvailabilityEntity,
      SpoFuelRangeEntity,
      SpoProductivityEntity,
      UnitAliasEntity,
      UnitProfileEntity,
      UnitTypeEntity,
      UserEntity,
    ])
    testDataSource = testDatabase.dataSource
    Object.assign(process.env, {
      CORS_ORIGINS: "http://localhost:5173",
      DATABASE_URL: testDatabase.databaseUrl,
      JWT_ACCESS_SECRET: "master-data-access-secret",
      JWT_ACCESS_TTL: "15m",
      JWT_REFRESH_SECRET: "master-data-refresh-secret",
      JWT_REFRESH_TTL: "7d",
      SEED_ADMIN_EMAIL: ADMIN_EMAIL,
      SEED_ADMIN_PASSWORD: ADMIN_PASSWORD,
      SEED_ADMIN_FULL_NAME: "Master Data Admin",
    })
    await testDataSource.runMigrations()
    await seedDatabase(testDataSource)
    const moduleFixture = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true }), MasterDataModule, ReadModelModule],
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
    if (app !== undefined) await app.close()
    await destroyTestDatabase(testDatabase, TEST_DATABASE_NAME)
  })

  async function login(
    email = ADMIN_EMAIL,
    password = ADMIN_PASSWORD
  ): Promise<AuthTokensResponse> {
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

  it("[A1-A4,A14,D2] lists the seeded canonical registry and persists aliases with normalized uniqueness", async () => {
    if (testDataSource === undefined) {
      throw new Error("Master data test database was not initialized")
    }
    const admin = await login()
    const list = await request(httpServer)
      .get("/api/v1/unit-types")
      .query({ page: 1, pageSize: 10, sort: "displayName:desc" })
      .set("authorization", `Bearer ${admin.accessToken}`)
      .expect(200)
    expect(envelope<UnitTypeEntity[]>(list.body).data).toHaveLength(10)
    expect(envelope<UnitTypeEntity[]>(list.body).meta.page?.totalItems).toBe(47)

    const created = await request(httpServer)
      .post("/api/v1/unit-types")
      .set("authorization", `Bearer ${admin.accessToken}`)
      .send({ activity: "supporting", code: "TEST420", displayName: "Test 420", itemClass: "Test" })
      .expect(201)
    const unit = envelope<UnitTypeEntity>(created.body).data
    if (unit === null) {
      throw new Error("Expected created unit type")
    }
    const alias = await request(httpServer)
      .post(`/api/v1/unit-types/${unit.id}/aliases`)
      .set("authorization", `Bearer ${admin.accessToken}`)
      .send({ rawName: "test-420" })
      .expect(201)
    expect(envelope<UnitAliasEntity>(alias.body).data?.normalizedName).toBe("TEST420")

    const other = await testDataSource
      .getRepository(UnitTypeEntity)
      .findOneByOrFail({ code: "FM9" })
    await request(httpServer)
      .post(`/api/v1/unit-types/${other.id}/aliases`)
      .set("authorization", `Bearer ${admin.accessToken}`)
      .send({ rawName: "test 420" })
      .expect(409)
  })

  it("[A5,A8,A10-A11] routes truncations to review, resolves them once, and reuses the persisted alias", async () => {
    if (app === undefined || testDataSource === undefined) {
      throw new Error("Master data test fixture was not initialized")
    }
    const admin = await login()
    const resolver = app.get(AliasResolutionService)
    const context = {
      actorUserId: (
        await testDataSource.getRepository(UserEntity).findOneByOrFail({ email: ADMIN_EMAIL })
      ).id,
      audit: { ip: null, requestId: "alias-request", userAgent: "test" },
    }
    const unresolved = await resolver.resolve("DREDGER 12/10", context)
    expect(unresolved.status).toBe("needs_review")
    if (unresolved.status !== "needs_review") {
      throw new Error("Expected a review result")
    }
    const canonical = await testDataSource
      .getRepository(UnitTypeEntity)
      .findOneByOrFail({ code: "DREDGER 12/1" })
    const resolved = await request(httpServer)
      .post(`/api/v1/review-items/${unresolved.reviewItemId}/resolve`)
      .set("authorization", `Bearer ${admin.accessToken}`)
      .send({ decision: "merge", unitTypeId: canonical.id })
      .expect(200)
    expect(envelope<{ rowsReplayed: number }>(resolved.body).data?.rowsReplayed).toBe(0)
    const reused = await resolver.resolve("DREDGER 12/10")
    expect(reused).toMatchObject({ code: "DREDGER 12/1", status: "resolved" })
  })

  it("[F3] returns canonical paginated read models without per-row batch lookups", async () => {
    const admin = await login()
    const paths = [
      "/contractors?sort=name:desc",
      "/batches?sort=businessDate:desc",
      "/exceptions?sort=severity:asc",
      "/review-items?status=resolved&sort=rawName:asc",
      "/aliases?sort=normalizedName:desc",
      "/unit-profiles?sort=createdAt:desc",
      "/spo/fuel-ranges?sort=effectiveFrom:desc",
      "/spo/availability?sort=effectiveFrom:desc",
      "/spo/productivity?sort=unitTypeId:asc",
      "/plans/monthly?sort=month:desc",
      "/production-targets?sort=year:asc",
      "/fuel-prices?sort=price:asc",
      "/settings?sort=effectiveFrom:desc",
      "/users?sort=email:desc",
      "/audit-events?sort=action:asc",
    ]
    for (const path of paths) {
      const response = await request(httpServer)
        .get(`/api/v1${path}`)
        .query({ page: 1, pageSize: 1 })
        .set("authorization", `Bearer ${admin.accessToken}`)
        .expect(200)
      const body = envelope<unknown[]>(response.body)
      expect(Array.isArray(body.data)).toBe(true)
      expect(body.data?.length).toBeLessThanOrEqual(1)
      expect(body.meta.page).toMatchObject({ number: 1, size: 1 })
    }
  })

  it("[A9,A15,D2-D3] creates profiles without duplicating a canonical unit and audits automatic aliases", async () => {
    if (app === undefined || testDataSource === undefined) {
      throw new Error("Master data test fixture was not initialized")
    }
    const adminUser = await testDataSource
      .getRepository(UserEntity)
      .findOneByOrFail({ email: ADMIN_EMAIL })
    const masterData = app.get(MasterDataService)
    const unit = await testDataSource
      .getRepository(UnitTypeEntity)
      .findOneByOrFail({ code: "DREDGER 12/1" })
    const profile = await masterData.createProfile(
      unit.id,
      { code: "DREDGER-12-1-FLOW", flowM3PerHr: 200, pa: 0.9, ua: 0.63 },
      adminUser.id,
      { ip: null, requestId: "profile-request", userAgent: "test" }
    )
    expect(profile.unitTypeId).toBe(unit.id)
    expect(
      await testDataSource.getRepository(UnitTypeEntity).countBy({ code: "DREDGER 12/1" })
    ).toBe(1)

    await masterData.createUnitType(
      {
        activity: "supporting" as UnitTypeEntity["activity"],
        code: "AUTO420",
        displayName: "Auto 420",
        itemClass: "Test",
      },
      adminUser.id,
      { ip: null, requestId: "auto-request", userAgent: "test" }
    )
    const resolver = app.get(AliasResolutionService)
    const auto = await resolver.resolve("AUTO-420", {
      actorUserId: adminUser.id,
      audit: { ip: null, requestId: "auto-request", userAgent: "test" },
    })
    expect(auto).toMatchObject({ code: "AUTO420", status: "resolved" })
    const audit: unknown = await testDataSource.query(
      `SELECT action FROM audit_events WHERE action = 'alias.auto_map' AND context->>'requestId' = $1`,
      ["auto-request"]
    )
    expect(audit).toHaveLength(1)
  })

  it("[D6-D8] rejects an operator from mutating the registry", async () => {
    if (testDataSource === undefined) {
      throw new Error("Master data test database was not initialized")
    }
    const adminUser = await testDataSource
      .getRepository(UserEntity)
      .findOneByOrFail({ email: ADMIN_EMAIL })
    const operatorEmail = "master-data.operator@example.test"
    await testDataSource.getRepository(UserEntity).insert({
      email: operatorEmail,
      fullName: "Master Data Operator",
      isActive: true,
      lastLoginAt: null,
      passwordHash: adminUser.passwordHash,
      role: UserRole.Operator,
    })
    const operator = await login(operatorEmail)
    const unit = await testDataSource.getRepository(UnitTypeEntity).findOneByOrFail({ code: "FM9" })
    await request(httpServer)
      .patch(`/api/v1/unit-types/${unit.id}`)
      .set("authorization", `Bearer ${operator.accessToken}`)
      .send({ displayName: "Should be forbidden" })
      .expect(403)
    await request(httpServer)
      .post("/api/v1/review-items/bulk-resolve")
      .set("authorization", `Bearer ${operator.accessToken}`)
      .send({ itemIds: [], decision: { decision: "merge", unitTypeId: unit.id } })
      .expect(403)
    await request(httpServer)
      .put("/api/v1/spo/fuel-ranges")
      .set("authorization", `Bearer ${operator.accessToken}`)
      .send({})
      .expect(403)
    const forbiddenMutations = [
      ["post", "/api/v1/contractors"],
      ["post", "/api/v1/unit-types"],
      ["post", `/api/v1/unit-types/${unit.id}/aliases`],
      ["post", `/api/v1/unit-types/${unit.id}/profiles`],
      ["put", "/api/v1/spo/availability"],
      ["put", "/api/v1/spo/productivity"],
      ["post", "/api/v1/plans/monthly"],
      ["put", `/api/v1/plans/monthly/${unit.id}`],
      ["put", `/api/v1/plans/monthly/${unit.id}/units`],
      ["put", "/api/v1/production-targets"],
      ["post", "/api/v1/fuel-prices"],
      ["put", "/api/v1/settings"],
      ["post", "/api/v1/users"],
      ["patch", `/api/v1/users/${unit.id}`],
      ["post", `/api/v1/review-items/${unit.id}/resolve`],
    ] as const
    for (const [method, path] of forbiddenMutations) {
      const mutation = request(httpServer)[method](path)
      await mutation.set("authorization", `Bearer ${operator.accessToken}`).send({}).expect(403)
    }
  })

  it("[D3] stores primitive settings as effect-dated values and audits the mutation", async () => {
    if (testDataSource === undefined) {
      throw new Error("Master data test database was not initialized")
    }
    const admin = await login()
    const response = await request(httpServer)
      .put("/api/v1/settings")
      .set("authorization", `Bearer ${admin.accessToken}`)
      .send({
        effectiveFrom: "2026-08-08",
        key: "coverage_floor",
        sourceNote: "integration test",
        value: 0.75,
      })
      .expect(200)
    expect(envelope<{ key: string; value: unknown }>(response.body).data).toMatchObject({
      key: "coverage_floor",
      value: 0.75,
    })
    const audit: unknown = await testDataSource.query(
      `SELECT action FROM audit_events WHERE action = 'settings.update'`
    )
    expect(Array.isArray(audit)).toBe(true)
    if (Array.isArray(audit)) expect(audit.length).toBeGreaterThan(0)
  })
})
