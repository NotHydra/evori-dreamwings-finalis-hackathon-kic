import type { Server } from "node:http"

import { ConfigModule } from "@nestjs/config"
import type { NestExpressApplication } from "@nestjs/platform-express"
import { Test } from "@nestjs/testing"
import request from "supertest"
import { DataSource } from "typeorm"

import { AnalyticsModule } from "@/analytics/analytics.module"
import { AuthModule } from "@/auth/auth.module"
import type { AuthTokensResponse } from "@/auth/auth.types"
import { CalculationModule } from "@/calculation/calculation.module"
import { ENGINE_VERSION } from "@/calculation/calculation-engine"
import { configureApp } from "@/configure-app"
import { DATABASE_DATA_SOURCE } from "@/database/database.constants"
import { ApiTokenEntity } from "@/database/entities/api-token.entity"
import { AppSettingEntity } from "@/database/entities/app-setting.entity"
import { AuditEventEntity } from "@/database/entities/audit-event.entity"
import { ContractorEntity } from "@/database/entities/contractor.entity"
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
import { AddIngestIdempotencyAndReplacements1785912000000 } from "@/database/migrations/1785912000000-add-ingest-idempotency-and-replacements"
import { AddCalculationResultMetadata1785926400000 } from "@/database/migrations/1785926400000-add-calculation-result-metadata"
import { AddAnalyticsCacheMetadata1785930000000 } from "@/database/migrations/1785930000000-add-analytics-cache-metadata"
import { seedDatabase } from "@/database/seeds/seed-database"

const TEST_DATABASE_NAME = "kideco_calculation_test"
const ADMIN_EMAIL = "calculation.admin@example.test"
const ADMIN_PASSWORD = "calculation-integration-password"

interface Envelope<T> {
  data: T | null
  error: { code: string; message: string } | null
  meta: { requestId: string; provenance?: Record<string, unknown> }
}

function adminUrl(): string {
  const value = process.env.TEST_DATABASE_ADMIN_URL
  if (value === undefined || value.trim() === "") {
    throw new Error("TEST_DATABASE_ADMIN_URL is required")
  }
  return value.trim()
}

function databaseUrl(rootUrl: string): string {
  const parsed = new URL(rootUrl)
  parsed.pathname = `/${TEST_DATABASE_NAME}`
  return parsed.toString()
}

function envelope<T>(body: unknown): Envelope<T> {
  return body as Envelope<T>
}

describe("calculation and Fuel Ratio API", () => {
  let adminDataSource: DataSource | undefined
  let dataSource: DataSource | undefined
  let app: NestExpressApplication | undefined
  let httpServer: Server
  let contractor: ContractorEntity

  beforeAll(async () => {
    const rootUrl = adminUrl()
    const url = databaseUrl(rootUrl)
    Object.assign(process.env, {
      CORS_ORIGINS: "http://localhost:5173",
      DATABASE_URL: url,
      JWT_ACCESS_SECRET: "calculation-access-secret",
      JWT_ACCESS_TTL: "15m",
      JWT_REFRESH_SECRET: "calculation-refresh-secret",
      JWT_REFRESH_TTL: "7d",
      SEED_ADMIN_EMAIL: ADMIN_EMAIL,
      SEED_ADMIN_PASSWORD: ADMIN_PASSWORD,
      SEED_ADMIN_FULL_NAME: "Calculation Admin",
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
        AddIngestIdempotencyAndReplacements1785912000000,
        AddCalculationResultMetadata1785926400000,
        AddAnalyticsCacheMetadata1785930000000,
      ],
      migrationsRun: false,
      migrationsTableName: "migrations",
      synchronize: false,
    })
    await dataSource.initialize()
    await dataSource.runMigrations()
    await seedDatabase(dataSource)
    contractor = await dataSource
      .getRepository(ContractorEntity)
      .save({ code: "CALC-A", name: "Calculation Contractor", isActive: true })

    const loading = await dataSource
      .getRepository(UnitTypeEntity)
      .findOneByOrFail({ code: "EX26007" })
    const hauling = await dataSource
      .getRepository(UnitTypeEntity)
      .findOneByOrFail({ code: "HD7857" })
    const batch = await dataSource.query<{ id: string }[]>(
      `INSERT INTO ingest_batches
        (contractor_id, business_date, shift, source, status, row_count_total, row_count_accepted)
       VALUES ($1, '2026-08-05', '1', 'manual', 'accepted', 2, 2)
       RETURNING id::text`,
      [contractor.id]
    )
    const batchId = batch[0]?.id
    if (batchId === undefined) throw new Error("Calculation batch was not created")
    await dataSource.query(
      `INSERT INTO hourly_facts
        (batch_id, contractor_id, unit_type_id, activity, ts_hour, business_date, shift,
         qty_units, operating_hours, fuel_liters, production_bcm, source)
       VALUES
        ($1, $2, $3, 'loading', '2026-08-05T07:00:00Z', '2026-08-05', '1', 3, 1, 187, 100, 'manual'),
        ($1, $2, $4, 'hauling', '2026-08-05T07:00:00Z', '2026-08-05', '1', 400, 1, 77, 100, 'manual')`,
      [batchId, contractor.id, loading.id, hauling.id]
    )
    const plan = await dataSource.query<{ id: string }[]>(
      `INSERT INTO monthly_plans
        (contractor_id, year, month, ob_target_bcm, haul_distance_km)
       VALUES ($1, 2026, 8, 86930000, 3.9)
       RETURNING id::text`,
      [contractor.id]
    )
    const planId = plan[0]?.id
    if (planId === undefined) throw new Error("Calculation plan was not created")
    await dataSource.query(
      `INSERT INTO monthly_plan_units (monthly_plan_id, unit_type_id, planned_qty)
       VALUES ($1, $2, 3), ($1, $3, 415)`,
      [planId, loading.id, hauling.id]
    )

    const moduleFixture = await Test.createTestingModule({
      imports: [
        AuthModule,
        AnalyticsModule,
        CalculationModule,
        ConfigModule.forRoot({ isGlobal: true }),
      ],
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
    if (dataSource?.isInitialized === true) await dataSource.destroy()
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

  it("returns provenance on the core analytical endpoints", async () => {
    const tokens = await login()
    const authorization = `Bearer ${tokens.accessToken}`
    const query = {
      contractorId: contractor.id,
      from: "2026-08-01",
      periodType: "month",
      to: "2026-08-05",
    }
    const ratio = await request(httpServer)
      .get("/api/v1/fuel-ratio")
      .query(query)
      .set("authorization", authorization)
      .expect(200)
    const ratioEnvelope = envelope<{ frActual: number }>(ratio.body)
    expect(ratioEnvelope.error).toBeNull()
    expect(ratioEnvelope.meta.provenance).toMatchObject({
      denominator: 86930000,
      engineVersion: ENGINE_VERSION,
      provisional: false,
    })
    expect(ratioEnvelope.data?.frActual).toBeGreaterThan(0)

    const breakdown = await request(httpServer)
      .get("/api/v1/fuel-ratio/breakdown")
      .query(query)
      .set("authorization", authorization)
      .expect(200)
    expect(envelope<{ items: unknown[] }>(breakdown.body).data?.items).toHaveLength(4)

    const deviation = await request(httpServer)
      .get("/api/v1/fuel-ratio/deviation")
      .query({ ...query, activity: "hauling" })
      .set("authorization", authorization)
      .expect(200)
    expect(envelope<{ attribution: unknown }>(deviation.body).meta.provenance).toBeDefined()
  })

  it("exposes derived analytics with honest missing-data states", async () => {
    const tokens = await login()
    const authorization = `Bearer ${tokens.accessToken}`
    const query = {
      contractorId: contractor.id,
      from: "2026-08-05",
      to: "2026-08-05",
    }
    const emission = await request(httpServer)
      .get("/api/v1/emission")
      .query(query)
      .set("authorization", authorization)
      .expect(200)
    expect(
      envelope<{ total: { emissionKgCo2e: number } }>(emission.body).data?.total.emissionKgCo2e
    ).toBe(707.52)

    const cost = await request(httpServer)
      .get("/api/v1/cost")
      .query(query)
      .set("authorization", authorization)
      .expect(200)
    const costEnvelope = envelope<{ total: { costIdr: number | null }; findings: string[] }>(
      cost.body
    )
    expect(costEnvelope.data?.total.costIdr).toBeNull()
    expect(costEnvelope.data?.findings).toContain("PRICE_MISSING")

    await request(httpServer)
      .get("/api/v1/forecast")
      .query({ ...query, metric: "fuel_liters", horizonDays: 7 })
      .set("authorization", authorization)
      .expect(422)
  })

  it("requires human authentication and keeps recomputation idempotent", async () => {
    await request(httpServer).get("/api/v1/fuel-ratio").expect(401)
    const tokens = await login()
    const query = {
      contractorId: contractor.id,
      from: "2026-08-01",
      periodType: "month",
      to: "2026-08-05",
    }
    await request(httpServer)
      .get("/api/v1/fuel-ratio")
      .query(query)
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .expect(200)
    const before = await dataSource?.query<{ count: string; max_version: number }[]>(
      `SELECT COUNT(*)::text AS count, MAX(version)::integer AS max_version
         FROM fr_results
        WHERE contractor_id = $1`,
      [contractor.id]
    )
    await request(httpServer)
      .get("/api/v1/fuel-ratio")
      .query(query)
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .expect(200)
    const after = await dataSource?.query<{ count: string; max_version: number }[]>(
      `SELECT COUNT(*)::text AS count, MAX(version)::integer AS max_version
         FROM fr_results
        WHERE contractor_id = $1`,
      [contractor.id]
    )
    expect(after?.[0]).toEqual(before?.[0])

    if (dataSource === undefined) throw new Error("Calculation data source was not initialized")
    const loading = await dataSource.query<{ id: string }[]>(
      `SELECT id::text FROM unit_types WHERE code = 'EX26007'`
    )
    const loadingId = loading[0]?.id
    if (loadingId === undefined) throw new Error("Loading unit was not seeded")
    await dataSource.query(
      `INSERT INTO spo_fuel_ranges
        (unit_type_id, low_l_per_hr, mid_l_per_hr, high_l_per_hr, source_note, effective_from)
       VALUES ($1, 100, 200, 300, 'Versioning integration test', '2026-08-01')`,
      [loadingId]
    )
    await request(httpServer)
      .get("/api/v1/fuel-ratio")
      .query(query)
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .expect(200)
    const versions = await dataSource.query<{ count: string; max_version: number }[]>(
      `SELECT COUNT(*)::text AS count, MAX(version)::integer AS max_version
         FROM fr_results
        WHERE contractor_id = $1`,
      [contractor.id]
    )
    expect(versions[0]).toEqual({
      count: String(Number(before?.[0]?.count ?? 0) + 5),
      max_version: 2,
    })
  })
})
