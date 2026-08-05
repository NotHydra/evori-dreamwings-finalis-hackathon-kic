import { createHash } from "node:crypto"

import { Injectable, NotFoundException } from "@nestjs/common"
import type { EntityManager } from "typeorm"

import type { AuthPrincipal } from "@/auth/auth.types"
import { assertContractorScope } from "@/auth/authz"
import { CalculationService } from "@/calculation/calculation.service"
import { DatabaseConnectionService } from "@/database/database-connection.service"
import { ContractorEntity } from "@/database/entities/contractor.entity"
import {
  Activity,
  BatchStatus,
  IngestSource,
  PeriodType,
  ReviewStatus,
  Severity,
  Shift,
} from "@/database/entities/database.enums"
import { HourlyFactEntity } from "@/database/entities/hourly-fact.entity"
import { IngestBatchEntity } from "@/database/entities/ingest-batch.entity"
import { IngestExceptionEntity } from "@/database/entities/ingest-exception.entity"
import { RawIngestRowEntity } from "@/database/entities/raw-ingest-row.entity"
import { ReviewItemEntity } from "@/database/entities/review-item.entity"
import { SpoFuelRangeEntity } from "@/database/entities/spo-fuel-range.entity"
import { SpoProductivityEntity } from "@/database/entities/spo-productivity.entity"
import { UnitProfileEntity } from "@/database/entities/unit-profile.entity"
import { UnitTypeEntity } from "@/database/entities/unit-type.entity"
import { InsightService } from "@/insight/insight.service"
import { AliasResolutionService } from "@/master-data/alias-resolution.service"

import type { IngestPayloadDto, IngestRowDto } from "./dto/ingest-payload.dto"
import { batchConflict, batchDuplicate, invalidIngest } from "./ingest-errors"

export interface IngestRequestOptions {
  actorUserId?: string
  apiTokenId?: string
  contractorId?: string
  fileName?: string
  replaceExisting?: boolean
  idempotencyKey?: string
  principal?: AuthPrincipal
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

const requiredFields: Array<keyof IngestRowDto> = [
  "hour",
  "unitType",
  "qtyUnits",
  "operatingHours",
  "fuelLiters",
]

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
    private readonly calculation: CalculationService,
    private readonly insights: InsightService
  ) {}

  async ingest(
    payload: IngestPayloadDto,
    source: IngestSource,
    options: IngestRequestOptions = {}
  ): Promise<IngestBatchResult> {
    const dataSource = await this.connection.getDataSource()
    const contractor = await this.resolveContractor(dataSource.manager, payload, options)
    const contentHash = hash({
      businessDate: payload.businessDate,
      contractorCode: contractor.code,
      rows: payload.rows,
      shift: payload.shift,
    })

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

      const rawRows = manager.getRepository(RawIngestRowEntity)
      const rawByNumber = new Map<number, RawIngestRowEntity>()
      for (const [index, row] of payload.rows.entries()) {
        const raw = await rawRows.save(
          rawRows.create({ batchId: batch.id, payload: row, rowNumber: index + 1 })
        )
        rawByNumber.set(index + 1, raw)
      }

      const exceptions: IngestExceptionEntity[] = []
      const facts: Array<Partial<HourlyFactEntity>> = []
      const seen = new Set<string>()
      for (const [index, row] of payload.rows.entries()) {
        const raw = rawByNumber.get(index + 1)
        if (raw === undefined) throw new Error("raw ingest row was not persisted")
        const rowExceptions: Array<Partial<IngestExceptionEntity>> = []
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
        if (hasCritical) continue
        facts.push({
          activity: unit.activity,
          assetId: row.assetId ?? null,
          batchId: batch.id,
          businessDate: payload.businessDate,
          contractorId: contractor.id,
          fuelLiters: String(row.fuelLiters),
          operatingHours: String(row.operatingHours),
          productionBcm: String(
            unit.activity === Activity.Supporting || unit.activity === Activity.Dewatering
              ? 0
              : (row.productionBcm ?? 0)
          ),
          qtyUnits: row.qtyUnits ?? 0,
          ritCount: row.ritCount ?? null,
          shift: payload.shift,
          shortfallReason: row.shortfallReason ?? null,
          source,
          tsHour: new Date(
            `${payload.businessDate}T${String(row.hour).padStart(2, "0")}:00:00.000Z`
          ),
          unitProfileId: unitProfile?.id ?? null,
          unitTypeId: unit.id,
        })
      }
      if (facts.length > 0) await manager.getRepository(HourlyFactEntity).insert(facts)
      batch.rowCountAccepted = facts.length
      batch.rowCountRejected = payload.rows.length - facts.length
      batch.status = exceptions.length > 0 ? BatchStatus.NeedsReview : BatchStatus.Accepted
      batch.completedAt = new Date()
      await batches.save(batch)
      return this.result(manager, batch, false, exceptions)
    })
    await this.calculation.refreshRollups(result.contractorId, payload.businessDate)
    const periodStart = `${payload.businessDate.slice(0, 7)}-01`
    await this.calculation.recompute({
      contractorId: result.contractorId,
      from: periodStart,
      periodType: PeriodType.Month,
      to: payload.businessDate,
    })
    if (result.status === BatchStatus.Accepted) {
      void this.insights.queueBatchSummary(result.id, options.actorUserId).catch(() => undefined)
    }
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
