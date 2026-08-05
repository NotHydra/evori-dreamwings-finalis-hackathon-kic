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
import { FuelReferenceEntryEntity } from "@/database/entities/fuel-reference-entry.entity"
import { ProductionTargetEntity } from "@/database/entities/production-target.entity"
import { RefreshTokenEntity } from "@/database/entities/refresh-token.entity"
import { ReviewItemEntity } from "@/database/entities/review-item.entity"
import { SpoAvailabilityEntity } from "@/database/entities/spo-availability.entity"
import { SpoFuelRangeEntity } from "@/database/entities/spo-fuel-range.entity"
import { SpoProductivityEntity } from "@/database/entities/spo-productivity.entity"
import { UnitAliasEntity } from "@/database/entities/unit-alias.entity"
import { UnitProfileEntity } from "@/database/entities/unit-profile.entity"
import { UnitTypeEntity } from "@/database/entities/unit-type.entity"
import { UserEntity } from "@/database/entities/user.entity"
import { InitialSchema1785890400000 } from "@/database/migrations/1785890400000-initial-schema"
import { AddFuelReferenceEntries1785901200000 } from "@/database/migrations/1785901200000-add-fuel-reference-entries"
import { AllowInvalidFuelReferenceSourceRanges1785904800000 } from "@/database/migrations/1785904800000-allow-invalid-fuel-reference-source-ranges"
import { seedDatabase } from "@/database/seeds/seed-database"
import { AliasResolutionService } from "@/master-data/alias-resolution.service"
import { MasterDataModule } from "@/master-data/master-data.module"
import { MasterDataService } from "@/master-data/master-data.service"

const TEST_DATABASE_NAME = "kideco_master_data_test"
const ADMIN_EMAIL = "master-data.admin@example.test"
const ADMIN_PASSWORD = "master-data-integration-password"

interface Envelope<T> {
  data: T | null
  error: { code: string; message: string } | null
  meta: { requestId: string }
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

function envelope<T>(body: unknown): Envelope<T> {
  return body as Envelope<T>
}

describe("master data and alias resolution", () => {
  let adminDataSource: DataSource | undefined
  let testDataSource: DataSource | undefined
  let app: NestExpressApplication | undefined
  let httpServer: Server

  beforeAll(async () => {
    const adminUrl = requiredAdminUrl()
    const masterDataDatabaseUrl = databaseUrl(adminUrl)
    Object.assign(process.env, {
      CORS_ORIGINS: "http://localhost:5173",
      DATABASE_URL: masterDataDatabaseUrl,
      JWT_ACCESS_SECRET: "master-data-access-secret",
      JWT_ACCESS_TTL: "15m",
      JWT_REFRESH_SECRET: "master-data-refresh-secret",
      JWT_REFRESH_TTL: "7d",
      SEED_ADMIN_EMAIL: ADMIN_EMAIL,
      SEED_ADMIN_PASSWORD: ADMIN_PASSWORD,
      SEED_ADMIN_FULL_NAME: "Master Data Admin",
    })
    adminDataSource = new DataSource({ type: "postgres", url: adminUrl })
    await adminDataSource.initialize()
    await adminDataSource.query(`DROP DATABASE IF EXISTS ${TEST_DATABASE_NAME} WITH (FORCE)`)
    await adminDataSource.query(`CREATE DATABASE ${TEST_DATABASE_NAME}`)
    testDataSource = new DataSource({
      type: "postgres",
      url: masterDataDatabaseUrl,
      entities: [
        ApiTokenEntity,
        AppSettingEntity,
        AuditEventEntity,
        ContractorEntity,
        FuelReferenceEntryEntity,
        ProductionTargetEntity,
        RefreshTokenEntity,
        ReviewItemEntity,
        SpoAvailabilityEntity,
        SpoFuelRangeEntity,
        SpoProductivityEntity,
        UnitAliasEntity,
        UnitProfileEntity,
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
      imports: [ConfigModule.forRoot({ isGlobal: true }), MasterDataModule],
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

  it("lists the seeded canonical registry and persists aliases with normalized uniqueness", async () => {
    if (testDataSource === undefined) {
      throw new Error("Master data test database was not initialized")
    }
    const admin = await login()
    const list = await request(httpServer)
      .get("/api/v1/unit-types")
      .query({ page: 1, pageSize: 10 })
      .set("authorization", `Bearer ${admin.accessToken}`)
      .expect(200)
    expect(
      envelope<{ items: UnitTypeEntity[]; totalItems: number }>(list.body).data?.totalItems
    ).toBe(47)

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

  it("routes truncations to review, resolves them once, and reuses the persisted alias", async () => {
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

  it("creates profiles without duplicating a canonical unit and audits automatic aliases", async () => {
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

  it("rejects an operator from mutating the registry", async () => {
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
  })
})
