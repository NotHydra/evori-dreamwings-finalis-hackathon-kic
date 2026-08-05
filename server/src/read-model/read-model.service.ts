import { Injectable } from "@nestjs/common"

import { DatabaseConnectionService } from "@/database/database-connection.service"
import { AppSettingEntity } from "@/database/entities/app-setting.entity"
import { ContractorEntity } from "@/database/entities/contractor.entity"
import { FuelPriceEntity } from "@/database/entities/fuel-price.entity"
import { IngestBatchEntity } from "@/database/entities/ingest-batch.entity"
import { IngestExceptionEntity } from "@/database/entities/ingest-exception.entity"
import { MonthlyPlanEntity } from "@/database/entities/monthly-plan.entity"
import { MonthlyPlanUnitEntity } from "@/database/entities/monthly-plan-unit.entity"
import { SpoAvailabilityEntity } from "@/database/entities/spo-availability.entity"
import { UnitAliasEntity } from "@/database/entities/unit-alias.entity"
import { UnitProfileEntity } from "@/database/entities/unit-profile.entity"
import { UserEntity } from "@/database/entities/user.entity"

@Injectable()
export class ReadModelService {
  constructor(private readonly connection: DatabaseConnectionService) {}

  async contractors() {
    return (await this.connection.getDataSource()).getRepository(ContractorEntity).find({
      order: { code: "ASC" },
      where: { isActive: true },
    })
  }

  async batches(filters: {
    status?: string
    contractorId?: string
  }): Promise<Record<string, unknown>[]> {
    const dataSource = await this.connection.getDataSource()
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
      .orderBy("batch.started_at", "DESC")
    if (filters.status) query.andWhere("batch.status = :status", { status: filters.status })
    if (filters.contractorId)
      query.andWhere("batch.contractor_id = :contractorId", { contractorId: filters.contractorId })
    const rows = await query.getRawMany<Record<string, unknown>>()
    return Promise.all(
      rows.map(async (row) => ({ ...row, exceptions: await this.batchExceptions(String(row.id)) }))
    )
  }

  async batch(id: string) {
    const rows = await this.batches({})
    return rows.find((row) => row.id === id) ?? null
  }

  async exceptions() {
    const rows = await (
      await this.connection.getDataSource()
    )
      .getRepository(IngestExceptionEntity)
      .find({ order: { createdAt: "DESC" } })
    return rows.map((row) => ({
      ...row,
      id: String(row.id),
      rowNumber: null,
      contractorName: null,
    }))
  }

  async aliases() {
    return (await this.connection.getDataSource()).getRepository(UnitAliasEntity).find({
      order: { rawName: "ASC" },
    })
  }

  async profiles() {
    return (await this.connection.getDataSource()).getRepository(UnitProfileEntity).find({
      order: { code: "ASC" },
    })
  }

  async fuelRanges() {
    const rows = await (
      await this.connection.getDataSource()
    ).query<Array<Record<string, unknown>>>(
      `SELECT r.id, r.unit_type_id AS "unitTypeId", u.code AS "unitTypeCode",
              r.low_l_per_hr AS "lowLPerHr", r.mid_l_per_hr AS "midLPerHr",
              r.high_l_per_hr AS "highLPerHr", r.effective_from AS "effectiveFrom",
              r.effective_to AS "effectiveTo", r.source_note AS "sourceNote"
         FROM spo_fuel_ranges r JOIN unit_types u ON u.id = r.unit_type_id
        ORDER BY u.code, r.effective_from DESC`
    )
    return rows.map((row) => ({ ...row, hasConflict: false }))
  }

  async availability() {
    const rows = await (
      await this.connection.getDataSource()
    )
      .getRepository(SpoAvailabilityEntity)
      .find({ order: { activity: "ASC", effectiveFrom: "DESC" } })
    return rows.map((row) => ({ ...row, pa: Number(row.pa), ua: Number(row.ua) }))
  }

  async monthlyPlans(contractorId?: string) {
    const dataSource = await this.connection.getDataSource()
    const plans = await dataSource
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
      .orderBy("plan.year", "DESC")
      .addOrderBy("plan.month", "DESC")
      .getRawMany<Record<string, unknown>>()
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
      .getRawMany<Record<string, unknown>>()
    return plans.map((plan) => ({
      ...plan,
      obTargetBcm: Number(plan.obTargetBcm),
      haulDistanceKm: Number(plan.haulDistanceKm),
      units: units.filter((unit) => unit.monthlyPlanId === plan.id).map((unit) => unit),
    }))
  }

  async fuelPrices() {
    const rows = await (
      await this.connection.getDataSource()
    )
      .getRepository(FuelPriceEntity)
      .find({ order: { effectiveFrom: "DESC" } })
    return rows.map((row) => ({ ...row, priceIdrPerLiter: Number(row.priceIdrPerLiter) }))
  }

  async settings() {
    return (await this.connection.getDataSource()).getRepository(AppSettingEntity).find({
      order: { key: "ASC", effectiveFrom: "DESC" },
    })
  }

  async users() {
    return (await this.connection.getDataSource()).getRepository(UserEntity).find({
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
      },
      order: { fullName: "ASC" },
    })
  }

  private async batchExceptions(batchId: string) {
    const rows = await (
      await this.connection.getDataSource()
    )
      .getRepository(IngestExceptionEntity)
      .find({ order: { createdAt: "ASC" }, where: { batchId } })
    return rows.map((row) => ({
      ...row,
      id: String(row.id),
      rowNumber: null,
      contractorName: null,
    }))
  }
}
