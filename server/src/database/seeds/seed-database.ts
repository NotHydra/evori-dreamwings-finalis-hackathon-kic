import { createHash } from "node:crypto"

import { ConfigService } from "@nestjs/config"
import { argon2id, hash } from "argon2"
import { type DataSource, type EntityManager, In } from "typeorm"

import { AnalyticsService } from "@/analytics/analytics.service"
import { AnalyticsMetric, ForecastQueryMethod } from "@/analytics/dto/analytics-query.dto"
import { AuditService } from "@/audit/audit.service"
import { CalculationService } from "@/calculation/calculation.service"
import { DatabaseConnectionService } from "@/database/database-connection.service"
import {
  Activity,
  BatchStatus,
  IngestSource,
  PeriodType,
  ReviewStatus,
  Severity,
  Shift,
  UserRole,
} from "@/database/entities/database.enums"
import { RateLimitService } from "@/database/rate-limit.service"
import { InferenceClient } from "@/inference/inference.client"
import { ClaudeNarrationAdapter } from "@/insight/claude.adapter"
import { InsightService } from "@/insight/insight.service"
import { InsightPayloadBuilder } from "@/insight/payload-builder"

import { AppSettingEntity } from "../entities/app-setting.entity"
import { FuelReferenceEntryEntity } from "../entities/fuel-reference-entry.entity"
import { ProductionTargetEntity } from "../entities/production-target.entity"
import { SpoAvailabilityEntity } from "../entities/spo-availability.entity"
import { SpoFuelRangeEntity } from "../entities/spo-fuel-range.entity"
import { SpoProductivityEntity } from "../entities/spo-productivity.entity"
import { UnitAliasEntity } from "../entities/unit-alias.entity"
import { UnitTypeEntity } from "../entities/unit-type.entity"
import { UserEntity } from "../entities/user.entity"
import { buildReferenceSeedPlan, SEED_EFFECTIVE_FROM } from "./reference-seed-plan"

interface AppSettingSeed {
  key: string
  value: number | string
  sourceNote: string
}

export interface SeedSummary {
  canonicalUnits: number
  aliases: number
  fuelReferenceEntries: number
  mappedFuelReferenceEntries: number
  fuelRanges: number
  productivities: number
  adminCreated: boolean
}

function requiredEnvironment(name: "SEED_ADMIN_EMAIL" | "SEED_ADMIN_PASSWORD"): string {
  const value = process.env[name]
  if (value === undefined || value.trim() === "") {
    throw new Error(`Environment variable ${name} is required for database seeding`)
  }
  return value.trim()
}

function numericEnvironment(name: string, fallback: number): number {
  const rawValue = process.env[name]
  const value = rawValue === undefined || rawValue.trim() === "" ? fallback : Number(rawValue)
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`Environment variable ${name} must be a number between 0 and 1`)
  }
  return value
}

function timeEnvironment(name: "SHIFT_1_START" | "SHIFT_2_START", fallback: string): string {
  const value = process.env[name]?.trim() || fallback
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    throw new Error(`Environment variable ${name} must use HH:mm format`)
  }
  return value
}

function appSettingSeeds(): AppSettingSeed[] {
  const autoMapThreshold = numericEnvironment("ALIAS_AUTO_MAP_THRESHOLD", 0.95)
  const reviewThreshold = numericEnvironment("ALIAS_REVIEW_THRESHOLD", 0.7)
  if (autoMapThreshold < reviewThreshold) {
    throw new Error(
      "ALIAS_AUTO_MAP_THRESHOLD must be greater than or equal to ALIAS_REVIEW_THRESHOLD"
    )
  }

  return [
    {
      key: "emission_factor_kg_co2e_per_liter",
      value: 2.68,
      sourceNote: "Default from docs/system-design/02-domain-model-and-glossary.md §5.4",
    },
    {
      key: "shift_1_start",
      value: timeEnvironment("SHIFT_1_START", "06:00"),
      sourceNote: "Bootstrap value from SHIFT_1_START",
    },
    {
      key: "shift_2_start",
      value: timeEnvironment("SHIFT_2_START", "18:00"),
      sourceNote: "Bootstrap value from SHIFT_2_START",
    },
    {
      key: "timezone",
      value: process.env.TIMEZONE?.trim() || "Asia/Makassar",
      sourceNote: "Bootstrap value from TIMEZONE",
    },
    {
      key: "coverage_floor",
      value: numericEnvironment("COVERAGE_FLOOR", 0.8),
      sourceNote: "Bootstrap value from COVERAGE_FLOOR",
    },
    {
      key: "production_mismatch_tolerance",
      value: numericEnvironment("PRODUCTION_MISMATCH_TOLERANCE", 0.05),
      sourceNote: "Bootstrap value from PRODUCTION_MISMATCH_TOLERANCE",
    },
    {
      key: "alias_auto_map_threshold",
      value: autoMapThreshold,
      sourceNote: "Bootstrap value from ALIAS_AUTO_MAP_THRESHOLD",
    },
    {
      key: "alias_review_threshold",
      value: reviewThreshold,
      sourceNote: "Bootstrap value from ALIAS_REVIEW_THRESHOLD",
    },
  ]
}

async function seedCanonicalUnits(manager: EntityManager): Promise<Map<string, string>> {
  const plan = buildReferenceSeedPlan()
  const repository = manager.getRepository(UnitTypeEntity)
  await repository
    .createQueryBuilder()
    .insert()
    .values(
      plan.canonicalUnits.map((unit) => ({
        code: unit.code,
        displayName: unit.displayName,
        activity: unit.activity,
        itemClass: unit.itemClass,
        payloadBcm: null,
        flowM3PerHr: null,
        isActive: true,
        notes: unit.notes,
      }))
    )
    .orIgnore()
    .execute()

  const units = await repository.findBy({ code: In(plan.canonicalUnits.map(({ code }) => code)) })
  if (units.length !== plan.canonicalUnits.length) {
    throw new Error("Not every canonical equipment type exists after seeding")
  }
  return new Map(units.map(({ code, id }) => [code, id]))
}

function requiredUnitId(unitIds: Map<string, string>, canonicalCode: string): string {
  const id = unitIds.get(canonicalCode)
  if (id === undefined) {
    throw new Error(`Canonical unit id missing for ${canonicalCode}`)
  }
  return id
}

async function seedAliases(manager: EntityManager, unitIds: Map<string, string>): Promise<void> {
  const aliases = buildReferenceSeedPlan().aliases
  const repository = manager.getRepository(UnitAliasEntity)
  await repository
    .createQueryBuilder()
    .insert()
    .values(
      aliases.map((alias) => ({
        unitTypeId: requiredUnitId(unitIds, alias.canonicalCode),
        rawName: alias.rawName,
        normalizedName: alias.normalizedName,
        createdBy: null,
      }))
    )
    .orIgnore()
    .execute()

  const stored = await repository.findBy({
    normalizedName: In(aliases.map(({ normalizedName }) => normalizedName)),
  })
  const storedByName = new Map(stored.map((alias) => [alias.normalizedName, alias]))
  for (const alias of aliases) {
    const existing = storedByName.get(alias.normalizedName)
    if (existing?.unitTypeId !== requiredUnitId(unitIds, alias.canonicalCode)) {
      throw new Error(`Alias ${alias.normalizedName} points to an unexpected canonical unit`)
    }
  }
}

async function seedFuelReferences(
  manager: EntityManager,
  unitIds: Map<string, string>
): Promise<void> {
  const references = buildReferenceSeedPlan().fuelReferenceEntries
  const repository = manager.getRepository(FuelReferenceEntryEntity)
  await repository
    .createQueryBuilder()
    .insert()
    .values(
      references.map((reference) => ({
        sourceRowNumber: reference.sourceRowNumber,
        sourceCode: reference.sourceCode,
        normalizedName: reference.normalizedName,
        brands: reference.brands,
        activityHint: reference.activityHint,
        lowLitersPerHour: reference.lowLitersPerHour,
        midLitersPerHour: reference.midLitersPerHour,
        highLitersPerHour: reference.highLitersPerHour,
        otherMidLitersPerHour: reference.otherMidLitersPerHour,
        sourceOccurrenceCount: reference.sourceOccurrenceCount,
        isConflicted: reference.otherMidLitersPerHour.length > 0,
        unitTypeId:
          reference.canonicalCode === null
            ? null
            : requiredUnitId(unitIds, reference.canonicalCode),
        resolutionStatus: reference.resolutionStatus,
        resolutionNote: reference.resolutionNote,
      }))
    )
    .orIgnore()
    .execute()

  const storedCount = await repository.countBy({
    sourceRowNumber: In(references.map(({ sourceRowNumber }) => sourceRowNumber)),
  })
  if (storedCount !== references.length) {
    throw new Error("Not every fuel-reference source entry exists after seeding")
  }
}

async function seedFuelRanges(manager: EntityManager, unitIds: Map<string, string>): Promise<void> {
  const ranges = buildReferenceSeedPlan().spoFuelRanges
  const repository = manager.getRepository(SpoFuelRangeEntity)
  const unitTypeIds = ranges.map(({ canonicalCode }) => requiredUnitId(unitIds, canonicalCode))
  const existing = await repository.findBy({
    unitTypeId: In(unitTypeIds),
    effectiveFrom: SEED_EFFECTIVE_FROM,
  })
  const existingUnitIds = new Set(existing.map(({ unitTypeId }) => unitTypeId))
  const missing = ranges.filter(({ canonicalCode }) => {
    return !existingUnitIds.has(requiredUnitId(unitIds, canonicalCode))
  })
  if (missing.length > 0) {
    await repository.insert(
      missing.map((range) => ({
        unitTypeId: requiredUnitId(unitIds, range.canonicalCode),
        lowLitersPerHour: range.lowLitersPerHour,
        midLitersPerHour: range.midLitersPerHour,
        highLitersPerHour: range.highLitersPerHour,
        sourceNote: range.sourceNote,
        effectiveFrom: SEED_EFFECTIVE_FROM,
        effectiveTo: null,
        createdBy: null,
      }))
    )
  }
}

async function seedAvailability(manager: EntityManager): Promise<void> {
  const repository = manager.getRepository(SpoAvailabilityEntity)
  const seeds = [
    { activity: Activity.Supporting, pa: "0.900", ua: "0.530" },
    { activity: Activity.Dewatering, pa: "0.900", ua: "0.630" },
  ]
  for (const seed of seeds) {
    const existing = await repository.findOneBy({
      activity: seed.activity,
      effectiveFrom: SEED_EFFECTIVE_FROM,
    })
    if (existing === null) {
      await repository.insert({
        ...seed,
        effectiveFrom: SEED_EFFECTIVE_FROM,
        effectiveTo: null,
        createdBy: null,
      })
    }
  }
}

async function seedProductivities(
  manager: EntityManager,
  unitIds: Map<string, string>
): Promise<void> {
  const productivities = buildReferenceSeedPlan().spoProductivities
  const repository = manager.getRepository(SpoProductivityEntity)
  for (const productivity of productivities) {
    const unitTypeId = requiredUnitId(unitIds, productivity.canonicalCode)
    const existing = await repository.findOneBy({
      unitTypeId,
      effectiveFrom: SEED_EFFECTIVE_FROM,
    })
    if (existing === null) {
      await repository.insert({
        unitTypeId,
        bcmPerHour: productivity.bcmPerHour,
        effectiveFrom: SEED_EFFECTIVE_FROM,
        effectiveTo: null,
        createdBy: null,
      })
    }
  }
}

async function seedProductionTarget(manager: EntityManager): Promise<void> {
  await manager
    .getRepository(ProductionTargetEntity)
    .createQueryBuilder()
    .insert()
    .values({ year: 2026, targetBcm: "86930000.00", createdBy: null })
    .orIgnore()
    .execute()
}

async function seedAppSettings(manager: EntityManager): Promise<void> {
  const repository = manager.getRepository(AppSettingEntity)
  for (const setting of appSettingSeeds()) {
    const existing = await repository.findOneBy({
      key: setting.key,
      effectiveFrom: SEED_EFFECTIVE_FROM,
    })
    if (existing === null) {
      await repository.insert({
        ...setting,
        effectiveFrom: SEED_EFFECTIVE_FROM,
        effectiveTo: null,
        updatedBy: null,
      })
    }
  }
}

async function seedAdmin(manager: EntityManager): Promise<boolean> {
  const email = requiredEnvironment("SEED_ADMIN_EMAIL").toLowerCase()
  const repository = manager.getRepository(UserEntity)
  const existing = await repository.findOneBy({ email })
  if (existing !== null) {
    return false
  }

  const passwordHash = await hash(requiredEnvironment("SEED_ADMIN_PASSWORD"), { type: argon2id })
  await repository.insert({
    email,
    passwordHash,
    fullName: process.env.SEED_ADMIN_FULL_NAME?.trim() || "System Administrator",
    role: UserRole.Admin,
    isActive: true,
    lastLoginAt: null,
  })
  return true
}

async function seedDemoOperator(manager: EntityManager): Promise<void> {
  if (process.env.SEED_DEMO?.trim().toLowerCase() !== "true") return
  const repository = manager.getRepository(UserEntity)
  const email = "operator.demo@example.com"
  if (await repository.existsBy({ email })) return
  await repository.insert({
    email,
    passwordHash: await hash("development-operator-password", { type: argon2id }),
    fullName: "Demo Operator",
    role: UserRole.Operator,
    isActive: true,
    lastLoginAt: null,
  })
}

interface DemoUnit {
  id: string
  activity: Activity
  fuelPerHour: string
  productivityPerHour: string | null
}

interface DemoContractor {
  code: string
  id: string
}

type QueryRow = Record<string, unknown>

async function queryRows(
  manager: EntityManager | DataSource,
  query: string,
  parameters: unknown[] = []
): Promise<QueryRow[]> {
  return manager.query(query, parameters)
}

function isoDate(value: Date): string {
  return value.toISOString().slice(0, 10)
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setUTCDate(next.getUTCDate() + days)
  return next
}

function monthStart(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1))
}

async function ensureDemoPartitions(manager: EntityManager, from: Date, to: Date): Promise<void> {
  for (let cursor = monthStart(from); cursor <= to; cursor = monthStart(addDays(cursor, 32))) {
    const next = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1))
    const suffix = `${cursor.getUTCFullYear()}_${String(cursor.getUTCMonth() + 1).padStart(2, "0")}`
    const tableName = `hourly_facts_${suffix}`
    await manager.query(`
      CREATE TABLE IF NOT EXISTS "${tableName}" PARTITION OF hourly_facts
      FOR VALUES FROM ('${isoDate(cursor)}') TO ('${isoDate(next)}')
    `)
  }
}

function demoUnits(unitIds: Map<string, string>): DemoUnit[] {
  const plan = buildReferenceSeedPlan()
  const units: DemoUnit[] = []
  for (const activity of Object.values(Activity)) {
    const fuel = plan.spoFuelRanges.find((range) => {
      return plan.canonicalUnits.some(
        (unit) => unit.code === range.canonicalCode && unit.activity === activity
      )
    })
    if (fuel === undefined) {
      throw new Error(`Demo seed has no SPO fuel range for ${activity}`)
    }
    const canonical = plan.canonicalUnits.find(
      (unit) => unit.activity === activity && unit.code === fuel.canonicalCode
    )
    if (canonical === undefined) {
      throw new Error(`Demo seed has no canonical unit with SPO fuel range for ${activity}`)
    }
    const productivity = plan.spoProductivities.find(
      (entry) => entry.canonicalCode === canonical.code
    )
    units.push({
      id: requiredUnitId(unitIds, canonical.code),
      activity,
      fuelPerHour: fuel.midLitersPerHour,
      productivityPerHour: productivity?.bcmPerHour ?? null,
    })
  }
  return units
}

async function seedDemoProfiles(
  manager: EntityManager,
  units: DemoUnit[]
): Promise<Map<Activity, string>> {
  const profiles = new Map<Activity, string>()
  for (const unit of units) {
    const rows = await queryRows(
      manager,
      `INSERT INTO unit_profiles (unit_type_id, code, pa, ua, flow_m3_per_hr, notes)
       VALUES ($1, $2, 0.900, 0.750, NULL, $3)
       ON CONFLICT (unit_type_id, code) DO UPDATE SET notes = EXCLUDED.notes
       RETURNING id`,
      [unit.id, `DEMO-${unit.activity.toUpperCase()}`, "Deterministic demo operating profile"]
    )
    profiles.set(unit.activity, rows[0].id as string)
  }
  return profiles
}

async function seedDemoPrices(
  manager: EntityManager,
  contractors: DemoContractor[],
  start: string,
  end: string,
  adminId: string
): Promise<void> {
  for (const contractor of contractors) {
    const existing = await queryRows(
      manager,
      `SELECT id FROM fuel_prices WHERE contractor_id = $1 AND effective_from = $2::date`,
      [contractor.id, start]
    )
    if (existing.length === 0) {
      await manager.query(
        `INSERT INTO fuel_prices
          (contractor_id, price_idr_per_liter, effective_from, effective_to, source_note, created_by)
         VALUES ($1, 14000.00, $2::date, $3::date, $4, $5)`,
        [
          contractor.id,
          start,
          end,
          "Deterministic demo contract fixture; replace with effect-dated contract price",
          adminId,
        ]
      )
    }
  }
}

async function seedDemoApiToken(
  manager: EntityManager,
  contractorId: string,
  adminId: string
): Promise<string> {
  const plaintext = process.env.DEMO_API_TOKEN?.trim() || "demo-fms-token-2026"
  const tokenHash = createHash("sha256").update(plaintext, "utf8").digest("hex")
  const rows = await queryRows(
    manager,
    `INSERT INTO api_tokens (contractor_id, name, token_hash, created_by)
     VALUES ($1, 'Demo FMS token', $2, $3)
     ON CONFLICT (token_hash) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [contractorId, tokenHash, adminId]
  )
  return rows[0].id as string
}

async function seedDemoAudit(
  manager: EntityManager | DataSource,
  audit: AuditService,
  actorUserId: string,
  seedKey: string,
  action: string,
  entityType: string,
  entityId: string,
  afterState: Record<string, unknown>
): Promise<void> {
  const existing = await queryRows(
    manager,
    `SELECT 1 FROM audit_events WHERE action = $1 AND entity_type = $2 AND entity_id = $3
       AND context->>'seedKey' = $4 LIMIT 1`,
    [action, entityType, entityId, seedKey]
  )
  if (existing.length > 0) return
  await audit.record(manager, {
    action,
    actorUserId,
    afterState,
    beforeState: null,
    context: { auto: true, seedKey, source: "seed_demo" },
    entityId,
    entityType,
  })
}

async function seedDemoNotifications(
  manager: EntityManager | DataSource,
  type: string,
  severity: Severity,
  title: string,
  body: string,
  entityType: string,
  entityId: string
): Promise<void> {
  await manager.query(
    `INSERT INTO notifications (user_id, type, severity, title, body, entity_type, entity_id)
     SELECT u.id, $1, $2, $3, $4, $5, $6
       FROM users u
      WHERE u.is_active
        AND NOT EXISTS (
          SELECT 1 FROM notifications n
           WHERE n.user_id = u.id AND n.type = $1 AND n.entity_type = $5 AND n.entity_id = $6
        )`,
    [type, severity, title, body, entityType, entityId]
  )
}

async function seedDemo(manager: EntityManager, unitIds: Map<string, string>): Promise<void> {
  if (process.env.SEED_DEMO?.trim().toLowerCase() !== "true") {
    return
  }

  const anchor = process.env.DEMO_ANCHOR_DATE?.trim() || "2026-08-08"
  if (!/^\d{4}-\d{2}-\d{2}$/.test(anchor)) {
    throw new Error("DEMO_ANCHOR_DATE must use YYYY-MM-DD format")
  }
  const end = new Date(`${anchor}T00:00:00.000Z`)
  const start = addDays(end, -89)
  await ensureDemoPartitions(manager, start, end)

  const contractors: DemoContractor[] = []
  for (const [code, name] of [
    ["DEMO-A", "Demo Contractor A"],
    ["DEMO-B", "Demo Contractor B"],
    ["DEMO-C", "Demo Contractor C"],
  ]) {
    const rows = await queryRows(
      manager,
      `INSERT INTO contractors (code, name, is_active)
       VALUES ($1, $2, true)
       ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, is_active = true
       RETURNING id`,
      [code, name]
    )
    contractors.push({ code, id: rows[0].id as string })
  }
  const units = demoUnits(unitIds)
  const profiles = await seedDemoProfiles(manager, units)
  const adminRows = await queryRows(
    manager,
    `SELECT id::text FROM users WHERE role = $1 AND is_active ORDER BY created_at LIMIT 1`,
    [UserRole.Admin]
  )
  const adminId = adminRows[0]?.id as string | undefined
  if (adminId === undefined) throw new Error("Demo seed requires an active admin user")
  await seedDemoPrices(manager, contractors, isoDate(start), anchor, adminId)
  const demoTokenId = await seedDemoApiToken(manager, contractors[0].id, adminId)
  const audit = new AuditService()
  await seedDemoAudit(
    manager,
    audit,
    adminId,
    "demo:token",
    "token.issue",
    "api_token",
    demoTokenId,
    { contractorId: contractors[0].id, name: "Demo FMS token" }
  )
  for (const contractor of contractors) {
    await seedDemoAudit(
      manager,
      audit,
      adminId,
      `demo:contractor:${contractor.code}`,
      "contractor.create",
      "contractor",
      contractor.id,
      { code: contractor.code, source: "seed_demo" }
    )
  }
  for (const contractor of contractors) {
    for (let day = 0; day < 90; day += 1) {
      const date = addDays(start, day)
      const dateText = isoDate(date)
      const planRows = await queryRows(
        manager,
        `INSERT INTO monthly_plans (contractor_id, year, month, ob_target_bcm, haul_distance_km)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (contractor_id, year, month)
         DO UPDATE SET ob_target_bcm = EXCLUDED.ob_target_bcm,
                       haul_distance_km = EXCLUDED.haul_distance_km
         RETURNING id`,
        [contractor.id, date.getUTCFullYear(), date.getUTCMonth() + 1, "7235833.33", "2.00"]
      )
      const planId = planRows[0].id as string
      for (const unit of units) {
        await manager.query(
          `INSERT INTO monthly_plan_units (monthly_plan_id, unit_type_id, planned_qty)
           VALUES ($1, $2, 1)
           ON CONFLICT (monthly_plan_id, unit_type_id)
           DO UPDATE SET planned_qty = EXCLUDED.planned_qty`,
          [planId, unit.id]
        )
      }
      for (const shift of [Shift.One, Shift.Two]) {
        if (contractor.code === "DEMO-A" && day === 0 && shift === Shift.Two) {
          continue
        }
        const batchRows = await queryRows(
          manager,
          `INSERT INTO ingest_batches
             (contractor_id, business_date, shift, source, status, file_name, file_sha256,
              row_count_total, row_count_accepted, row_count_rejected, completed_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8, 0, now())
           ON CONFLICT DO NOTHING
           RETURNING id`,
          [
            contractor.id,
            dateText,
            shift,
            IngestSource.Manual,
            BatchStatus.Accepted,
            `demo-${contractor.code}-${dateText}-${shift}.csv`,
            `demo-${contractor.code}-${dateText}-${shift}`,
            units.length,
          ]
        )
        const batchId =
          (batchRows[0]?.id as string | undefined) ??
          ((
            await queryRows(
              manager,
              `SELECT id FROM ingest_batches
               WHERE contractor_id = $1 AND business_date = $2 AND shift = $3 AND source = $4`,
              [contractor.id, dateText, shift, IngestSource.Manual]
            )
          )[0].id as string)
        const tsHour = `${dateText}T08:00:00.000Z`
        for (const unit of units) {
          const rawPayload = {
            activity: unit.activity,
            unit_type_id: unit.id,
            business_date: dateText,
            shift,
            operating_hours: 8,
            fuel_liters: Number(unit.fuelPerHour) * 8,
            production_bcm:
              unit.productivityPerHour === null ? 0 : Number(unit.productivityPerHour) * 8,
          }
          const rawRows = await queryRows(
            manager,
            `INSERT INTO raw_ingest_rows (batch_id, row_number, payload, normalized_payload)
             VALUES ($1, $2, $3::jsonb, $3::jsonb)
             ON CONFLICT (batch_id, row_number) DO NOTHING
             RETURNING id`,
            [batchId, units.indexOf(unit) + 2, JSON.stringify(rawPayload)]
          )
          if (rawRows.length === 0) {
            continue
          }
          await manager.query(
            `INSERT INTO hourly_facts
               (batch_id, source_raw_row_id, contractor_id, unit_type_id, activity, ts_hour,
                business_date, shift, qty_units, operating_hours, fuel_liters, production_bcm, source)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 1, 8, $9, $10, $11)
             ON CONFLICT DO NOTHING`,
            [
              batchId,
              rawRows[0].id,
              contractor.id,
              unit.id,
              unit.activity,
              tsHour,
              dateText,
              shift,
              rawPayload.fuel_liters,
              rawPayload.production_bcm,
              IngestSource.Manual,
            ]
          )
        }
        await manager.query(
          `INSERT INTO postprocess_jobs (batch_id, status, attempts, next_run_at, completed_at)
           VALUES ($1, 'complete', 1, now(), now())
           ON CONFLICT (batch_id) DO NOTHING`,
          [batchId]
        )
        for (const unit of units) {
          const profileId = profiles.get(unit.activity)
          if (profileId === undefined) throw new Error(`Demo profile missing for ${unit.activity}`)
          await manager.query(
            `UPDATE hourly_facts SET unit_profile_id = $1
             WHERE batch_id = $2 AND unit_type_id = $3`,
            [profileId, batchId, unit.id]
          )
        }
      }
    }
  }

  const reviewBatch = await queryRows(
    manager,
    `INSERT INTO ingest_batches
       (contractor_id, business_date, shift, source, status, file_name, file_sha256,
        row_count_total, row_count_accepted, row_count_rejected)
     VALUES ($1, $2, $3, $4, $5, 'demo-pending-review.csv', 'demo-pending-review', 1, 0, 1)
     ON CONFLICT (contractor_id, business_date, shift, source)
       WHERE (status <> 'superseded')
     DO UPDATE SET status = EXCLUDED.status, row_count_accepted = 0, row_count_rejected = 1
     RETURNING id`,
    [contractors[2].id, anchor, Shift.Two, IngestSource.ExcelImport, BatchStatus.NeedsReview]
  )
  const reviewBatchId = reviewBatch[0].id as string
  const reviewRaw = await queryRows(
    manager,
    `INSERT INTO raw_ingest_rows (batch_id, row_number, payload, normalized_payload)
     VALUES ($1, 2, $2::jsonb, NULL)
     ON CONFLICT (batch_id, row_number) DO UPDATE SET payload = EXCLUDED.payload
     RETURNING id`,
    [reviewBatchId, JSON.stringify({ unit_name: "DEMO-UNKNOWN-UNIT", fuel_liters: "n/a" })]
  )
  const reviewBytes = Buffer.from(
    "unit_name,fuel_liters,production_bcm\nDEMO-UNKNOWN-UNIT,n/a,\n",
    "utf8"
  )
  const reviewSha256 = createHash("sha256").update(reviewBytes).digest("hex")
  await manager.query(
    `UPDATE ingest_batches SET file_name = 'demo-pending-review.csv', file_sha256 = $1
     WHERE id = $2`,
    [reviewSha256, reviewBatchId]
  )
  await manager.query(
    `INSERT INTO ingest_files
      (batch_id, file_bytes, file_name, detected_mime_type, size_bytes, sha256)
     VALUES ($1, $2, 'demo-pending-review.csv', 'text/csv', $3, $4)
     ON CONFLICT (batch_id) DO UPDATE SET file_bytes = EXCLUDED.file_bytes,
       file_name = EXCLUDED.file_name, detected_mime_type = EXCLUDED.detected_mime_type,
       size_bytes = EXCLUDED.size_bytes, sha256 = EXCLUDED.sha256`,
    [reviewBatchId, reviewBytes, reviewBytes.byteLength, reviewSha256]
  )
  await manager.query(
    `INSERT INTO ingest_exceptions
       (batch_id, raw_row_id, code, severity, field, raw_value, message, status)
     SELECT $1, $2, 'UNIT_UNKNOWN', $3, 'unit_name', 'DEMO-UNKNOWN-UNIT',
            'Demo row requires unit mapping review', $4
     WHERE NOT EXISTS (
       SELECT 1 FROM ingest_exceptions WHERE batch_id = $1 AND code = 'UNIT_UNKNOWN'
     )`,
    [reviewBatchId, reviewRaw[0].id, Severity.Warning, ReviewStatus.Pending]
  )
  const exceptionRows = await queryRows(
    manager,
    `SELECT id::text FROM ingest_exceptions WHERE batch_id = $1 AND code = 'UNIT_UNKNOWN'`,
    [reviewBatchId]
  )
  const exceptionId = exceptionRows[0]?.id as string | undefined
  if (exceptionId === undefined) throw new Error("Demo review exception was not created")
  await manager.query(
    `INSERT INTO review_items
      (exception_id, raw_name, normalized_name, candidates, occurrence_count, status)
     VALUES ($1, 'DEMO-UNKNOWN-UNIT', 'demo unknown unit', '[]'::jsonb, 1, $2)
     ON CONFLICT (normalized_name, status) DO UPDATE SET exception_id = EXCLUDED.exception_id`,
    [exceptionId, ReviewStatus.Pending]
  )
  await seedDemoAudit(
    manager,
    audit,
    adminId,
    "demo:review",
    "row.quarantine",
    "ingest_exception",
    exceptionId,
    { code: "UNIT_UNKNOWN", status: ReviewStatus.Pending }
  )
  await seedDemoNotifications(
    manager,
    "review.pending",
    Severity.Warning,
    "Review item menunggu keputusan",
    "Satu unit demo belum memiliki mapping canonical.",
    "ingest_exception",
    exceptionId
  )
  await seedDemoNotifications(
    manager,
    "coverage.missing_shift",
    Severity.Warning,
    "Shift demo belum tersedia",
    "DEMO-A memiliki satu shift yang sengaja hilang untuk demonstrasi coverage.",
    "coverage",
    `coverage:${contractors[0].id}:${start.toISOString().slice(0, 10)}:${anchor}`
  )
  await seedDemoNotifications(
    manager,
    "insight.generate",
    Severity.Info,
    "Insight demo tersedia",
    "Insight deterministic tersedia untuk periode demo.",
    "insight",
    `period:global:${start.toISOString().slice(0, 10)}:${anchor}`
  )
}

async function hydrateDemo(dataSource: DataSource): Promise<void> {
  if (process.env.SEED_DEMO?.trim().toLowerCase() !== "true") return
  const anchor = process.env.DEMO_ANCHOR_DATE?.trim() || "2026-08-08"
  const end = new Date(`${anchor}T00:00:00.000Z`)
  const start = addDays(end, -89)
  const startText = isoDate(start)
  const endText = isoDate(end)
  const contractors = await queryRows(
    dataSource,
    `SELECT id::text, code FROM contractors WHERE code LIKE 'DEMO-%' ORDER BY code`
  )
  const connection = new DatabaseConnectionService(dataSource)
  const audit = new AuditService()
  const calculation = new CalculationService(connection, audit)
  for (const contractor of contractors) {
    for (let day = 0; day < 90; day += 1) {
      await calculation.refreshRollups(contractor.id as string, isoDate(addDays(start, day)))
    }
  }
  await calculation.calculate({
    from: startText,
    periodType: PeriodType.Day,
    to: endText,
  })
  for (const contractor of contractors) {
    await calculation.calculate({
      contractorId: contractor.id as string,
      from: startText,
      periodType: PeriodType.Day,
      to: endText,
    })
  }

  const config = new ConfigService({
    INFERENCE_ENABLED: false,
    LLM_DAILY_CALL_CAP: 0,
    LLM_ENABLED: false,
  })
  const inference = new InferenceClient(config)
  const analytics = new AnalyticsService(connection, calculation, inference)
  await analytics.forecast({
    from: startText,
    horizonDays: 30,
    method: ForecastQueryMethod.Classic,
    metric: AnalyticsMetric.FuelLiters,
    to: endText,
  })

  const rateLimit = new RateLimitService(connection)
  const insight = new InsightService(
    connection,
    calculation,
    new InsightPayloadBuilder(),
    new ClaudeNarrationAdapter(config),
    config,
    rateLimit,
    audit
  )
  const insightScopeRef = `period:global:${startText}:${endText}`
  const existingInsight = await queryRows(
    dataSource,
    `SELECT 1 FROM insights WHERE layer = 'period' AND scope_ref = $1 LIMIT 1`,
    [insightScopeRef]
  )
  if (existingInsight.length === 0) {
    await insight.generate("period", insightScopeRef, null, false)
  }

  const adminRows = await queryRows(
    dataSource,
    `SELECT id::text FROM users WHERE role = $1 AND is_active ORDER BY created_at LIMIT 1`,
    [UserRole.Admin]
  )
  const adminId = adminRows[0]?.id as string | undefined
  if (adminId !== undefined) {
    await seedDemoAudit(
      dataSource,
      audit,
      adminId,
      "demo:forecast",
      "forecast.generate",
      "forecast",
      `global:${startText}:${endText}`,
      { metric: AnalyticsMetric.FuelLiters, horizonDays: 30 }
    )
    await seedDemoAudit(
      dataSource,
      audit,
      adminId,
      "demo:dataset",
      "seed.demo",
      "demo_dataset",
      `demo:${startText}:${endText}`,
      { anchor: endText, from: startText, contractors: contractors.length }
    )
  }
}

export async function seedDatabase(dataSource: DataSource): Promise<SeedSummary> {
  const plan = buildReferenceSeedPlan()
  const summary = await dataSource.transaction(async (manager) => {
    await manager.query(`SELECT pg_advisory_xact_lock(hashtext('kideco-phase-1b-seed'))`)
    const unitIds = await seedCanonicalUnits(manager)
    await seedAliases(manager, unitIds)
    await seedFuelReferences(manager, unitIds)
    await seedFuelRanges(manager, unitIds)
    await seedAvailability(manager)
    await seedProductivities(manager, unitIds)
    await seedProductionTarget(manager)
    await seedAppSettings(manager)
    const adminCreated = await seedAdmin(manager)
    await seedDemoOperator(manager)
    await seedDemo(manager, unitIds)

    return {
      canonicalUnits: plan.canonicalUnits.length,
      aliases: plan.aliases.length,
      fuelReferenceEntries: plan.fuelReferenceEntries.length,
      mappedFuelReferenceEntries: plan.fuelReferenceEntries.filter(({ canonicalCode }) => {
        return canonicalCode !== null
      }).length,
      fuelRanges: plan.spoFuelRanges.length,
      productivities: plan.spoProductivities.length,
      adminCreated,
    }
  })
  await hydrateDemo(dataSource)
  return summary
}
