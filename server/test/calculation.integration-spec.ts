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
import { seedDatabase } from "@/database/seeds/seed-database"
import { ReadModelModule } from "@/read-model/read-model.module"

import { createTestDatabase, destroyTestDatabase, type TestDatabase } from "./database-test-helpers"

const TEST_DATABASE_NAME = "kideco_calculation_test"
const ADMIN_EMAIL = "calculation.admin@example.test"
const ADMIN_PASSWORD = "calculation-integration-password"

interface Envelope<T> {
  data: T | null
  error: { code: string; message: string } | null
  meta: { requestId: string; provenance?: Record<string, unknown> }
}

function envelope<T>(body: unknown): Envelope<T> {
  return body as Envelope<T>
}

describe("calculation and Fuel Ratio API", () => {
  let dataSource: DataSource | undefined
  let testDatabase: TestDatabase | undefined
  let app: NestExpressApplication | undefined
  let httpServer: Server
  let contractor: ContractorEntity

  beforeAll(async () => {
    testDatabase = await createTestDatabase(TEST_DATABASE_NAME, [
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
    ])
    dataSource = testDatabase.dataSource
    Object.assign(process.env, {
      CORS_ORIGINS: "http://localhost:5173",
      DATABASE_URL: testDatabase.databaseUrl,
      JWT_ACCESS_SECRET: "calculation-access-secret",
      JWT_ACCESS_TTL: "15m",
      JWT_REFRESH_SECRET: "calculation-refresh-secret",
      JWT_REFRESH_TTL: "7d",
      SEED_ADMIN_EMAIL: ADMIN_EMAIL,
      SEED_ADMIN_PASSWORD: ADMIN_PASSWORD,
      SEED_ADMIN_FULL_NAME: "Calculation Admin",
    })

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
       VALUES ($1, 2026, 8, 1000, 3.9)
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
    await dataSource.query(
      `INSERT INTO monthly_plan_units (monthly_plan_id, unit_type_id, planned_qty)
       SELECT $1, unit_id, 1
         FROM (
           SELECT DISTINCT ON (u.activity) u.id AS unit_id
             FROM unit_types u
             JOIN spo_fuel_ranges f ON f.unit_type_id = u.id
            WHERE u.activity IN ('supporting', 'dewatering')
              AND u.code <> 'D85ESS2'
            ORDER BY u.activity, u.id
         ) selected_units`,
      [planId]
    )
    await dataSource.query(
      `INSERT INTO spo_productivity (unit_type_id, bcm_per_hr, effective_from)
       VALUES ($1, 920, '2026-08-01')`,
      [loading.id]
    )
    await dataSource.query(
      `INSERT INTO spo_fuel_ranges
        (unit_type_id, low_l_per_hr, mid_l_per_hr, high_l_per_hr, source_note, effective_from)
       VALUES ($1, 100, 200, 300, 'Calculation integration baseline', '2026-07-01')`,
      [loading.id]
    )

    const moduleFixture = await Test.createTestingModule({
      imports: [
        AuthModule,
        AnalyticsModule,
        CalculationModule,
        ConfigModule.forRoot({ isGlobal: true }),
        ReadModelModule,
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

  it("[C29-C31,D5] returns provenance on the core analytical endpoints", async () => {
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
      provisional: true,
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

  it("[D5] audits an export with its format and provenance inputs", async () => {
    if (dataSource === undefined) throw new Error("Calculation database was not initialized")
    const tokens = await login()
    const authorization = `Bearer ${tokens.accessToken}`
    const response = await request(httpServer)
      .post("/api/v1/audit-events/export")
      .set("authorization", authorization)
      .send({
        coverage: 60,
        denominator: 86930000,
        format: "xlsx",
        period: "month",
        provisional: true,
        scope: "global",
        versions: [ENGINE_VERSION, "plan-1"],
      })
      .expect(201)
    expect(envelope<{ recorded: boolean }>(response.body).data).toEqual({ recorded: true })
    const event = await dataSource.getRepository(AuditEventEntity).findOneByOrFail({
      action: "export.generate",
    })
    expect(event.entityType).toBe("export")
    expect(event.afterState).toMatchObject({ format: "xlsx", denominator: 86930000 })
  })

  it("[C32-C39] exposes derived analytics with honest missing-data states", async () => {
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

  it("[C37-C39] reruns gap options through the calculation engine with effect-dated impacts", async () => {
    if (dataSource === undefined) throw new Error("Calculation data source was not initialized")
    await dataSource.query(
      `INSERT INTO spo_availability (activity, pa, ua, effective_from)
       VALUES
         ('loading', 0.8, 0.6, '2026-08-01'),
         ('hauling', 0.8, 0.6, '2026-08-01'),
         ('supporting', 0.8, 0.6, '2026-08-01'),
         ('dewatering', 0.8, 0.6, '2026-08-01')`
    )
    await dataSource.query(
      `INSERT INTO fuel_prices
        (contractor_id, price_idr_per_liter, effective_from, source_note)
       VALUES ($1, 5000, '2026-08-01', 'Gap solver integration test')`,
      [contractor.id]
    )
    const tokens = await login()
    const response = await request(httpServer)
      .get("/api/v1/gap-solver")
      .query({ contractorId: contractor.id, targetPeriod: "2026-08" })
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .expect(200)
    const data = envelope<{
      gap: { onTrack: boolean | null }
      options: Array<{
        formula: string
        inputs: Record<string, unknown>
        assumptions: string[]
        impact: {
          productionBcm: number
          frLPerBcm: number
          costIdr: number
          emissionKgCo2e: number
        }
        sideEffects: string[]
        confidence: string
      }>
    }>(response.body).data
    expect(data?.gap.onTrack).toBe(false)
    expect(data?.options.length).toBeGreaterThan(0)
    for (const option of data?.options ?? []) {
      expect(option.formula).not.toBe("")
      expect(Object.keys(option.inputs).length).toBeGreaterThan(0)
      expect(option.assumptions.length).toBeGreaterThan(0)
      expect(option.sideEffects).toBeInstanceOf(Array)
      expect(option.confidence).toMatch(/^(high|medium|low)$/)
      expect(Number.isFinite(option.impact.frLPerBcm)).toBe(true)
      expect(Number.isFinite(option.impact.costIdr)).toBe(true)
      expect(Number.isFinite(option.impact.emissionKgCo2e)).toBe(true)
    }
  })

  it("[B5,C27] returns missing shifts from the same two-shift cadence", async () => {
    const tokens = await login()
    const response = await request(httpServer)
      .get("/api/v1/batches")
      .query({ contractorId: contractor.id, missingOnly: "true" })
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .expect(200)
    expect(envelope<Array<{ businessDate: string; shift: string }>>(response.body).data).toEqual(
      expect.arrayContaining([expect.objectContaining({ businessDate: "2026-08-05", shift: "2" })])
    )
  })

  it("[C29,D6,D7,D8,D15] requires human authentication and keeps recomputation idempotent", async () => {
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
      max_version: (before?.[0]?.max_version ?? 0) + 1,
    })
    await dataSource.query(
      `UPDATE monthly_plan_units
          SET planned_qty = planned_qty + 1
        WHERE unit_type_id = $1`,
      [loadingId]
    )
    await request(httpServer)
      .get("/api/v1/fuel-ratio")
      .query(query)
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .expect(200)
    const inPlaceChange = await dataSource.query<{ count: string; max_version: number }[]>(
      `SELECT COUNT(*)::text AS count, MAX(version)::integer AS max_version
         FROM fr_results
        WHERE contractor_id = $1`,
      [contractor.id]
    )
    expect(inPlaceChange[0]).toEqual({
      count: String(Number(versions[0]?.count ?? 0) + 5),
      max_version: (versions[0]?.max_version ?? 0) + 1,
    })
  })

  it("[B4,C23] excludes superseded facts from the calculation", async () => {
    if (dataSource === undefined) throw new Error("Calculation data source was not initialized")
    const tokens = await login()
    const authorization = `Bearer ${tokens.accessToken}`
    const query = {
      contractorId: contractor.id,
      from: "2026-08-05",
      periodType: "month",
      to: "2026-08-05",
    }
    const before = await request(httpServer)
      .get("/api/v1/fuel-ratio")
      .query(query)
      .set("authorization", authorization)
      .expect(200)
    const batch = await dataSource.query<{ id: string }[]>(
      `INSERT INTO ingest_batches
        (contractor_id, business_date, shift, source, status, row_count_total, row_count_accepted)
       VALUES ($1, '2026-08-05', '2', 'manual', 'superseded', 1, 1)
       RETURNING id::text`,
      [contractor.id]
    )
    const unit = await dataSource.query<{ id: string }[]>(
      `SELECT id::text FROM unit_types WHERE code = 'HD7857'`
    )
    await dataSource.query(
      `INSERT INTO hourly_facts
        (batch_id, contractor_id, unit_type_id, activity, ts_hour, business_date, shift,
         qty_units, operating_hours, fuel_liters, production_bcm, source)
       VALUES ($1, $2, $3, 'hauling', '2026-08-05T08:00:00Z', '2026-08-05', '2', 1, 1, 999999, 1, 'manual')`,
      [batch[0]?.id, contractor.id, unit[0]?.id]
    )
    const after = await request(httpServer)
      .get("/api/v1/fuel-ratio")
      .query(query)
      .set("authorization", authorization)
      .expect(200)
    expect(envelope<{ fuelLiters: number }>(after.body).data?.fuelLiters).toBe(
      envelope<{ fuelLiters: number }>(before.body).data?.fuelLiters
    )
  })

  it("[B20,C27] uses observed population only for a unit absent from the monthly plan", async () => {
    if (dataSource === undefined) throw new Error("Calculation data source was not initialized")
    const tokens = await login()
    const batch = await dataSource.query<Array<{ id: string }>>(
      `INSERT INTO ingest_batches
        (contractor_id, business_date, shift, source, status, row_count_total, row_count_accepted)
       VALUES ($1, '2026-08-05', '2', 'manual', 'accepted', 1, 1)
       RETURNING id::text`,
      [contractor.id]
    )
    const support = await dataSource.query<Array<{ id: string }>>(
      `SELECT id::text FROM unit_types WHERE code = 'D85ESS2'`
    )
    await dataSource.query(
      `INSERT INTO hourly_facts
        (batch_id, contractor_id, unit_type_id, activity, ts_hour, business_date, shift,
         qty_units, operating_hours, fuel_liters, production_bcm, source)
       VALUES ($1, $2, $3, 'supporting', '2026-08-05T08:00:00Z', '2026-08-05', '2', 2, 1, 20, 0, 'manual')`,
      [batch[0]?.id, contractor.id, support[0]?.id]
    )

    const response = await request(httpServer)
      .get("/api/v1/fuel-ratio/breakdown")
      .query({ contractorId: contractor.id, from: "2026-08-01", to: "2026-08-05" })
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .expect(200)
    expect(JSON.stringify(response.body)).toContain("BASELINE_POPULATION_OBSERVED")
  })

  it("[B20] returns a null baseline and PLAN_MISSING when the monthly plan is absent", async () => {
    if (dataSource === undefined) throw new Error("Calculation data source was not initialized")
    await dataSource.query(
      `DELETE FROM monthly_plan_units
        WHERE monthly_plan_id IN (SELECT id FROM monthly_plans WHERE contractor_id = $1)`,
      [contractor.id]
    )
    await dataSource.query(`DELETE FROM monthly_plans WHERE contractor_id = $1`, [contractor.id])
    const loading = await dataSource.query<{ id: string }[]>(
      `SELECT id::text FROM unit_types WHERE code = 'EX26007'`
    )
    const hauling = await dataSource.query<{ id: string }[]>(
      `SELECT id::text FROM unit_types WHERE code = 'HD7857'`
    )
    const batch = await dataSource.query<{ id: string }[]>(
      `INSERT INTO ingest_batches
        (contractor_id, business_date, shift, source, status, row_count_total, row_count_accepted)
       VALUES ($1, '2026-08-25', '1', 'manual', 'accepted', 2, 2)
       RETURNING id::text`,
      [contractor.id]
    )
    const batchId = batch[0]?.id
    if (batchId === undefined || loading[0]?.id === undefined || hauling[0]?.id === undefined) {
      throw new Error("Plan-missing fixture could not be created")
    }
    await dataSource.query(
      `INSERT INTO hourly_facts
        (batch_id, contractor_id, unit_type_id, activity, ts_hour, business_date, shift,
         qty_units, operating_hours, fuel_liters, production_bcm, source)
       VALUES
        ($1, $2, $3, 'loading', '2026-08-25T07:00:00Z', '2026-08-25', '1', 3, 1, 187, 100, 'manual'),
        ($1, $2, $4, 'hauling', '2026-08-25T07:00:00Z', '2026-08-25', '1', 400, 1, 77, 100, 'manual')`,
      [batchId, contractor.id, loading[0].id, hauling[0].id]
    )
    const tokens = await login()
    const response = await request(httpServer)
      .get("/api/v1/fuel-ratio")
      .query({
        contractorId: contractor.id,
        from: "2026-08-25",
        periodType: "day",
        to: "2026-08-25",
      })
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .expect(200)
    const result = envelope<{
      frActual: number | null
      frBaseline: number | null
      findings: Array<{ code: string }>
    }>(response.body).data
    expect(result?.frActual).not.toBeNull()
    expect(result?.frBaseline).toBeNull()
    expect(result?.findings.map(({ code }) => code)).toContain("PLAN_MISSING")
  })
})
