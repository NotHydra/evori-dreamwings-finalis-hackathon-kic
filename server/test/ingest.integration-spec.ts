import type { Server } from "node:http"

import { ConfigModule } from "@nestjs/config"
import type { NestExpressApplication } from "@nestjs/platform-express"
import { Test } from "@nestjs/testing"
import request from "supertest"
import { DataSource } from "typeorm"

import { AuthModule } from "@/auth/auth.module"
import type { AuthTokensResponse } from "@/auth/auth.types"
import { configureApp } from "@/configure-app"
import { DATABASE_DATA_SOURCE } from "@/database/database.constants"
import { ApiTokenEntity } from "@/database/entities/api-token.entity"
import { AppSettingEntity } from "@/database/entities/app-setting.entity"
import { AuditEventEntity } from "@/database/entities/audit-event.entity"
import { ContractorEntity } from "@/database/entities/contractor.entity"
import { FuelReferenceEntryEntity } from "@/database/entities/fuel-reference-entry.entity"
import { HourlyFactEntity } from "@/database/entities/hourly-fact.entity"
import { IngestBatchEntity } from "@/database/entities/ingest-batch.entity"
import { IngestExceptionEntity } from "@/database/entities/ingest-exception.entity"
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
import { InitialSchema1785890400000 } from "@/database/migrations/1785890400000-initial-schema"
import { AddFuelReferenceEntries1785901200000 } from "@/database/migrations/1785901200000-add-fuel-reference-entries"
import { AllowInvalidFuelReferenceSourceRanges1785904800000 } from "@/database/migrations/1785904800000-allow-invalid-fuel-reference-source-ranges"
import { AddIngestIdempotencyAndReplacements1785912000000 } from "@/database/migrations/1785912000000-add-ingest-idempotency-and-replacements"
import { seedDatabase } from "@/database/seeds/seed-database"
import { IngestModule } from "@/ingest/ingest.module"

const TEST_DATABASE_NAME = "kideco_ingest_test"
const ADMIN_EMAIL = "ingest.admin@example.test"
const ADMIN_PASSWORD = "ingest-integration-password"

interface Envelope<T> {
  data: T | null
  error: { code: string; message: string } | null
}

function envelope<T>(body: unknown): Envelope<T> {
  return body as Envelope<T>
}

function databaseUrl(adminUrl: string): string {
  const parsed = new URL(adminUrl)
  parsed.pathname = `/${TEST_DATABASE_NAME}`
  return parsed.toString()
}

function adminUrl(): string {
  const value = process.env.TEST_DATABASE_ADMIN_URL
  if (value === undefined || value.trim() === "")
    throw new Error("TEST_DATABASE_ADMIN_URL is required")
  return value.trim()
}

describe("ingest pipeline", () => {
  let adminDataSource: DataSource
  let dataSource: DataSource
  let app: NestExpressApplication
  let httpServer: Server
  let contractor: ContractorEntity
  let otherContractor: ContractorEntity
  let unit: UnitTypeEntity

  beforeAll(async () => {
    const rootUrl = adminUrl()
    const url = databaseUrl(rootUrl)
    Object.assign(process.env, {
      CORS_ORIGINS: "http://localhost:5173",
      DATABASE_URL: url,
      JWT_ACCESS_SECRET: "ingest-access-secret",
      JWT_ACCESS_TTL: "15m",
      JWT_REFRESH_SECRET: "ingest-refresh-secret",
      JWT_REFRESH_TTL: "7d",
      SEED_ADMIN_EMAIL: ADMIN_EMAIL,
      SEED_ADMIN_PASSWORD: ADMIN_PASSWORD,
      SEED_ADMIN_FULL_NAME: "Ingest Admin",
    })
    adminDataSource = new DataSource({ type: "postgres", url: rootUrl })
    await adminDataSource.initialize()
    await adminDataSource.query(`DROP DATABASE IF EXISTS ${TEST_DATABASE_NAME} WITH (FORCE)`)
    await adminDataSource.query(`CREATE DATABASE ${TEST_DATABASE_NAME}`)
    dataSource = new DataSource({
      type: "postgres",
      url,
      entities: [
        ApiTokenEntity,
        AppSettingEntity,
        AuditEventEntity,
        ContractorEntity,
        FuelReferenceEntryEntity,
        HourlyFactEntity,
        IngestBatchEntity,
        IngestExceptionEntity,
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
      ],
      migrations: [
        InitialSchema1785890400000,
        AddFuelReferenceEntries1785901200000,
        AllowInvalidFuelReferenceSourceRanges1785904800000,
        AddIngestIdempotencyAndReplacements1785912000000,
      ],
      migrationsTableName: "migrations",
    })
    await dataSource.initialize()
    await dataSource.runMigrations()
    await seedDatabase(dataSource)
    contractor = await dataSource
      .getRepository(ContractorEntity)
      .save({ code: "KTR-A", name: "Contractor A", isActive: true })
    otherContractor = await dataSource
      .getRepository(ContractorEntity)
      .save({ code: "KTR-B", name: "Contractor B", isActive: true })
    unit = await dataSource.getRepository(UnitTypeEntity).findOneByOrFail({ code: "HD7857" })
    const moduleFixture = await Test.createTestingModule({
      imports: [AuthModule, ConfigModule.forRoot({ isGlobal: true }), IngestModule],
    })
      .overrideProvider(DATABASE_DATA_SOURCE)
      .useValue(dataSource)
      .compile()
    app = moduleFixture.createNestApplication<NestExpressApplication>()
    configureApp(app)
    await app.init()
    httpServer = app.getHttpServer()
  })

  afterAll(async () => {
    if (app !== undefined) await app.close()
    if (adminDataSource?.isInitialized === true) {
      await adminDataSource.query(`DROP DATABASE IF EXISTS ${TEST_DATABASE_NAME} WITH (FORCE)`)
      await adminDataSource.destroy()
    }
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

  function payload(unitType = unit.code) {
    return {
      businessDate: "2026-08-05",
      contractorCode: contractor.code,
      rows: [
        {
          fuelLiters: 900,
          hour: 7,
          operatingHours: 10,
          productionBcm: 500,
          qtyUnits: 10,
          ritCount: 30,
          shortfallReason: "maintenance",
          unitType,
        },
      ],
      shift: "1",
    }
  }

  it("accepts manual rows, persists facts, and records the actor", async () => {
    const tokens = await login()
    const response = await request(httpServer)
      .post("/api/v1/ingest/manual")
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .send(payload())
      .expect(202)
    const batch = envelope<{ id: string; status: string; source: string }>(response.body).data
    expect(batch).toMatchObject({ source: "manual", status: "accepted" })
    expect(await dataSource.getRepository(HourlyFactEntity).count()).toBe(1)
    const actorRows: unknown = await dataSource.query(
      "SELECT count(*)::int AS count FROM ingest_batches WHERE imported_by IS NOT NULL"
    )
    expect((actorRows as Array<{ count: number }>)[0]?.count).toBe(1)
  })

  it("quarantines unresolved rows and preserves their raw payload", async () => {
    const tokens = await login()
    const response = await request(httpServer)
      .post("/api/v1/ingest/manual")
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .send({ ...payload("UNKNOWN-UNIT"), businessDate: "2026-08-07" })
      .expect(202)
    expect(
      envelope<{ status: string; rowCountRejected: number }>(response.body).data
    ).toMatchObject({ rowCountRejected: 1, status: "needs_review" })
    expect(
      await dataSource.getRepository(IngestExceptionEntity).countBy({ code: "UNIT_UNKNOWN" })
    ).toBe(1)
    expect(await dataSource.getRepository(RawIngestRowEntity).count()).toBe(2)
  })

  it("replays an identical FMS request and enforces token contractor scope", async () => {
    const tokens = await login()
    const issued = await request(httpServer)
      .post("/api/v1/api-tokens")
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .send({ contractorId: contractor.id, name: "FMS" })
      .expect(201)
    const token = envelope<{ token: string }>(issued.body).data
    if (token === null) throw new Error("Expected issued token")
    const first = await request(httpServer)
      .post("/api/v1/ingest/fms")
      .set("authorization", `Bearer ${token.token}`)
      .set("Idempotency-Key", "fms-1")
      .send({ ...payload(), businessDate: "2026-08-06" })
      .expect(202)
    const replay = await request(httpServer)
      .post("/api/v1/ingest/fms")
      .set("authorization", `Bearer ${token.token}`)
      .set("Idempotency-Key", "fms-1")
      .send({ ...payload(), businessDate: "2026-08-06" })
      .expect(200)
    expect(envelope<{ id: string; replayed: boolean }>(replay.body).data).toMatchObject({
      id: envelope<{ id: string }>(first.body).data?.id,
      replayed: true,
    })
    await request(httpServer)
      .post("/api/v1/ingest/fms")
      .set("authorization", `Bearer ${token.token}`)
      .set("Idempotency-Key", "fms-2")
      .send({ ...payload(), contractorCode: otherContractor.code, businessDate: "2026-08-07" })
      .expect(403)
  })

  it("imports CSV through the Excel door and supersedes an explicit replacement", async () => {
    const tokens = await login()
    const csv = [
      "hour,unit_type,qty_units,operating_hours,fuel_liters,production_bcm,rit_count,shortfall_reason",
      "8,HD7857,10,10,900,1000,30,maintenance",
    ].join("\n")
    const upload = () =>
      request(httpServer)
        .post("/api/v1/ingest/excel")
        .set("authorization", `Bearer ${tokens.accessToken}`)
        .field("contractorId", contractor.id)
        .field("businessDate", "2026-08-08")
        .field("shift", "1")
        .attach("file", Buffer.from(csv), "shift.csv")
    const first = await upload().expect(202)
    await upload().expect(409)
    const replaced = await request(httpServer)
      .post("/api/v1/ingest/excel")
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .field("contractorId", contractor.id)
      .field("businessDate", "2026-08-08")
      .field("shift", "1")
      .field("replaceExisting", "true")
      .attach("file", Buffer.from(csv.replace("900", "901")), "shift-corrected.csv")
      .expect(202)
    expect(envelope<{ supersedesId: string }>(replaced.body).data?.supersedesId).toBe(
      envelope<{ id: string }>(first.body).data?.id
    )
  })
})
