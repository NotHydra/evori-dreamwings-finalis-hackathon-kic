import { createHash } from "node:crypto"

import { Injectable, NotFoundException } from "@nestjs/common"
import type { EntityManager } from "typeorm"

import { AuditService } from "@/audit/audit.service"
import type { AuthPrincipal } from "@/auth/auth.types"
import { assertContractorScope } from "@/auth/authz"
import { DatabaseConnectionService } from "@/database/database-connection.service"
import { AppSettingEntity } from "@/database/entities/app-setting.entity"
import { ContractorEntity } from "@/database/entities/contractor.entity"
import {
  Activity,
  BatchStatus,
  IngestSource,
  ReviewStatus,
  Severity,
  Shift,
} from "@/database/entities/database.enums"
import { HourlyFactEntity } from "@/database/entities/hourly-fact.entity"
import { IngestBatchEntity } from "@/database/entities/ingest-batch.entity"
import { IngestExceptionEntity } from "@/database/entities/ingest-exception.entity"
import { IngestFileEntity } from "@/database/entities/ingest-file.entity"
import { MonthlyPlanEntity } from "@/database/entities/monthly-plan.entity"
import { RawIngestRowEntity } from "@/database/entities/raw-ingest-row.entity"
import { ReviewItemEntity } from "@/database/entities/review-item.entity"
import { SpoFuelRangeEntity } from "@/database/entities/spo-fuel-range.entity"
import { SpoProductivityEntity } from "@/database/entities/spo-productivity.entity"
import { UnitProfileEntity } from "@/database/entities/unit-profile.entity"
import { UnitTypeEntity } from "@/database/entities/unit-type.entity"
import { AliasResolutionService } from "@/master-data/alias-resolution.service"

import type { IngestPayloadDto, IngestRowDto } from "./dto/ingest-payload.dto"
import { batchConflict, batchDuplicate, invalidIngest } from "./ingest-errors"
import { PostProcessService } from "./postprocess.service"

export interface IngestRequestOptions {
  actorUserId?: string
  apiTokenId?: string
  contractorId?: string
  fileName?: string
  replaceExisting?: boolean
  idempotencyKey?: string
  principal?: AuthPrincipal
  requestId?: string
  rawRows?: Array<Record<string, unknown>>
  fileBuffer?: Buffer
  detectedMimeType?: string
}

export interface IngestBatchResult {
  id: string
  contractorId: string
  businessDate: string
  shift: Shift
  source: IngestSource
  status: BatchStatus
  rowCountTotal: number
  rowCountAccepted: number
  rowCountRejected: number
  supersedesId: string | null
  replayed: boolean
  exceptions: Array<{
    id: string
    code: string
    severity: Severity
    field: string | null
    rawValue: string | null
    message: string
    rowNumber: number | null
    status: ReviewStatus
  }>
}

export interface ReplayRawRowInput {
  actorUserId: string
  batchId: string
  exceptionId: string
  rawRowId: string
  unitTypeId: string
}

export interface RejectedFileInput {
  apiTokenId?: string
  actorUserId?: string
  businessDate: string
  contractorId: string
  detectedMimeType?: string
  fileBuffer: Buffer
  fileName?: string
  principal?: AuthPrincipal
  requestId?: string
  shift: Shift
}

export interface BatchReplacementInput {
  actorUserId?: string
  businessDate?: string
  detectedMimeType?: string
  fileBuffer: Buffer
  fileName: string
  principal?: AuthPrincipal
  rawRows: Array<Record<string, unknown>>
  requestId?: string
  rows: IngestRowDto[]
  shift?: string
}

const requiredFields: Array<keyof IngestRowDto> = [
  "hour",
  "unitType",
  "qtyUnits",
  "operatingHours",
  "fuelLiters",
]

const numericFields = [
  "hour",
  "qtyUnits",
  "operatingHours",
  "fuelLiters",
  "productionBcm",
  "ritCount",
] as const

const integerFields = new Set<NumericField>(["hour", "qtyUnits", "ritCount"])

type NumericField = (typeof numericFields)[number]

interface NormalizedRow {
  row: IngestRowDto
  invalidFields: NumericField[]
}

function numericValue(value: unknown): number | null | undefined {
  if (value === undefined) return undefined
  if (value === null || value === "") return null
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  if (typeof value !== "string") return null
  const parsed = Number(value.trim().replace(",", "."))
  return Number.isFinite(parsed) ? parsed : null
}

function normalizeRow(input: IngestRowDto): NormalizedRow {
  const source = input as unknown as Record<string, unknown>
  const row = { ...input }
  const invalidFields: NumericField[] = []
  for (const field of numericFields) {
    const raw = source[field]
    const normalized = numericValue(raw)
    if (
      raw !== undefined &&
      raw !== null &&
      raw !== "" &&
      (normalized === null ||
        (normalized !== undefined && integerFields.has(field) && !Number.isInteger(normalized)))
    )
      invalidFields.push(field)
    if (normalized === undefined) delete (row as unknown as Record<string, unknown>)[field]
    else (row as unknown as Record<string, unknown>)[field] = normalized
  }
  return { invalidFields, row }
}

function witaHourToUtc(businessDate: string, hour: number): Date {
  return new Date(`${businessDate}T${String(hour).padStart(2, "0")}:00:00.000+08:00`)
}

function settingTime(value: unknown): number | null {
  const text = typeof value === "string" ? value : null
  if (text === null || !/^\d{2}:\d{2}$/.test(text)) return null
  const [hours, minutes] = text.split(":").map(Number)
  return hours * 60 + minutes
}

function valueOfSetting(setting: AppSettingEntity | undefined): unknown {
  return setting?.value
}

function belongsToShift(hour: number, shift: Shift, shiftOneStart: number, shiftTwoStart: number) {
  const minutes = hour * 60
  return shift === Shift.One
    ? shiftOneStart < shiftTwoStart
      ? minutes >= shiftOneStart && minutes < shiftTwoStart
      : minutes >= shiftOneStart || minutes < shiftTwoStart
    : shiftTwoStart < shiftOneStart
      ? minutes >= shiftTwoStart && minutes < shiftOneStart
      : minutes >= shiftTwoStart || minutes < shiftOneStart
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`
  if (typeof value === "object" && value !== null) {
    return `{${Object.keys(value as Record<string, unknown>)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableJson((value as Record<string, unknown>)[key])}`)
      .join(",")}}`
  }
  return JSON.stringify(value) ?? "null"
}

function hash(value: unknown): string {
  return createHash("sha256").update(stableJson(value)).digest("hex")
}

function rawText(value: unknown): string | null {
  if (value === undefined || value === null) return null
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean")
    return String(value)
  return JSON.stringify(value)
}

@Injectable()
export class IngestPipelineService {
  constructor(
    private readonly connection: DatabaseConnectionService,
    private readonly aliases: AliasResolutionService,
    private readonly postProcess: PostProcessService,
    private readonly auditService: AuditService
  ) {}

  async replaceBatch(batchId: string, input: BatchReplacementInput): Promise<IngestBatchResult> {
    const dataSource = await this.connection.getDataSource()
    const batch = await dataSource.getRepository(IngestBatchEntity).findOneBy({ id: batchId })
    if (batch === null)
      throw new NotFoundException({ code: "NOT_FOUND", message: "Batch not found" })
    return this.ingest(
      {
        businessDate: input.businessDate ?? batch.businessDate,
        contractorCode: "",
        rows: input.rows,
        shift: (input.shift ?? batch.shift) as Shift,
      },
      IngestSource.ExcelImport,
      {
        actorUserId: input.actorUserId,
        contractorId: batch.contractorId,
        detectedMimeType: input.detectedMimeType,
        fileBuffer: input.fileBuffer,
        fileName: input.fileName,
        principal: input.principal,
        rawRows: input.rawRows,
        replaceExisting: true,
        requestId: input.requestId,
      }
    )
  }

  async ingest(
    payload: IngestPayloadDto,
    source: IngestSource,
    options: IngestRequestOptions = {}
  ): Promise<IngestBatchResult> {
    const dataSource = await this.connection.getDataSource()
    const contractor = await this.resolveContractor(dataSource.manager, payload, options)
    const normalizedRows = payload.rows.map(normalizeRow)
    const contentHash =
      options.fileBuffer === undefined
        ? hash({
            businessDate: payload.businessDate,
            contractorCode: contractor.code,
            rows: payload.rows,
            shift: payload.shift,
          })
        : createHash("sha256").update(options.fileBuffer).digest("hex")

    const result = await dataSource.transaction(async (manager) => {
      const batches = manager.getRepository(IngestBatchEntity)
      const existingByIdempotency =
        source === IngestSource.ApiFms && options.idempotencyKey !== undefined
          ? await batches.findOne({
              lock: { mode: "pessimistic_write" },
              where: { idempotencyKey: options.idempotencyKey, source },
            })
          : null
      if (existingByIdempotency !== null) {
        if (existingByIdempotency.fileSha256 !== contentHash) {
          throw batchConflict("The idempotency key was already used with different content")
        }
        return this.result(manager, existingByIdempotency, true)
      }

      const existing = await batches.findOne({
        lock: { mode: "pessimistic_write" },
        where: {
          businessDate: payload.businessDate,
          contractorId: contractor.id,
          shift: payload.shift,
          source,
        },
      })
      let supersedesId: string | null = null
      if (existing !== null && existing.status !== BatchStatus.Superseded) {
        if (existing.fileSha256 === contentHash) throw batchDuplicate()
        if (options.replaceExisting !== true) {
          throw batchConflict(
            "A different batch already exists for this contractor, date, and shift"
          )
        }
        existing.status = BatchStatus.Superseded
        await batches.save(existing)
        await this.persistAudit(
          manager,
          options,
          "batch.replace",
          "ingest_batch",
          existing.id,
          {
            status: BatchStatus.Accepted,
          },
          { status: BatchStatus.Superseded, supersededBy: "pending" }
        )
        supersedesId = existing.id
      }

      const batch = await batches.save(
        batches.create({
          apiTokenId: options.apiTokenId ?? null,
          businessDate: payload.businessDate,
          contractorId: contractor.id,
          completedAt: null,
          fileName: options.fileName ?? null,
          fileSha256: contentHash,
          idempotencyKey: options.idempotencyKey ?? null,
          importedBy: options.actorUserId ?? null,
          rowCountAccepted: 0,
          rowCountRejected: 0,
          rowCountTotal: payload.rows.length,
          shift: payload.shift,
          source,
          startedAt: new Date(),
          status: BatchStatus.Validating,
          supersedesId,
        })
      )
      await this.persistAudit(manager, options, "batch.import", "ingest_batch", batch.id, null, {
        businessDate: batch.businessDate,
        rowCountTotal: batch.rowCountTotal,
        source: batch.source,
        status: batch.status,
      })

      const rawRows = manager.getRepository(RawIngestRowEntity)
      const rawByNumber = new Map<number, RawIngestRowEntity>()
      for (const [index, row] of normalizedRows.entries()) {
        const raw = await rawRows.save(
          rawRows.create({
            batchId: batch.id,
            normalizedPayload: row.row,
            payload: options.rawRows?.[index] ?? payload.rows[index],
            rowNumber: index + 1,
          })
        )
        rawByNumber.set(index + 1, raw)
      }

      if (options.fileBuffer !== undefined) {
        await manager.getRepository(IngestFileEntity).save(
          manager.getRepository(IngestFileEntity).create({
            batchId: batch.id,
            detectedMimeType: options.detectedMimeType ?? "application/octet-stream",
            fileBytes: options.fileBuffer,
            fileName: options.fileName ?? null,
            sha256: contentHash,
            sizeBytes: String(options.fileBuffer.length),
          })
        )
      }

      const exceptions: IngestExceptionEntity[] = []
      const facts: Array<Partial<HourlyFactEntity>> = []
      const seen = new Set<string>()
      const resolvedRowCounts = new Map<string, { count: number; rawRowId: string }>()
      const settings = await manager.getRepository(AppSettingEntity).find({
        where: [{ key: "shift_1_start" }, { key: "shift_2_start" }],
      })
      const shiftOneStart = settingTime(
        valueOfSetting(settings.find((setting) => setting.key === "shift_1_start"))
      )
      const shiftTwoStart = settingTime(
        valueOfSetting(settings.find((setting) => setting.key === "shift_2_start"))
      )
      const plan = await manager.getRepository(MonthlyPlanEntity).findOneBy({
        contractorId: contractor.id,
        month: Number(payload.businessDate.slice(5, 7)),
        year: Number(payload.businessDate.slice(0, 4)),
      })
      for (const [index, normalized] of normalizedRows.entries()) {
        const row = normalized.row
        const raw = rawByNumber.get(index + 1)
        if (raw === undefined) throw new Error("raw ingest row was not persisted")
        const rowExceptions: Array<Partial<IngestExceptionEntity>> = []
        if (
          row.hour !== undefined &&
          (row.hour < 0 || row.hour > 23 || !Number.isInteger(row.hour))
        )
          rowExceptions.push(
            this.exception(
              "FIELD_TYPE_INVALID",
              Severity.Critical,
              "hour",
              row.hour,
              "Hour must be an integer from 0 to 23"
            )
          )
        if (
          row.hour !== undefined &&
          shiftOneStart !== null &&
          shiftTwoStart !== null &&
          !belongsToShift(row.hour, payload.shift, shiftOneStart, shiftTwoStart)
        )
          rowExceptions.push(
            this.exception(
              "HOUR_OUT_OF_SHIFT",
              Severity.Warning,
              "hour",
              row.hour,
              "Hour falls outside the declared shift boundary"
            )
          )
        if (index === 0 && plan === null)
          rowExceptions.push(
            this.exception(
              "PLAN_MISSING",
              Severity.Warning,
              "businessDate",
              payload.businessDate,
              "No monthly plan exists for this contractor and period"
            )
          )
        for (const field of normalized.invalidFields)
          rowExceptions.push(
            this.exception(
              "FIELD_TYPE_INVALID",
              Severity.Critical,
              field,
              (payload.rows[index] as unknown as Record<string, unknown>)[field],
              "Field value has an invalid type"
            )
          )
        for (const field of requiredFields) {
          const value = row[field]
          if (value === undefined || value === null || value === "") {
            rowExceptions.push(
              this.exception(
                "FIELD_REQUIRED",
                Severity.Critical,
                field,
                value,
                "Required field is missing"
              )
            )
          }
        }
        const resolution =
          typeof row.unitType === "string" && row.unitType.trim() !== ""
            ? await this.aliases.resolve(row.unitType, { actorUserId: options.actorUserId })
            : null
        if (resolution === null || resolution.status === "needs_review") {
          rowExceptions.push(
            this.exception(
              resolution === null || (resolution.candidates[0]?.score ?? 0) < 0.7
                ? "UNIT_UNKNOWN"
                : "UNIT_AMBIGUOUS",
              Severity.Critical,
              "unitType",
              row.unitType,
              "Unit type requires review",
              resolution === null ? undefined : { candidates: resolution.candidates }
            )
          )
          const exception = await this.persistException(
            manager,
            batch.id,
            raw.id,
            rowExceptions.at(-1)!
          )
          exceptions.push(exception)
          if (resolution?.status === "needs_review") {
            await manager
              .getRepository(ReviewItemEntity)
              .update(
                { normalizedName: resolution.normalizedName, status: ReviewStatus.Pending },
                { exceptionId: exception.id }
              )
          }
          continue
        }

        const unit = await manager
          .getRepository(UnitTypeEntity)
          .findOneBy({ id: resolution.unitTypeId, isActive: true })
        if (unit === null) throw new NotFoundException("Resolved unit type no longer exists")
        const previous = resolvedRowCounts.get(unit.id)
        resolvedRowCounts.set(unit.id, {
          count: (previous?.count ?? 0) + 1,
          rawRowId: previous?.rawRowId ?? raw.id,
        })
        const unitProfile = await manager
          .getRepository(UnitProfileEntity)
          .findOneBy({ unitTypeId: unit.id })
        const key = `${unit.id}:${row.hour}`
        if (seen.has(key))
          rowExceptions.push(
            this.exception(
              "ROW_DUPLICATE_IN_BATCH",
              Severity.Critical,
              "hour",
              row.hour,
              "Unit and hour are duplicated"
            )
          )
        seen.add(key)
        await this.addRangeExceptions(row, unit, payload.businessDate, manager, rowExceptions)
        if (row.qtyUnits !== undefined && row.qtyUnits < 0)
          rowExceptions.push(
            this.exception(
              "NEGATIVE_VALUE",
              Severity.Critical,
              "qtyUnits",
              row.qtyUnits,
              "Quantity cannot be negative"
            )
          )
        if (row.operatingHours !== undefined && row.operatingHours < 0)
          rowExceptions.push(
            this.exception(
              "NEGATIVE_VALUE",
              Severity.Critical,
              "operatingHours",
              row.operatingHours,
              "Operating hours cannot be negative"
            )
          )
        if (row.fuelLiters !== undefined && row.fuelLiters < 0)
          rowExceptions.push(
            this.exception(
              "NEGATIVE_VALUE",
              Severity.Critical,
              "fuelLiters",
              row.fuelLiters,
              "Fuel liters cannot be negative"
            )
          )
        if (row.productionBcm !== undefined && row.productionBcm !== null && row.productionBcm < 0)
          rowExceptions.push(
            this.exception(
              "NEGATIVE_VALUE",
              Severity.Critical,
              "productionBcm",
              row.productionBcm,
              "Production cannot be negative"
            )
          )
        await this.addQuantitySpikeException(
          row,
          contractor.id,
          unit.id,
          payload.businessDate,
          manager,
          rowExceptions
        )
        if (
          row.qtyUnits !== undefined &&
          row.operatingHours !== undefined &&
          row.operatingHours > row.qtyUnits
        )
          rowExceptions.push(
            this.exception(
              "HOURS_IMPLAUSIBLE",
              Severity.Critical,
              "operatingHours",
              row.operatingHours,
              "Operating hours exceed one hour per operating unit"
            )
          )
        if (
          (unit.activity === Activity.Loading || unit.activity === Activity.Hauling) &&
          (row.productionBcm === undefined || row.productionBcm === null)
        )
          rowExceptions.push(
            this.exception(
              "FIELD_REQUIRED",
              Severity.Critical,
              "productionBcm",
              row.productionBcm,
              "Production is required for this activity"
            )
          )
        if (
          (unit.activity === Activity.Supporting || unit.activity === Activity.Dewatering) &&
          (row.productionBcm ?? 0) > 0
        )
          rowExceptions.push(
            this.exception(
              "PRODUCTION_ON_NONPRODUCER",
              Severity.Warning,
              "productionBcm",
              row.productionBcm,
              "Production is ignored for this activity"
            )
          )
        if (
          unit.activity === Activity.Hauling &&
          (row.ritCount === undefined || row.ritCount === null)
        )
          rowExceptions.push(
            this.exception(
              "RIT_MISSING",
              Severity.Warning,
              "ritCount",
              row.ritCount,
              "Hauling row has no rit count"
            )
          )
        await this.addShortfallException(row, unit.id, payload.businessDate, manager, rowExceptions)

        for (const item of rowExceptions) {
          const exception = await this.persistException(manager, batch.id, raw.id, item)
          exceptions.push(exception)
        }
        const hasCritical = rowExceptions.some((item) => item.severity === Severity.Critical)
        if (hasCritical)
          await this.persistAudit(
            manager,
            options,
            "row.quarantine",
            "raw_ingest_row",
            raw.id,
            {
              status: "raw",
            },
            { status: "quarantined", exceptionCount: rowExceptions.length }
          )
        if (hasCritical) continue
        facts.push({
          activity: unit.activity,
          assetId: row.assetId ?? null,
          batchId: batch.id,
          businessDate: payload.businessDate,
          contractorId: contractor.id,
          fuelLiters: String(row.fuelLiters),
          operatingHours: String(row.operatingHours),
          productionBcm:
            unit.activity === Activity.Supporting || unit.activity === Activity.Dewatering
              ? row.productionBcm === undefined || row.productionBcm === null
                ? null
                : "0"
              : String(row.productionBcm),
          qtyUnits: row.qtyUnits,
          ritCount: row.ritCount ?? null,
          shift: payload.shift,
          shortfallReason: row.shortfallReason ?? null,
          source,
          sourceRawRowId: raw.id,
          tsHour: witaHourToUtc(payload.businessDate, row.hour),
          unitProfileId: unitProfile?.id ?? null,
          unitTypeId: unit.id,
        })
      }
      for (const [unitTypeId, entry] of resolvedRowCounts) {
        if (entry.count >= 12) continue
        const exception = await this.persistException(
          manager,
          batch.id,
          entry.rawRowId,
          this.exception(
            "SHIFT_HOURS_INCOMPLETE",
            Severity.Warning,
            "hour",
            entry.count,
            "Fewer than 12 hourly rows were supplied for this unit type in the shift",
            { expected: 12, actual: entry.count, unitTypeId }
          )
        )
        exceptions.push(exception)
      }
      if (facts.length > 0) await manager.getRepository(HourlyFactEntity).insert(facts)
      batch.rowCountAccepted = facts.length
      batch.rowCountRejected = payload.rows.length - facts.length
      batch.status = exceptions.length > 0 ? BatchStatus.NeedsReview : BatchStatus.Accepted
      batch.completedAt = new Date()
      await batches.save(batch)
      if (exceptions.length > 0) {
        await manager.query(
          `INSERT INTO notifications (user_id, type, severity, title, body, entity_type, entity_id)
           SELECT id, 'row.quarantine', $1, 'Exception ingest baru', $2, 'batch', $3
             FROM users
            WHERE is_active = true AND (role = 'admin' OR id = $4::uuid)`,
          [
            exceptions.some((exception) => exception.severity === Severity.Critical)
              ? Severity.Critical
              : Severity.Warning,
            `${String(exceptions.length)} exception tercatat pada batch ingest.`,
            batch.id,
            options.actorUserId ?? null,
          ]
        )
      }
      return this.result(manager, batch, false, exceptions)
    })
    await this.postProcess.enqueue(result.id)
    return result
  }

  async replayRawRow(manager: EntityManager, input: ReplayRawRowInput): Promise<boolean> {
    const raw = await manager.getRepository(RawIngestRowEntity).findOneBy({ id: input.rawRowId })
    const batch = await manager.getRepository(IngestBatchEntity).findOneBy({ id: input.batchId })
    const unit = await manager
      .getRepository(UnitTypeEntity)
      .findOneBy({ id: input.unitTypeId, isActive: true })
    if (raw === null || batch === null || unit === null) return false
    const alreadyPersisted = await manager
      .getRepository(HourlyFactEntity)
      .findOneBy({ sourceRawRowId: raw.id })
    if (alreadyPersisted !== null) return false

    const normalized = normalizeRow((raw.normalizedPayload ?? raw.payload) as IngestRowDto)
    const row = normalized.row
    const invalid = [...normalized.invalidFields]
    for (const field of requiredFields) {
      const value = (row as unknown as Record<string, unknown>)[field]
      if (
        (value === undefined || value === null || value === "") &&
        !invalid.includes(field as NumericField)
      ) {
        await this.persistException(
          manager,
          batch.id,
          raw.id,
          this.exception(
            "FIELD_REQUIRED",
            Severity.Critical,
            field,
            value,
            "Required field is missing"
          )
        )
        return false
      }
    }
    if (row.hour === undefined || row.hour < 0 || row.hour > 23 || !Number.isInteger(row.hour))
      invalid.push("hour")
    if (invalid.length > 0) {
      for (const field of new Set(invalid))
        await this.persistException(
          manager,
          batch.id,
          raw.id,
          this.exception(
            "FIELD_TYPE_INVALID",
            Severity.Critical,
            field,
            (raw.payload as Record<string, unknown>)[field],
            "Field value has an invalid type"
          )
        )
      return false
    }

    const productionBcm =
      unit.activity === Activity.Supporting || unit.activity === Activity.Dewatering
        ? row.productionBcm === undefined || row.productionBcm === null
          ? null
          : "0"
        : String(row.productionBcm)
    await manager.getRepository(HourlyFactEntity).insert({
      activity: unit.activity,
      assetId: row.assetId ?? null,
      batchId: batch.id,
      businessDate: batch.businessDate,
      contractorId: batch.contractorId,
      fuelLiters: String(row.fuelLiters),
      operatingHours: String(row.operatingHours),
      productionBcm,
      qtyUnits: row.qtyUnits,
      ritCount: row.ritCount ?? null,
      shift: batch.shift,
      shortfallReason: row.shortfallReason ?? null,
      source: batch.source,
      sourceRawRowId: raw.id,
      tsHour: witaHourToUtc(batch.businessDate, row.hour),
      unitProfileId: null,
      unitTypeId: unit.id,
    })
    const context = {
      replayed: true,
      replayedBy: input.actorUserId,
      replayedUnitTypeId: input.unitTypeId,
    }
    await manager.getRepository(IngestExceptionEntity).update(input.exceptionId, {
      context,
      resolvedAt: new Date(),
      resolvedBy: input.actorUserId,
      status: ReviewStatus.Resolved,
    })
    await manager.query(
      `UPDATE ingest_batches b
          SET row_count_rejected = GREATEST(row_count_rejected - 1, 0),
              row_count_accepted = row_count_accepted + 1,
              status = CASE WHEN NOT EXISTS (
                SELECT 1 FROM ingest_exceptions e WHERE e.batch_id = b.id AND e.status = 'pending'
              ) THEN 'accepted'::batch_status_enum ELSE b.status END,
              completed_at = CASE WHEN NOT EXISTS (
                SELECT 1 FROM ingest_exceptions e WHERE e.batch_id = b.id AND e.status = 'pending'
              ) THEN now() ELSE b.completed_at END
        WHERE b.id = $1`,
      [batch.id]
    )
    await this.auditService.record(manager, {
      action: "row.replay",
      actorUserId: input.actorUserId,
      afterState: { status: "accepted", unitTypeId: input.unitTypeId },
      beforeState: { status: "quarantined", unitTypeId: null },
      context,
      entityId: raw.id,
      entityType: "raw_ingest_row",
    })
    return true
  }

  async rejectFile(input: RejectedFileInput): Promise<IngestBatchResult> {
    const dataSource = await this.connection.getDataSource()
    const fileSha256 = createHash("sha256").update(input.fileBuffer).digest("hex")
    const result = await dataSource.transaction(async (manager) => {
      const contractor = await manager
        .getRepository(ContractorEntity)
        .findOneBy({ id: input.contractorId, isActive: true })
      if (contractor === null) throw invalidIngest("Contractor is not registered")
      assertContractorScope(input.principal, contractor.id)
      const batch = await manager.getRepository(IngestBatchEntity).save(
        manager.getRepository(IngestBatchEntity).create({
          businessDate: input.businessDate,
          contractorId: contractor.id,
          completedAt: new Date(),
          fileName: input.fileName ?? null,
          fileSha256,
          idempotencyKey: null,
          importedBy: input.actorUserId ?? null,
          rowCountAccepted: 0,
          rowCountRejected: 0,
          rowCountTotal: 0,
          shift: input.shift,
          source: IngestSource.ExcelImport,
          startedAt: new Date(),
          status: BatchStatus.Rejected,
          supersedesId: null,
        })
      )
      await manager.getRepository(IngestFileEntity).save(
        manager.getRepository(IngestFileEntity).create({
          batchId: batch.id,
          detectedMimeType: input.detectedMimeType ?? "application/octet-stream",
          fileBytes: input.fileBuffer,
          fileName: input.fileName ?? null,
          sha256: fileSha256,
          sizeBytes: String(input.fileBuffer.length),
        })
      )
      await this.persistAudit(manager, input, "batch.reject", "ingest_batch", batch.id, null, {
        reason: "FILE_PARSE_FAILED",
        status: BatchStatus.Rejected,
      })
      return this.result(manager, batch, false, [])
    })
    return result
  }

  private async resolveContractor(
    manager: EntityManager,
    payload: IngestPayloadDto,
    options: IngestRequestOptions
  ): Promise<ContractorEntity> {
    const contractor =
      options.contractorId === undefined
        ? await manager
            .getRepository(ContractorEntity)
            .findOneBy({ code: payload.contractorCode.trim(), isActive: true })
        : await manager
            .getRepository(ContractorEntity)
            .findOneBy({ id: options.contractorId, isActive: true })
    if (contractor === null)
      throw invalidIngest("Contractor is not registered", { code: "CONTRACTOR_UNKNOWN" })
    if (
      options.contractorId !== undefined &&
      payload.contractorCode.trim() !== "" &&
      payload.contractorCode.trim() !== contractor.code
    )
      throw invalidIngest("Payload contractor does not match the selected contractor")
    assertContractorScope(options.principal, contractor.id)
    return contractor
  }

  private async persistAudit(
    manager: EntityManager,
    options: IngestRequestOptions,
    action: string,
    entityType: string,
    entityId: string,
    beforeState: unknown,
    afterState: unknown
  ): Promise<void> {
    await this.auditService.record(manager, {
      action,
      actorTokenId: options.apiTokenId ?? null,
      actorUserId: options.actorUserId ?? null,
      afterState,
      beforeState,
      context: { requestId: options.requestId ?? null },
      entityId,
      entityType,
    })
  }

  private exception(
    code: string,
    severity: Severity,
    field: string,
    rawValue: unknown,
    message: string,
    context?: unknown
  ): Partial<IngestExceptionEntity> {
    return {
      code,
      context: context ?? null,
      field,
      message,
      rawValue: rawText(rawValue),
      severity,
      status: ReviewStatus.Pending,
    }
  }

  private async persistException(
    manager: EntityManager,
    batchId: string,
    rawRowId: string,
    input: Partial<IngestExceptionEntity>
  ): Promise<IngestExceptionEntity> {
    return manager
      .getRepository(IngestExceptionEntity)
      .save(manager.getRepository(IngestExceptionEntity).create({ ...input, batchId, rawRowId }))
  }

  private async addRangeExceptions(
    row: IngestRowDto,
    unit: UnitTypeEntity,
    businessDate: string,
    manager: EntityManager,
    output: Array<Partial<IngestExceptionEntity>>
  ): Promise<void> {
    if (row.operatingHours === undefined || row.operatingHours <= 0 || row.fuelLiters === undefined)
      return
    const range = await this.effectiveFuelRange(manager, unit.id, businessDate)
    if (range === null)
      output.push(
        this.exception(
          "SPO_MISSING",
          Severity.Warning,
          "fuelLiters",
          row.fuelLiters,
          "No effective fuel range is configured"
        )
      )
    else {
      const implied = row.fuelLiters / row.operatingHours
      if (implied > Number(range.highLitersPerHour))
        output.push(
          this.exception(
            "FC_ABOVE_HIGH",
            Severity.Warning,
            "fuelLiters",
            row.fuelLiters,
            "Implied fuel consumption exceeds SPO high range"
          )
        )
      if (implied < Number(range.lowLitersPerHour))
        output.push(
          this.exception(
            "FC_BELOW_LOW",
            Severity.Warning,
            "fuelLiters",
            row.fuelLiters,
            "Implied fuel consumption is below SPO low range"
          )
        )
    }
  }

  private async addShortfallException(
    row: IngestRowDto,
    unitTypeId: string,
    businessDate: string,
    manager: EntityManager,
    output: Array<Partial<IngestExceptionEntity>>
  ): Promise<void> {
    if (
      row.productionBcm === undefined ||
      row.productionBcm === null ||
      row.operatingHours === undefined ||
      row.operatingHours <= 0 ||
      row.shortfallReason?.trim()
    )
      return
    const baseline = await this.effectiveProductivity(manager, unitTypeId, businessDate)
    if (baseline !== null && row.productionBcm / row.operatingHours < Number(baseline.bcmPerHour))
      output.push(
        this.exception(
          "SHORTFALL_REASON_MISSING",
          Severity.Warning,
          "shortfallReason",
          row.shortfallReason,
          "Shortfall reason is required below the productivity baseline"
        )
      )
  }

  private async addQuantitySpikeException(
    row: IngestRowDto,
    contractorId: string,
    unitTypeId: string,
    businessDate: string,
    manager: EntityManager,
    output: Array<Partial<IngestExceptionEntity>>
  ): Promise<void> {
    if (row.qtyUnits === undefined) return
    const baseline = await manager
      .getRepository(HourlyFactEntity)
      .createQueryBuilder("fact")
      .select("percentile_cont(0.5) within group (order by fact.qty_units)", "median")
      .where("fact.contractor_id = :contractorId", { contractorId })
      .andWhere("fact.unit_type_id = :unitTypeId", { unitTypeId })
      .andWhere("fact.business_date >= CAST(:businessDate AS date) - INTERVAL '7 days'", {
        businessDate,
      })
      .andWhere("fact.business_date < CAST(:businessDate AS date)", { businessDate })
      .getRawOne<{ median: string | null }>()
    if (
      baseline?.median !== null &&
      baseline?.median !== undefined &&
      row.qtyUnits > Number(baseline.median) * 2
    ) {
      output.push(
        this.exception(
          "QTY_SPIKE",
          Severity.Warning,
          "qtyUnits",
          row.qtyUnits,
          "Unit quantity is above the trailing seven-day baseline"
        )
      )
    }
  }

  private async effectiveFuelRange(
    manager: EntityManager,
    unitTypeId: string,
    date: string
  ): Promise<SpoFuelRangeEntity | null> {
    const entries = await manager
      .getRepository(SpoFuelRangeEntity)
      .find({ where: { unitTypeId }, order: { effectiveFrom: "DESC" } })
    return (
      entries.find(
        (entry) =>
          entry.effectiveFrom <= date && (entry.effectiveTo === null || entry.effectiveTo >= date)
      ) ?? null
    )
  }

  private async effectiveProductivity(
    manager: EntityManager,
    unitTypeId: string,
    date: string
  ): Promise<SpoProductivityEntity | null> {
    const entries = await manager
      .getRepository(SpoProductivityEntity)
      .find({ where: { unitTypeId }, order: { effectiveFrom: "DESC" } })
    return (
      entries.find(
        (entry) =>
          entry.effectiveFrom <= date && (entry.effectiveTo === null || entry.effectiveTo >= date)
      ) ?? null
    )
  }

  private async result(
    manager: EntityManager,
    batch: IngestBatchEntity,
    replayed: boolean,
    exceptionRows?: IngestExceptionEntity[]
  ): Promise<IngestBatchResult> {
    const rows =
      exceptionRows ??
      (await manager
        .getRepository(IngestExceptionEntity)
        .find({ where: { batchId: batch.id }, order: { id: "ASC" } }))
    const rawRows = await manager
      .getRepository(RawIngestRowEntity)
      .find({ where: { batchId: batch.id }, order: { rowNumber: "ASC" } })
    const rowNumbers = new Map(rawRows.map((row) => [row.id, row.rowNumber]))
    return {
      businessDate: batch.businessDate,
      contractorId: batch.contractorId,
      exceptions: rows.map((row) => ({
        ...row,
        rowNumber: row.rawRowId === null ? null : (rowNumbers.get(row.rawRowId) ?? null),
      })),
      id: batch.id,
      replayed,
      rowCountAccepted: batch.rowCountAccepted,
      rowCountRejected: batch.rowCountRejected,
      rowCountTotal: batch.rowCountTotal,
      shift: batch.shift,
      source: batch.source,
      status: batch.status,
      supersedesId: batch.supersedesId,
    }
  }
}
