import { Injectable, NotFoundException } from "@nestjs/common"
import { In } from "typeorm"

import { expectedShiftSlots } from "@/calculation/calculation-engine"
import { DatabaseConnectionService } from "@/database/database-connection.service"
import { AppSettingEntity } from "@/database/entities/app-setting.entity"
import { ContractorEntity } from "@/database/entities/contractor.entity"
import { FuelPriceEntity } from "@/database/entities/fuel-price.entity"
import { IngestBatchEntity } from "@/database/entities/ingest-batch.entity"
import { IngestExceptionEntity } from "@/database/entities/ingest-exception.entity"
import { MonthlyPlanEntity } from "@/database/entities/monthly-plan.entity"
import { MonthlyPlanUnitEntity } from "@/database/entities/monthly-plan-unit.entity"
import { PostProcessJobEntity } from "@/database/entities/postprocess-job.entity"
import { ProductionTargetEntity } from "@/database/entities/production-target.entity"
import { SpoAvailabilityEntity } from "@/database/entities/spo-availability.entity"
import { SpoFuelRangeEntity } from "@/database/entities/spo-fuel-range.entity"
import { SpoProductivityEntity } from "@/database/entities/spo-productivity.entity"
import { UnitAliasEntity } from "@/database/entities/unit-alias.entity"
import { UnitProfileEntity } from "@/database/entities/unit-profile.entity"
import { UnitTypeEntity } from "@/database/entities/unit-type.entity"
import { UserEntity } from "@/database/entities/user.entity"

export interface Paginated<T> {
  items: T[]
  page: number
  pageSize: number
  totalItems: number
}

type SortDirection = "ASC" | "DESC"

interface SortSpec {
  column: string
  direction: SortDirection
}

function pageValue(value: number | undefined, fallback: number): number {
  return Number.isInteger(value) && (value ?? 0) >= 1 ? (value ?? fallback) : fallback
}

function pageSizeValue(value: number | undefined): number {
  return Number.isInteger(value) && (value ?? 0) >= 1 ? Math.min(value ?? 50, 200) : 50
}

function sortSpec(
  value: string | undefined,
  fields: Record<string, string>,
  fallback: SortSpec
): SortSpec {
  const parts = value?.split(":") ?? []
  if (parts.length > 2) return fallback
  const [field, direction] = parts
  const column = field === undefined ? undefined : fields[field]
  if (
    column === undefined ||
    (direction !== undefined && direction !== "asc" && direction !== "desc")
  )
    return fallback
  return { column, direction: direction === "desc" ? "DESC" : "ASC" }
}

function paginated<T>(
  items: T[],
  page: number,
  pageSize: number,
  totalItems: number
): Paginated<T> {
  return { items, page, pageSize, totalItems }
}

@Injectable()
export class ReadModelService {
  constructor(private readonly connection: DatabaseConnectionService) {}

  async contractors(page = 1, pageSize = 50, sort?: string) {
    page = pageValue(page, 1)
    pageSize = pageSizeValue(pageSize)
    const ordering = sortSpec(
      sort,
      { code: "code", name: "name" },
      { column: "code", direction: "ASC" }
    )
    const [items, totalItems] = await (
      await this.connection.getDataSource()
    )
      .getRepository(ContractorEntity)
      .findAndCount({
        order: { [ordering.column]: ordering.direction },
        skip: (page - 1) * pageSize,
        take: pageSize,
        where: { isActive: true },
      })
    return paginated(items, page, pageSize, totalItems)
  }

  async contractor(id: string) {
    const contractor = await (
      await this.connection.getDataSource()
    )
      .getRepository(ContractorEntity)
      .findOneBy({ id })
    if (contractor === null)
      throw new NotFoundException({ code: "NOT_FOUND", message: "Contractor not found" })
    return contractor
  }

  async batches(filters: {
    missingOnly?: boolean
    status?: string
    contractorId?: string
    page?: number
    pageSize?: number
    batchId?: string
    sort?: string
  }): Promise<{
    items: Record<string, unknown>[]
    page: number
    pageSize: number
    totalItems: number
  }> {
    const dataSource = await this.connection.getDataSource()
    const page = pageValue(filters.page, 1)
    const pageSize = pageSizeValue(filters.pageSize)
    if (filters.missingOnly === true) {
      const items = await this.missingBatches(dataSource, filters.contractorId)
      return paginated(
        items.slice((page - 1) * pageSize, page * pageSize),
        page,
        pageSize,
        items.length
      )
    }
    const query = dataSource
      .getRepository(IngestBatchEntity)
      .createQueryBuilder("batch")
      .leftJoin(ContractorEntity, "contractor", "contractor.id = batch.contractor_id")
      .select([
        "batch.id AS id",
        'batch.contractor_id AS "contractorId"',
        'contractor.name AS "contractorName"',
        'batch.business_date AS "businessDate"',
        "batch.shift AS shift",
        "batch.source AS source",
        "batch.status AS status",
        'batch.file_name AS "fileName"',
        'batch.row_count_total AS "rowCountTotal"',
        'batch.row_count_accepted AS "rowCountAccepted"',
        'batch.row_count_rejected AS "rowCountRejected"',
        'batch.supersedes_id AS "supersedesId"',
        'batch.imported_by AS "importedBy"',
        'batch.started_at AS "startedAt"',
        'batch.completed_at AS "completedAt"',
      ])
      .orderBy(
        sortSpec(
          filters.sort,
          {
            businessDate: "batch.business_date",
            contractorName: "contractor.name",
            startedAt: "batch.started_at",
            status: "batch.status",
          },
          { column: "batch.started_at", direction: "DESC" }
        ).column,
        sortSpec(
          filters.sort,
          {
            businessDate: "batch.business_date",
            contractorName: "contractor.name",
            startedAt: "batch.started_at",
            status: "batch.status",
          },
          { column: "batch.started_at", direction: "DESC" }
        ).direction
      )
    if (filters.status) query.andWhere("batch.status = :status", { status: filters.status })
    if (filters.contractorId)
      query.andWhere("batch.contractor_id = :contractorId", { contractorId: filters.contractorId })
    if (filters.batchId) query.andWhere("batch.id = :batchId", { batchId: filters.batchId })
    const totalItems = await query.getCount()
    const rows = await query
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getRawMany<Record<string, unknown>>()
    const batchIds = rows.map((row) => String(row.id))
    const exceptions =
      batchIds.length === 0
        ? []
        : await dataSource.getRepository(IngestExceptionEntity).findBy({ batchId: In(batchIds) })
    const exceptionsByBatch = new Map<string, Record<string, unknown>[]>()
    for (const exception of exceptions) {
      const item = {
        ...exception,
        id: String(exception.id),
        rowNumber: null,
        contractorName: null,
      }
      const key = exception.batchId
      exceptionsByBatch.set(key, [...(exceptionsByBatch.get(key) ?? []), item])
    }
    const items = rows.map((row) => ({
      ...row,
      exceptions: exceptionsByBatch.get(String(row.id)) ?? [],
    }))
    return paginated(items, page, pageSize, totalItems)
  }

  private async missingBatches(
    dataSource: Awaited<ReturnType<DatabaseConnectionService["getDataSource"]>>,
    contractorId?: string
  ) {
    const contractors = await dataSource.query<Array<{ id: string; name: string }>>(
      `SELECT id::text, name FROM contractors
        WHERE is_active = true AND ($1::uuid IS NULL OR id = $1::uuid)
        ORDER BY id`,
      [contractorId ?? null]
    )
    const [range] = await dataSource.query<Array<{ from: string; to: string }>>(
      `SELECT COALESCE(MIN(business_date), CURRENT_DATE)::text AS from,
              COALESCE(MAX(business_date), CURRENT_DATE)::text AS to
         FROM ingest_batches
        WHERE ($1::uuid IS NULL OR contractor_id = $1::uuid)`,
      [contractorId ?? null]
    )
    const slots = expectedShiftSlots(
      range?.from ?? new Date().toISOString().slice(0, 10),
      range?.to ?? new Date().toISOString().slice(0, 10),
      contractors.map(({ id }) => id)
    )
    const present = await dataSource.query<
      Array<{ contractorId: string; businessDate: string; shift: string }>
    >(
      `SELECT contractor_id::text AS "contractorId", business_date::text AS "businessDate", shift
         FROM ingest_batches
        WHERE status IN ('accepted', 'needs_review')
          AND ($1::uuid IS NULL OR contractor_id = $1::uuid)
        GROUP BY contractor_id, business_date, shift`,
      [contractorId ?? null]
    )
    const presentKeys = new Set(
      present.map((row) => `${row.contractorId}:${row.businessDate}:${row.shift}`)
    )
    return slots
      .filter(
        ({ businessDate, contractorId: id, shift }) =>
          !presentKeys.has(`${id}:${businessDate}:${shift}`)
      )
      .map(({ businessDate, contractorId: id, shift }) => ({
        businessDate,
        contractorId: id,
        contractorName: contractors.find((contractor) => contractor.id === id)?.name ?? null,
        exceptions: [],
        id: null,
        status: "missing",
        shift,
      }))
  }

  async batch(id: string) {
    const rows = await this.batches({ batchId: id, page: 1, pageSize: 1 })
    const batch = rows.items.find((row) => row.id === id)
    if (batch === undefined) return null
    const postProcess = await (
      await this.connection.getDataSource()
    )
      .getRepository(PostProcessJobEntity)
      .findOneBy({ batchId: id })
    return {
      ...batch,
      postProcess: postProcess
        ? {
            status: postProcess.status,
            attempts: postProcess.attempts,
            nextRunAt: postProcess.nextRunAt,
            completedAt: postProcess.completedAt,
          }
        : null,
    }
  }

  async batchRows(
    id: string,
    page = 1,
    pageSize = 50,
    sort?: string
  ): Promise<Paginated<Record<string, unknown>>> {
    const dataSource = await this.connection.getDataSource()
    page = pageValue(page, 1)
    pageSize = pageSizeValue(pageSize)
    const exists = await dataSource.getRepository(IngestBatchEntity).existsBy({ id })
    if (!exists) throw new NotFoundException({ code: "NOT_FOUND", message: "Batch not found" })
    const countRows = await dataSource.query<Array<{ count: number }>>(
      `SELECT COUNT(*)::int AS count FROM raw_ingest_rows WHERE batch_id = $1`,
      [id]
    )
    const rows = await dataSource.query<Array<Record<string, unknown>>>(
      `SELECT r.id::text AS id, r.row_number AS "rowNumber", r.payload, r.normalized_payload AS "normalizedPayload",
              f.id::text AS "factId", f.unit_type_id::text AS "unitTypeId", f.ts_hour AS "tsHour",
              e.id::text AS "exceptionId", e.code AS "exceptionCode", e.status AS "exceptionStatus"
         FROM raw_ingest_rows r
         LEFT JOIN hourly_facts f ON f.source_raw_row_id = r.id
         LEFT JOIN ingest_exceptions e ON e.raw_row_id = r.id
        WHERE r.batch_id = $1
         ORDER BY ${sortSpec(sort, { rowNumber: "r.row_number" }, { column: "r.row_number", direction: "ASC" }).column} ${sortSpec(sort, { rowNumber: "r.row_number" }, { column: "r.row_number", direction: "ASC" }).direction}
        LIMIT $2 OFFSET $3`,
      [id, pageSize, (page - 1) * pageSize]
    )
    return paginated(rows, page, pageSize, countRows[0]?.count ?? 0)
  }

  async exceptions(
    filters: {
      page?: number
      pageSize?: number
      status?: string
      severity?: string
      contractorId?: string
      sort?: string
    } = {}
  ) {
    const dataSource = await this.connection.getDataSource()
    const page = pageValue(filters.page, 1)
    const pageSize = pageSizeValue(filters.pageSize)
    const query = dataSource
      .getRepository(IngestExceptionEntity)
      .createQueryBuilder("exception")
      .leftJoin(IngestBatchEntity, "batch", "batch.id = exception.batch_id")
      .leftJoin(ContractorEntity, "contractor", "contractor.id = batch.contractor_id")
      .select([
        "exception.id AS id",
        'exception.batch_id AS "batchId"',
        "exception.code AS code",
        "exception.severity AS severity",
        "exception.field AS field",
        'exception.raw_value AS "rawValue"',
        "exception.message AS message",
        "exception.status AS status",
        'exception.created_at AS "createdAt"',
        'contractor.name AS "contractorName"',
      ])
      .orderBy(
        sortSpec(
          filters.sort,
          {
            code: "exception.code",
            createdAt: "exception.created_at",
            severity: "exception.severity",
            status: "exception.status",
          },
          { column: "exception.created_at", direction: "DESC" }
        ).column,
        sortSpec(
          filters.sort,
          {
            code: "exception.code",
            createdAt: "exception.created_at",
            severity: "exception.severity",
            status: "exception.status",
          },
          { column: "exception.created_at", direction: "DESC" }
        ).direction
      )
    if (filters.status) query.andWhere("exception.status = :status", { status: filters.status })
    if (filters.severity)
      query.andWhere("exception.severity = :severity", { severity: filters.severity })
    if (filters.contractorId)
      query.andWhere("batch.contractor_id = :contractorId", { contractorId: filters.contractorId })
    const totalItems = await query.getCount()
    const rows = await query
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getRawMany<Record<string, unknown>>()
    return paginated(
      rows.map((row) => ({ ...row, id: String(row.id), rowNumber: null })),
      page,
      pageSize,
      totalItems
    )
  }

  async aliases(page = 1, pageSize = 50, sort?: string) {
    page = pageValue(page, 1)
    pageSize = pageSizeValue(pageSize)
    const [items, totalItems] = await (
      await this.connection.getDataSource()
    )
      .getRepository(UnitAliasEntity)
      .findAndCount({
        order: {
          [sortSpec(
            sort,
            { normalizedName: "normalizedName", rawName: "rawName" },
            { column: "rawName", direction: "ASC" }
          ).column]: sortSpec(
            sort,
            { normalizedName: "normalizedName", rawName: "rawName" },
            { column: "rawName", direction: "ASC" }
          ).direction,
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
      })
    return paginated(items, page, pageSize, totalItems)
  }

  async profiles(page = 1, pageSize = 50, sort?: string) {
    page = pageValue(page, 1)
    pageSize = pageSizeValue(pageSize)
    const [items, totalItems] = await (
      await this.connection.getDataSource()
    )
      .getRepository(UnitProfileEntity)
      .findAndCount({
        order: {
          [sortSpec(
            sort,
            { code: "code", createdAt: "createdAt" },
            { column: "code", direction: "ASC" }
          ).column]: sortSpec(
            sort,
            { code: "code", createdAt: "createdAt" },
            { column: "code", direction: "ASC" }
          ).direction,
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
      })
    return paginated(items, page, pageSize, totalItems)
  }

  async fuelRanges(page = 1, pageSize = 50, sort?: string, search?: string) {
    page = pageValue(page, 1)
    pageSize = pageSizeValue(pageSize)
    const dataSource = await this.connection.getDataSource()
    const query = dataSource
      .createQueryBuilder()
      .select([
        "r.id AS id",
        'r.unit_type_id AS "unitTypeId"',
        'u.code AS "unitTypeCode"',
        'r.low_l_per_hr AS "lowLPerHr"',
        'r.mid_l_per_hr AS "midLPerHr"',
        'r.high_l_per_hr AS "highLPerHr"',
        'r.effective_from AS "effectiveFrom"',
        'r.effective_to AS "effectiveTo"',
        'r.source_note AS "sourceNote"',
      ])
      .from(SpoFuelRangeEntity, "r")
      .innerJoin(UnitTypeEntity, "u", "u.id = r.unit_type_id")
      .orderBy(
        sortSpec(
          sort,
          { effectiveFrom: "r.effective_from", unitTypeCode: "u.code" },
          { column: "u.code", direction: "ASC" }
        ).column,
        sortSpec(
          sort,
          { effectiveFrom: "r.effective_from", unitTypeCode: "u.code" },
          { column: "u.code", direction: "ASC" }
        ).direction
      )
    if (search?.trim() !== undefined && search.trim() !== "")
      query.andWhere("u.code ILIKE :search", { search: `%${search.trim()}%` })
    const totalItems = await query.getCount()
    const rows = await query
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .getRawMany<Record<string, unknown>>()
    return paginated(
      rows.map((row) => ({ ...row, hasConflict: false })),
      page,
      pageSize,
      totalItems
    )
  }

  async availability(page = 1, pageSize = 50, sort?: string) {
    page = pageValue(page, 1)
    pageSize = pageSizeValue(pageSize)
    const repository = (await this.connection.getDataSource()).getRepository(SpoAvailabilityEntity)
    const ordering = sortSpec(
      sort,
      { activity: "activity", effectiveFrom: "effectiveFrom" },
      { column: "activity", direction: "ASC" }
    )
    const [rows, totalItems] = await repository.findAndCount({
      order: { [ordering.column]: ordering.direction },
      skip: (page - 1) * pageSize,
      take: pageSize,
    })
    return paginated(
      rows.map((row) => ({ ...row, pa: Number(row.pa), ua: Number(row.ua) })),
      page,
      pageSize,
      totalItems
    )
  }

  async productivity(page = 1, pageSize = 50, sort?: string) {
    page = pageValue(page, 1)
    pageSize = pageSizeValue(pageSize)
    const repository = (await this.connection.getDataSource()).getRepository(SpoProductivityEntity)
    const ordering = sortSpec(
      sort,
      { effectiveFrom: "effectiveFrom", unitTypeId: "unitTypeId" },
      { column: "effectiveFrom", direction: "DESC" }
    )
    const [rows, totalItems] = await repository.findAndCount({
      order: { [ordering.column]: ordering.direction },
      skip: (page - 1) * pageSize,
      take: pageSize,
    })
    return paginated(
      rows.map((row) => ({ ...row, bcmPerHour: Number(row.bcmPerHour) })),
      page,
      pageSize,
      totalItems
    )
  }

  async monthlyPlans(contractorId?: string, page = 1, pageSize = 50, sort?: string) {
    const dataSource = await this.connection.getDataSource()
    page = pageValue(page, 1)
    pageSize = pageSizeValue(pageSize)
    const query = dataSource
      .getRepository(MonthlyPlanEntity)
      .createQueryBuilder("plan")
      .leftJoin(ContractorEntity, "contractor", "contractor.id = plan.contractor_id")
      .select([
        "plan.id AS id",
        'plan.contractor_id AS "contractorId"',
        'contractor.name AS "contractorName"',
        "plan.year AS year",
        "plan.month AS month",
        'plan.ob_target_bcm AS "obTargetBcm"',
        'plan.haul_distance_km AS "haulDistanceKm"',
      ])
      .where(contractorId ? "plan.contractor_id = :contractorId" : "1 = 1", { contractorId })
      .orderBy(
        sortSpec(
          sort,
          {
            contractorName: "contractor.name",
            month: "plan.month",
            year: "plan.year",
          },
          { column: "plan.year", direction: "DESC" }
        ).column,
        sortSpec(
          sort,
          {
            contractorName: "contractor.name",
            month: "plan.month",
            year: "plan.year",
          },
          { column: "plan.year", direction: "DESC" }
        ).direction
      )
    const totalItems = await query.getCount()
    const plans = await query
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getRawMany<Record<string, unknown>>()
    const planIds = plans.map((plan) => String(plan.id))
    const units = await dataSource
      .getRepository(MonthlyPlanUnitEntity)
      .createQueryBuilder("unit")
      .innerJoin("unit_types", "type", "type.id = unit.unit_type_id")
      .select([
        'unit.monthly_plan_id AS "monthlyPlanId"',
        'unit.unit_type_id AS "unitTypeId"',
        "type.code AS code",
        'unit.planned_qty AS "plannedQty"',
      ])
      .where("unit.monthly_plan_id IN (:...planIds)", {
        planIds: planIds.length > 0 ? planIds : ["00000000-0000-0000-0000-000000000000"],
      })
      .getRawMany<Record<string, unknown>>()
    return paginated(
      plans.map((plan) => ({
        ...plan,
        obTargetBcm: Number(plan.obTargetBcm),
        haulDistanceKm: Number(plan.haulDistanceKm),
        units: units.filter((unit) => unit.monthlyPlanId === plan.id).map((unit) => unit),
      })),
      page,
      pageSize,
      totalItems
    )
  }

  async monthlyPlan(id: string) {
    const dataSource = await this.connection.getDataSource()
    const plan = await dataSource.getRepository(MonthlyPlanEntity).findOneBy({ id })
    if (plan === null)
      throw new NotFoundException({ code: "NOT_FOUND", message: "Monthly plan not found" })
    const contractor = await dataSource
      .getRepository(ContractorEntity)
      .findOneBy({ id: plan.contractorId })
    if (contractor === null)
      throw new NotFoundException({ code: "NOT_FOUND", message: "Plan contractor not found" })
    return {
      ...plan,
      contractorName: contractor.name,
      haulDistanceKm: Number(plan.haulDistanceKm),
      obTargetBcm: Number(plan.obTargetBcm),
      units: (await this.monthlyPlanUnits(id)).items,
    }
  }

  async monthlyPlanUnits(id: string, page = 1, pageSize = 50, sort?: string) {
    const dataSource = await this.connection.getDataSource()
    page = pageValue(page, 1)
    pageSize = pageSizeValue(pageSize)
    const exists = await dataSource.getRepository(MonthlyPlanEntity).existsBy({ id })
    if (!exists)
      throw new NotFoundException({ code: "NOT_FOUND", message: "Monthly plan not found" })
    const query = dataSource
      .getRepository(MonthlyPlanUnitEntity)
      .createQueryBuilder("unit")
      .innerJoin("unit_types", "type", "type.id = unit.unit_type_id")
      .select([
        "unit.id AS id",
        'unit.monthly_plan_id AS "monthlyPlanId"',
        'unit.unit_type_id AS "unitTypeId"',
        "type.code AS code",
        'unit.planned_qty AS "plannedQty"',
      ])
      .where("unit.monthly_plan_id = :id", { id })
      .orderBy(
        sortSpec(
          sort,
          { code: "type.code", plannedQty: "unit.planned_qty" },
          { column: "type.code", direction: "ASC" }
        ).column,
        sortSpec(
          sort,
          { code: "type.code", plannedQty: "unit.planned_qty" },
          { column: "type.code", direction: "ASC" }
        ).direction
      )
    const totalItems = await query.getCount()
    const rows = await query
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getRawMany()
    return paginated(rows, page, pageSize, totalItems)
  }

  async productionTargets(page = 1, pageSize = 50, sort?: string) {
    page = pageValue(page, 1)
    pageSize = pageSizeValue(pageSize)
    const [rows, totalItems] = await (
      await this.connection.getDataSource()
    )
      .getRepository(ProductionTargetEntity)
      .findAndCount({
        order: {
          [sortSpec(
            sort,
            { effectiveFrom: "effectiveFrom", year: "year" },
            { column: "year", direction: "DESC" }
          ).column]: sortSpec(
            sort,
            { effectiveFrom: "effectiveFrom", year: "year" },
            { column: "year", direction: "DESC" }
          ).direction,
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
      })
    return paginated(
      rows.map((row) => ({ ...row, targetBcm: Number(row.targetBcm) })),
      page,
      pageSize,
      totalItems
    )
  }

  async fuelPrices(page = 1, pageSize = 50, sort?: string) {
    page = pageValue(page, 1)
    pageSize = pageSizeValue(pageSize)
    const [rows, totalItems] = await (
      await this.connection.getDataSource()
    )
      .getRepository(FuelPriceEntity)
      .findAndCount({
        order: {
          [sortSpec(
            sort,
            { effectiveFrom: "effectiveFrom", price: "priceIdrPerLiter" },
            { column: "effectiveFrom", direction: "DESC" }
          ).column]: sortSpec(
            sort,
            { effectiveFrom: "effectiveFrom", price: "priceIdrPerLiter" },
            { column: "effectiveFrom", direction: "DESC" }
          ).direction,
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
      })
    return paginated(
      rows.map((row) => ({ ...row, priceIdrPerLiter: Number(row.priceIdrPerLiter) })),
      page,
      pageSize,
      totalItems
    )
  }

  async settings(page = 1, pageSize = 50, sort?: string) {
    page = pageValue(page, 1)
    pageSize = pageSizeValue(pageSize)
    const [items, totalItems] = await (
      await this.connection.getDataSource()
    )
      .getRepository(AppSettingEntity)
      .findAndCount({
        order: {
          [sortSpec(
            sort,
            { effectiveFrom: "effectiveFrom", key: "key" },
            { column: "key", direction: "ASC" }
          ).column]: sortSpec(
            sort,
            { effectiveFrom: "effectiveFrom", key: "key" },
            { column: "key", direction: "ASC" }
          ).direction,
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
      })
    return paginated(items, page, pageSize, totalItems)
  }

  async users(page = 1, pageSize = 50, sort?: string) {
    page = pageValue(page, 1)
    pageSize = pageSizeValue(pageSize)
    const [items, totalItems] = await (
      await this.connection.getDataSource()
    )
      .getRepository(UserEntity)
      .findAndCount({
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
        },
        order: {
          [sortSpec(
            sort,
            { email: "email", fullName: "fullName", lastLoginAt: "lastLoginAt" },
            { column: "fullName", direction: "ASC" }
          ).column]: sortSpec(
            sort,
            { email: "email", fullName: "fullName", lastLoginAt: "lastLoginAt" },
            { column: "fullName", direction: "ASC" }
          ).direction,
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
      })
    return paginated(items, page, pageSize, totalItems)
  }
}
