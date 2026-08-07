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
import { IngestFileEntity } from "@/database/entities/ingest-file.entity"
import { MonthlyPlanEntity } from "@/database/entities/monthly-plan.entity"
import { NotificationEntity } from "@/database/entities/notification.entity"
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
import { IngestModule } from "@/ingest/ingest.module"
import { ReplayService } from "@/master-data/replay.service"

import { createTestDatabase, destroyTestDatabase, type TestDatabase } from "./database-test-helpers"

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

describe("ingest pipeline", () => {
  let testDatabase: TestDatabase | undefined
  let dataSource: DataSource
  let app: NestExpressApplication
  let httpServer: Server
  let contractor: ContractorEntity
  let otherContractor: ContractorEntity
  let unit: UnitTypeEntity

  beforeAll(async () => {
    testDatabase = await createTestDatabase(TEST_DATABASE_NAME, [
      ApiTokenEntity,
      AppSettingEntity,
      AuditEventEntity,
      ContractorEntity,
      FuelReferenceEntryEntity,
      HourlyFactEntity,
      IngestBatchEntity,
      IngestExceptionEntity,
      IngestFileEntity,
      MonthlyPlanEntity,
      NotificationEntity,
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
    dataSource = testDatabase.dataSource
    Object.assign(process.env, {
      CORS_ORIGINS: "http://localhost:5173",
      DATABASE_URL: testDatabase.databaseUrl,
      JWT_ACCESS_SECRET: "ingest-access-secret",
      JWT_ACCESS_TTL: "15m",
      JWT_REFRESH_SECRET: "ingest-refresh-secret",
      JWT_REFRESH_TTL: "7d",
      SEED_ADMIN_EMAIL: ADMIN_EMAIL,
      SEED_ADMIN_PASSWORD: ADMIN_PASSWORD,
      SEED_ADMIN_FULL_NAME: "Ingest Admin",
    })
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

  async function submitSingleRow(businessDate: string, row: Record<string, unknown>) {
    const tokens = await login()
    return request(httpServer)
      .post("/api/v1/ingest/manual")
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .send({ businessDate, contractorCode: contractor.code, rows: [row], shift: "1" })
  }

  function uploadCsv(
    tokens: AuthTokensResponse,
    businessDate: string,
    fuelLiters: number,
    replaceExisting = false
  ) {
    const csv = [
      "hour,unit_type,qty_units,operating_hours,fuel_liters,production_bcm,rit_count,shortfall_reason",
      `8,HD7857,10,10,${fuelLiters},1000,30,maintenance`,
    ].join("\n")
    return request(httpServer)
      .post("/api/v1/ingest/excel")
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .field("contractorId", contractor.id)
      .field("businessDate", businessDate)
      .field("shift", "1")
      .field("replaceExisting", String(replaceExisting))
      .attach("file", Buffer.from(csv), `${businessDate}.csv`)
  }

  it("[B1,B23,D8] accepts manual rows, persists facts, and records the actor", async () => {
    const tokens = await login()
    const response = await request(httpServer)
      .post("/api/v1/ingest/manual")
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .send(payload())
      .expect(202)
    const batch = envelope<{ id: string; status: string; source: string }>(response.body).data
    expect(batch).toMatchObject({ source: "manual", status: "needs_review" })
    expect(await dataSource.getRepository(HourlyFactEntity).count()).toBe(1)
    const actorRows: unknown = await dataSource.query(
      "SELECT count(*)::int AS count FROM ingest_batches WHERE imported_by IS NOT NULL"
    )
    expect((actorRows as Array<{ count: number }>)[0]?.count).toBe(1)
  })

  it("[B2] rejects an identical file for an existing batch key", async () => {
    const tokens = await login()
    const first = await uploadCsv(tokens, "2026-08-26", 900).expect(202)
    const duplicate = await uploadCsv(tokens, "2026-08-26", 900).expect(409)
    expect(envelope(duplicate.body).error).toMatchObject({ code: "BATCH_DUPLICATE" })
    expect(envelope<{ id: string }>(first.body).data?.id).toBeDefined()
  })

  it("[B3] rejects different content for an existing batch key without replacement", async () => {
    const tokens = await login()
    await uploadCsv(tokens, "2026-08-27", 900).expect(202)
    const conflict = await uploadCsv(tokens, "2026-08-27", 901).expect(409)
    expect(envelope(conflict.body).error).toMatchObject({ code: "BATCH_CONFLICT" })
  })

  it("[B4] retains the original batch as superseded during replacement", async () => {
    const tokens = await login()
    const first = await uploadCsv(tokens, "2026-08-28", 900).expect(202)
    const originalId = envelope<{ id: string }>(first.body).data?.id
    if (originalId === undefined) throw new Error("Expected original batch id")
    const replacement = await uploadCsv(tokens, "2026-08-28", 901, true).expect(202)
    const replacementId = envelope<{ id: string }>(replacement.body).data?.id
    if (replacementId === undefined) throw new Error("Expected replacement batch id")
    const batches = await dataSource
      .getRepository(IngestBatchEntity)
      .findBy([{ id: originalId }, { id: replacementId }])
    expect(batches.find(({ id }) => id === originalId)).toMatchObject({
      status: "superseded",
      supersedesId: null,
    })
    expect(batches.find(({ id }) => id === replacementId)).toMatchObject({
      supersedesId: originalId,
    })
  })

  it("[A6,B21,B22,D1,D5] quarantines unresolved rows and preserves their raw payload", async () => {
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
    const batchId = envelope<{ id: string }>(response.body).data?.id
    expect(batchId).toBeDefined()
    expect(await dataSource.getRepository(RawIngestRowEntity).countBy({ batchId })).toBe(1)
    expect(
      await dataSource.getRepository(NotificationEntity).countBy({ type: "row.quarantine" })
    ).toBeGreaterThanOrEqual(1)
  })

  it("[A10-A11,B8-B9,D9,D12] replays an identical FMS request and enforces token contractor scope", async () => {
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

  it("[B8] returns the original FMS result for a repeated idempotency key", async () => {
    const admin = await login()
    const issued = await request(httpServer)
      .post("/api/v1/api-tokens")
      .set("authorization", `Bearer ${admin.accessToken}`)
      .send({ contractorId: contractor.id, name: "FMS idempotency fixture" })
      .expect(201)
    const token = envelope<{ token: string }>(issued.body).data?.token
    if (token === undefined) throw new Error("Expected FMS token")
    const body = { ...payload(), businessDate: "2026-08-29" }
    const first = await request(httpServer)
      .post("/api/v1/ingest/fms")
      .set("authorization", `Bearer ${token}`)
      .set("Idempotency-Key", "standalone-b8")
      .send(body)
      .expect(202)
    const second = await request(httpServer)
      .post("/api/v1/ingest/fms")
      .set("authorization", `Bearer ${token}`)
      .set("Idempotency-Key", "standalone-b8")
      .send(body)
      .expect(200)
    expect(envelope<{ id: string }>(second.body).data?.id).toBe(
      envelope<{ id: string }>(first.body).data?.id
    )
  })

  it("[B9] rejects an FMS token when the payload names another contractor", async () => {
    const admin = await login()
    const issued = await request(httpServer)
      .post("/api/v1/api-tokens")
      .set("authorization", `Bearer ${admin.accessToken}`)
      .send({ contractorId: contractor.id, name: "FMS scope fixture" })
      .expect(201)
    const token = envelope<{ token: string }>(issued.body).data?.token
    if (token === undefined) throw new Error("Expected FMS token")
    await request(httpServer)
      .post("/api/v1/ingest/fms")
      .set("authorization", `Bearer ${token}`)
      .set("Idempotency-Key", "standalone-b9")
      .send({ ...payload(), contractorCode: otherContractor.code, businessDate: "2026-08-30" })
      .expect(403)
  })

  it("[B2-B4,D1,D3] imports CSV through the Excel door and supersedes an explicit replacement", async () => {
    const tokens = await login()
    const csv = [
      "hour,unit_type,qty_units,operating_hours,fuel_liters,production_bcm,rit_count,shortfall_reason,EXTRA COLUMN",
      "8,HD7857,10,10,900,1000,30,maintenance,raw-value",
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
    const replacementId = envelope<{ id: string }>(replaced.body).data?.id
    if (replacementId === undefined) throw new Error("Expected replacement batch id")
    const storedFile = await dataSource.getRepository(IngestFileEntity).findOneByOrFail({
      batchId: replacementId,
    })
    expect(storedFile.fileBytes.equals(Buffer.from(csv.replace("900", "901")))).toBe(true)
    const rawRow = await dataSource.query<
      Array<{ extra: string; normalizedHour: number; sourceRawRowId: string; tsHour: string }>
    >(
      `SELECT r.payload->>'EXTRA COLUMN' AS extra,
              (r.normalized_payload->>'hour')::integer AS "normalizedHour",
              f.source_raw_row_id AS "sourceRawRowId",
              f.ts_hour::text AS "tsHour"
         FROM raw_ingest_rows r
         JOIN hourly_facts f ON f.source_raw_row_id = r.id
        WHERE r.batch_id = $1`,
      [replacementId]
    )
    expect(rawRow[0]).toMatchObject({ extra: "raw-value", normalizedHour: 8 })
    expect(rawRow[0]?.tsHour).toContain("00:00:00")
    expect(
      await dataSource.getRepository(PostProcessJobEntity).findOneBy({ batchId: replacementId })
    ).toMatchObject({
      status: "pending",
    })
  })

  it("[B10-B11,B17,B22] turns an invalid row field into a visible exception without inserting a zero fact", async () => {
    const tokens = await login()
    const response = await request(httpServer)
      .post("/api/v1/ingest/manual")
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .send({
        ...payload(),
        businessDate: "2026-08-11",
        rows: [{ ...payload().rows[0], fuelLiters: "not-a-number" }],
      })
      .expect(202)
    const batch = envelope<{ exceptions: Array<{ code: string }>; rowCountAccepted: number }>(
      response.body
    ).data
    expect(batch).toMatchObject({ rowCountAccepted: 0 })
    expect(batch?.exceptions.map(({ code }) => code)).toContain("FIELD_TYPE_INVALID")
  })

  it("[B21] records every quarantined row in the batch counts and exception table", async () => {
    const canonicalUnits = await dataSource.getRepository(UnitTypeEntity).find({
      where: { isActive: true },
      order: { code: "ASC" },
    })
    if (canonicalUnits.length === 0) throw new Error("Expected canonical unit fixtures")
    const validRows = Array.from({ length: 93 }, (_, index) => ({
      ...payload().rows[0],
      hour: 7 + Math.floor(index / canonicalUnits.length),
      operatingHours: 1,
      productionBcm: 100,
      qtyUnits: 1,
      ritCount: 1,
      unitType: canonicalUnits[index % canonicalUnits.length].code,
    }))
    const rows = [
      ...Array.from({ length: 7 }, (_, index) => ({
        ...payload().rows[0],
        unitType: `UNKNOWN-B21-${index}`,
      })),
      ...validRows,
    ]
    const tokens = await login()
    const response = await request(httpServer)
      .post("/api/v1/ingest/manual")
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .send({ businessDate: "2026-08-31", contractorCode: contractor.code, rows, shift: "1" })
      .expect(202)
    const batch = envelope<{
      id: string
      rowCountAccepted: number
      rowCountRejected: number
      status: string
    }>(response.body).data
    if (batch === null) throw new Error("Expected B21 batch")
    expect(batch).toMatchObject({
      rowCountAccepted: 93,
      rowCountRejected: 7,
      status: "needs_review",
    })
    expect(
      await dataSource
        .getRepository(IngestExceptionEntity)
        .countBy({ batchId: batch.id, code: "UNIT_UNKNOWN" })
    ).toBe(7)
  })

  it("[B22] keeps a quarantined row out of facts while retaining its exception", async () => {
    const before = await dataSource.getRepository(HourlyFactEntity).count()
    const response = await submitSingleRow("2026-09-01", {
      ...payload("UNKNOWN-B22").rows[0],
      unitType: "UNKNOWN-B22",
    })
    const batch = envelope<{ id: string; rowCountAccepted: number }>(response.body).data
    expect(batch?.rowCountAccepted).toBe(0)
    expect(await dataSource.getRepository(HourlyFactEntity).count()).toBe(before)
    expect(
      await dataSource.getRepository(IngestExceptionEntity).countBy({ batchId: batch?.id })
    ).toBeGreaterThan(0)
  })

  it("[B23] applies the manual boundary and records the importing actor", async () => {
    const tokens = await login()
    const response = await request(httpServer)
      .post("/api/v1/ingest/manual")
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .send({ ...payload(), businessDate: "2026-09-02" })
      .expect(202)
    const batch = envelope<{ id: string; source: string }>(response.body).data
    if (batch === null) throw new Error("Expected B23 batch")
    expect(batch.source).toBe("manual")
    const importedBy = await dataSource.query<Array<{ importedBy: string | null }>>(
      `SELECT imported_by AS "importedBy" FROM ingest_batches WHERE id = $1`,
      [batch.id]
    )
    expect(importedBy[0]?.importedBy).toEqual(expect.any(String))
    expect(
      await dataSource.getRepository(AuditEventEntity).findOneBy({
        action: "batch.import",
        entityId: batch.id,
      })
    ).not.toBeNull()
  })

  it("[B10] quarantines a row with a missing fuel value", async () => {
    const row = { ...payload().rows[0] } as Record<string, unknown>
    delete row.fuelLiters
    const response = await submitSingleRow("2026-08-15", row)
    expect(response.status).toBe(202)
    const batch = envelope<{ rowCountAccepted: number; exceptions: Array<{ code: string }> }>(
      response.body
    ).data
    expect(batch?.rowCountAccepted).toBe(0)
    expect(batch?.exceptions.map(({ code }) => code)).toContain("FIELD_REQUIRED")
  })

  it("[B11] quarantines a row with negative quantity", async () => {
    const response = await submitSingleRow("2026-08-16", {
      ...payload().rows[0],
      qtyUnits: -3,
    })
    expect(response.status).toBe(202)
    const batch = envelope<{ rowCountAccepted: number; exceptions: Array<{ code: string }> }>(
      response.body
    ).data
    expect(batch?.rowCountAccepted).toBe(0)
    expect(batch?.exceptions.map(({ code }) => code)).toContain("NEGATIVE_VALUE")
  })

  it("[B12] persists a high fuel-rate row while raising FC_ABOVE_HIGH", async () => {
    const response = await submitSingleRow("2026-08-17", {
      ...payload().rows[0],
      fuelLiters: 120,
      operatingHours: 1,
      qtyUnits: 1,
    })
    expect(response.status).toBe(202)
    const batch = envelope<{
      rowCountAccepted: number
      exceptions: Array<{ code: string; severity: string }>
    }>(response.body).data
    expect(batch).toMatchObject({ rowCountAccepted: 1 })
    expect(batch?.exceptions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "FC_ABOVE_HIGH", severity: "warning" }),
      ])
    )
  })

  it("[B13] persists a low fuel-rate row while raising FC_BELOW_LOW", async () => {
    const response = await submitSingleRow("2026-08-18", {
      ...payload().rows[0],
      fuelLiters: 30,
      operatingHours: 1,
      qtyUnits: 1,
    })
    expect(response.status).toBe(202)
    const batch = envelope<{
      rowCountAccepted: number
      exceptions: Array<{ code: string; severity: string }>
    }>(response.body).data
    expect(batch).toMatchObject({ rowCountAccepted: 1 })
    expect(batch?.exceptions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "FC_BELOW_LOW", severity: "warning" }),
      ])
    )
  })

  it("[B14] raises QTY_SPIKE against the trailing seven-day median", async () => {
    const response = await submitSingleRow("2026-08-19", {
      ...payload().rows[0],
      qtyUnits: 50,
      operatingHours: 1,
    })
    expect(response.status).toBe(202)
    const batch = envelope<{ exceptions: Array<{ code: string }> }>(response.body).data
    expect(batch?.exceptions.map(({ code }) => code)).toContain("QTY_SPIKE")
  })

  it("[B15] persists a hauling row without rit count and raises RIT_MISSING", async () => {
    const row = { ...payload().rows[0] } as Record<string, unknown>
    delete row.ritCount
    const response = await submitSingleRow("2026-08-20", row)
    expect(response.status).toBe(202)
    const batch = envelope<{ rowCountAccepted: number; exceptions: Array<{ code: string }> }>(
      response.body
    ).data
    expect(batch?.rowCountAccepted).toBe(1)
    expect(batch?.exceptions.map(({ code }) => code)).toContain("RIT_MISSING")
  })

  it("[B16] retains supporting production raw value and raises PRODUCTION_ON_NONPRODUCER", async () => {
    const response = await submitSingleRow("2026-08-21", {
      ...payload("D85ESS2").rows[0],
      productionBcm: 500,
    })
    expect(response.status).toBe(202)
    const batch = envelope<{ rowCountAccepted: number; exceptions: Array<{ code: string }> }>(
      response.body
    ).data
    expect(batch?.rowCountAccepted).toBe(1)
    expect(batch?.exceptions.map(({ code }) => code)).toContain("PRODUCTION_ON_NONPRODUCER")
    const raw = await dataSource.query<Array<{ production: string }>>(
      `SELECT payload->>'productionBcm' AS production
         FROM raw_ingest_rows r JOIN ingest_batches b ON b.id = r.batch_id
        WHERE b.business_date = '2026-08-21'`
    )
    expect(raw[0]?.production).toBe("500")
  })

  it("[B17] quarantines operating hours above unit capacity", async () => {
    const response = await submitSingleRow("2026-08-22", {
      ...payload().rows[0],
      operatingHours: 2,
      qtyUnits: 1,
    })
    expect(response.status).toBe(202)
    const batch = envelope<{ rowCountAccepted: number; exceptions: Array<{ code: string }> }>(
      response.body
    ).data
    expect(batch?.rowCountAccepted).toBe(0)
    expect(batch?.exceptions.map(({ code }) => code)).toContain("HOURS_IMPLAUSIBLE")
  })

  it("[B18] raises SHORTFALL_REASON_MISSING below the productivity baseline", async () => {
    const response = await submitSingleRow("2026-08-23", {
      ...payload("EX26007").rows[0],
      productionBcm: 1,
      ritCount: null,
      shortfallReason: null,
    })
    expect(response.status).toBe(202)
    const batch = envelope<{ exceptions: Array<{ code: string }> }>(response.body).data
    expect(batch?.exceptions.map(({ code }) => code)).toContain("SHORTFALL_REASON_MISSING")
  })

  it("[B19] raises SPO_MISSING for a unit without an effective fuel range", async () => {
    const unitWithoutRange = await dataSource
      .getRepository(UnitTypeEntity)
      .createQueryBuilder("unit")
      .leftJoin(SpoFuelRangeEntity, "range", "range.unit_type_id = unit.id")
      .where("range.id IS NULL")
      .getOne()
    if (unitWithoutRange === null) throw new Error("Seed must contain a unit without an SPO range")
    const response = await submitSingleRow("2026-08-24", {
      ...payload(unitWithoutRange.code).rows[0],
      operatingHours: 1,
      qtyUnits: 1,
    })
    expect(response.status).toBe(202)
    const batch = envelope<{ exceptions: Array<{ code: string }> }>(response.body).data
    expect(batch?.exceptions.map(({ code }) => code)).toContain("SPO_MISSING")
  })

  it("[B6,D1,D5] records an unreadable upload as rejected with its original bytes", async () => {
    const tokens = await login()
    const bytes = Buffer.from("this is not a workbook")
    await request(httpServer)
      .post("/api/v1/ingest/excel")
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .field("contractorId", contractor.id)
      .field("businessDate", "2026-08-12")
      .field("shift", "1")
      .attach("file", bytes, "corrupt.xlsx")
      .expect(400)

    const rejected = await dataSource.query<
      Array<{ id: string; status: string; file_bytes: Buffer; action: string }>
    >(
      `SELECT b.id, b.status, f.file_bytes, a.action
         FROM ingest_batches b
         JOIN ingest_files f ON f.batch_id = b.id
         JOIN audit_events a ON a.entity_id = b.id::text
        WHERE b.business_date = '2026-08-12'
        ORDER BY a.occurred_at DESC
        LIMIT 1`
    )
    expect(rejected[0]).toMatchObject({ action: "batch.reject", status: "rejected" })
    expect(rejected[0]?.file_bytes.equals(bytes)).toBe(true)
  })

  it("[A8-A11] replays a quarantined raw row through the normal pipeline exactly once", async () => {
    const rawPayload = {
      fuelLiters: 10,
      hour: 7,
      operatingHours: 1,
      productionBcm: 5,
      qtyUnits: 1,
      ritCount: 1,
      unitType: "REPLAY-UNIT",
    }
    const batch = await dataSource.query<Array<{ id: string }>>(
      `INSERT INTO ingest_batches
        (contractor_id, business_date, shift, source, status, row_count_total, row_count_rejected)
       VALUES ($1, '2026-08-13', '1', 'manual', 'needs_review', 1, 1)
       RETURNING id::text`,
      [contractor.id]
    )
    const batchId = batch[0]?.id
    if (batchId === undefined) throw new Error("Replay batch was not created")
    const raw = await dataSource.query<Array<{ id: string }>>(
      `INSERT INTO raw_ingest_rows (batch_id, row_number, payload, normalized_payload)
       VALUES ($1, 1, $2::jsonb, $2::jsonb)
       RETURNING id::text`,
      [batchId, JSON.stringify(rawPayload)]
    )
    const rawRowId = raw[0]?.id
    if (rawRowId === undefined) throw new Error("Replay raw row was not created")
    const exception = await dataSource.query<Array<{ id: string }>>(
      `INSERT INTO ingest_exceptions
        (batch_id, raw_row_id, code, severity, field, raw_value, message, context, status)
       VALUES ($1, $2, 'UNIT_UNKNOWN', 'critical', 'unitType', 'REPLAY-UNIT',
               'Unit type requires review', '{}'::jsonb, 'pending')
       RETURNING id::text`,
      [batchId, rawRowId]
    )
    const exceptionId = exception[0]?.id
    if (exceptionId === undefined) throw new Error("Replay exception was not created")
    const item = await dataSource.query<Array<{ id: string }>>(
      `INSERT INTO review_items
        (exception_id, raw_name, normalized_name, candidates, occurrence_count, status)
       VALUES ($1, 'REPLAY-UNIT', 'REPLAYUNIT', '[]'::jsonb, 1, 'pending')
       RETURNING id::text`,
      [exceptionId]
    )
    if (item[0]?.id === undefined) throw new Error("Replay review item was not created")
    const unitType = await dataSource
      .getRepository(UnitTypeEntity)
      .findOneByOrFail({ code: "HD7857" })

    const actor = await dataSource.getRepository(UserEntity).findOneByOrFail({ email: ADMIN_EMAIL })
    const replay = app.get(ReplayService)
    const first = await dataSource.transaction((manager) =>
      replay.replay(manager, "REPLAYUNIT", unitType.id, actor.id)
    )
    expect(first).toMatchObject({ factsCreated: 1, rowsReplayed: 1 })
    expect(
      await dataSource.getRepository(HourlyFactEntity).countBy({ sourceRawRowId: rawRowId })
    ).toBe(1)

    const second = await dataSource.transaction((manager) =>
      replay.replay(manager, "REPLAYUNIT", unitType.id, actor.id)
    )
    expect(second).toMatchObject({ factsCreated: 0, rowsReplayed: 0 })
  })

  it("[B12-B20] persists valid rows while surfacing validation and warning findings", async () => {
    const tokens = await login()
    const response = await request(httpServer)
      .post("/api/v1/ingest/manual")
      .set("authorization", `Bearer ${tokens.accessToken}`)
      .send({
        businessDate: "2026-08-10",
        contractorCode: contractor.code,
        rows: [
          {
            fuelLiters: 30,
            hour: 7,
            operatingHours: 1,
            productionBcm: 100,
            qtyUnits: 2,
            unitType: "HD7857",
          },
          {
            fuelLiters: 1,
            hour: 8,
            operatingHours: 1,
            productionBcm: 100,
            qtyUnits: 1,
            unitType: "D85ESS2",
          },
          {
            hour: 9,
            operatingHours: 1,
            productionBcm: 100,
            qtyUnits: 1,
            unitType: "HD7857",
          },
          {
            fuelLiters: 30,
            hour: 10,
            operatingHours: 2,
            productionBcm: 100,
            qtyUnits: 1,
            unitType: "HD7857",
          },
        ],
        shift: "1",
      })
      .expect(202)
    const batch = envelope<{
      exceptions: Array<{ code: string; severity: string }>
      rowCountAccepted: number
      rowCountRejected: number
      status: string
    }>(response.body).data

    expect(batch).toMatchObject({
      rowCountAccepted: 2,
      rowCountRejected: 2,
      status: "needs_review",
    })
    expect(batch?.exceptions.map(({ code }) => code)).toEqual(
      expect.arrayContaining([
        "FIELD_REQUIRED",
        "HOURS_IMPLAUSIBLE",
        "PRODUCTION_ON_NONPRODUCER",
        "RIT_MISSING",
      ])
    )
  })
})
