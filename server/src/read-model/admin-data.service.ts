import { randomUUID } from "node:crypto"

import { ConflictException, Injectable, NotFoundException } from "@nestjs/common"
import type { EntityManager } from "typeorm"

import { AuditService } from "@/audit/audit.service"
import { AuthCryptoService } from "@/auth/auth-crypto.service"
import { DatabaseConnectionService } from "@/database/database-connection.service"
import { AppSettingEntity } from "@/database/entities/app-setting.entity"
import { AuditEventEntity } from "@/database/entities/audit-event.entity"
import { ContractorEntity } from "@/database/entities/contractor.entity"
import { ReviewStatus } from "@/database/entities/database.enums"
import { FuelPriceEntity } from "@/database/entities/fuel-price.entity"
import { IngestExceptionEntity } from "@/database/entities/ingest-exception.entity"
import { MonthlyPlanEntity } from "@/database/entities/monthly-plan.entity"
import { MonthlyPlanUnitEntity } from "@/database/entities/monthly-plan-unit.entity"
import { ProductionTargetEntity } from "@/database/entities/production-target.entity"
import { SpoAvailabilityEntity } from "@/database/entities/spo-availability.entity"
import { SpoFuelRangeEntity } from "@/database/entities/spo-fuel-range.entity"
import { SpoProductivityEntity } from "@/database/entities/spo-productivity.entity"
import { UnitTypeEntity } from "@/database/entities/unit-type.entity"
import { UserEntity } from "@/database/entities/user.entity"

import type { AuditContext } from "../master-data/master-data.service"
import type {
  AvailabilityInputDto,
  ContractorInputDto,
  ContractorUpdateDto,
  ExceptionDecisionDto,
  ExportAuditInputDto,
  FuelPriceInputDto,
  FuelRangeInputDto,
  MonthlyPlanInputDto,
  PlanUnitInputDto,
  ProductionTargetInputDto,
  ProductivityInputDto,
  SettingInputDto,
  UserInputDto,
  UserUpdateDto,
} from "./admin-data.dto"

function auditSort(value?: string): { column: string; direction: "ASC" | "DESC" } {
  const parts = value?.split(":") ?? []
  if (parts.length > 2) return { column: "event.occurred_at", direction: "DESC" }
  const [field, direction] = parts
  const columns: Record<string, string> = {
    action: "event.action",
    occurredAt: "event.occurred_at",
    entityType: "event.entity_type",
  }
  const column = field === undefined ? undefined : columns[field]
  if (
    column === undefined ||
    (direction !== undefined && direction !== "asc" && direction !== "desc")
  )
    return { column: "event.occurred_at", direction: "DESC" }
  return { column, direction: direction === "desc" ? "DESC" : "ASC" }
}

@Injectable()
export class AdminDataService {
  constructor(
    private readonly connection: DatabaseConnectionService,
    private readonly crypto: AuthCryptoService,
    private readonly auditService: AuditService
  ) {}

  async createContractor(input: ContractorInputDto, actor: string, context: AuditContext) {
    return this.transaction(async (manager) => {
      const code = input.code.trim().toUpperCase()
      if (await manager.getRepository(ContractorEntity).existsBy({ code })) {
        throw new ConflictException({ code: "CONTRACTOR_CONFLICT", message: "Contractor exists" })
      }
      const contractor = await manager.getRepository(ContractorEntity).save({
        code,
        isActive: input.isActive ?? true,
        name: input.name.trim(),
      })
      await this.audit(
        manager,
        "contractor.create",
        "contractor",
        contractor.id,
        null,
        contractor,
        actor,
        context
      )
      return contractor
    })
  }

  async updateContractor(
    id: string,
    input: ContractorUpdateDto,
    actor: string,
    context: AuditContext
  ) {
    return this.transaction(async (manager) => {
      const repository = manager.getRepository(ContractorEntity)
      const current = await repository.findOneBy({ id })
      if (current === null)
        throw new NotFoundException({ code: "NOT_FOUND", message: "Contractor not found" })
      const before = { name: current.name, isActive: current.isActive }
      await repository.update(id, {
        ...(input.name === undefined ? {} : { name: input.name.trim() }),
        ...(input.isActive === undefined ? {} : { isActive: input.isActive }),
        updatedAt: new Date(),
      })
      const updated = await repository.findOneByOrFail({ id })
      await this.audit(
        manager,
        "contractor.update",
        "contractor",
        id,
        before,
        updated,
        actor,
        context
      )
      return updated
    })
  }

  async putFuelRange(input: FuelRangeInputDto, actor: string, context: AuditContext) {
    return this.transaction(async (manager) => {
      const unit = await this.requireUnit(manager, input.unitTypeId)
      const row = await manager.getRepository(SpoFuelRangeEntity).save({
        createdBy: actor,
        effectiveFrom: input.effectiveFrom,
        effectiveTo: null,
        highLitersPerHour: String(input.highLPerHr),
        lowLitersPerHour: String(input.lowLPerHr),
        midLitersPerHour: String(input.midLPerHr),
        sourceNote: input.sourceNote?.trim() ?? null,
        unitTypeId: input.unitTypeId,
      })
      await this.audit(
        manager,
        "spo.fuel_range.update",
        "spo_fuel_range",
        row.id,
        null,
        row,
        actor,
        context
      )
      return {
        ...row,
        unitTypeCode: unit.code,
        lowLPerHr: Number(row.lowLitersPerHour),
        midLPerHr: Number(row.midLitersPerHour),
        highLPerHr: Number(row.highLitersPerHour),
        hasConflict: false,
      }
    })
  }

  async putAvailability(input: AvailabilityInputDto, actor: string, context: AuditContext) {
    return this.transaction(async (manager) => {
      const row = await manager.getRepository(SpoAvailabilityEntity).save({
        activity: input.activity,
        createdBy: actor,
        effectiveFrom: input.effectiveFrom,
        effectiveTo: null,
        pa: String(input.pa),
        ua: String(input.ua),
      })
      await this.audit(
        manager,
        "spo.availability.update",
        "spo_availability",
        row.id,
        null,
        row,
        actor,
        context
      )
      return { ...row, pa: Number(row.pa), ua: Number(row.ua) }
    })
  }

  async putProductivity(input: ProductivityInputDto, actor: string, context: AuditContext) {
    return this.transaction(async (manager) => {
      await this.requireUnit(manager, input.unitTypeId)
      const row = await manager.getRepository(SpoProductivityEntity).save({
        bcmPerHour: String(input.bcmPerHour),
        createdBy: actor,
        effectiveFrom: input.effectiveFrom,
        effectiveTo: null,
        unitTypeId: input.unitTypeId,
      })
      await this.audit(
        manager,
        "spo.productivity.update",
        "spo_productivity",
        row.id,
        null,
        row,
        actor,
        context
      )
      return { ...row, bcmPerHour: Number(row.bcmPerHour) }
    })
  }

  async createPlan(input: MonthlyPlanInputDto, actor: string, context: AuditContext) {
    return this.transaction(async (manager) => {
      await this.requireContractor(manager, input.contractorId)
      const plans = manager.getRepository(MonthlyPlanEntity)
      const existing = await plans.findOneBy({
        contractorId: input.contractorId,
        month: input.month,
        year: input.year,
      })
      if (existing !== null)
        throw new ConflictException({ code: "PLAN_CONFLICT", message: "Monthly plan exists" })
      const plan = await plans.save({
        contractorId: input.contractorId,
        createdBy: actor,
        haulDistanceKm: String(input.haulDistanceKm),
        month: input.month,
        obTargetBcm: String(input.obTargetBcm),
        updatedAt: new Date(),
        year: input.year,
      })
      if (input.units !== undefined)
        await this.replacePlanUnitsInTransaction(manager, plan.id, input.units)
      await this.audit(manager, "plan.create", "monthly_plan", plan.id, null, plan, actor, context)
      return this.plan(manager, plan.id)
    })
  }

  async updatePlan(
    id: string,
    input: Partial<MonthlyPlanInputDto>,
    actor: string,
    context: AuditContext
  ) {
    return this.transaction(async (manager) => {
      const repository = manager.getRepository(MonthlyPlanEntity)
      const current = await repository.findOneBy({ id })
      if (current === null)
        throw new NotFoundException({ code: "NOT_FOUND", message: "Monthly plan not found" })
      const before = { ...current }
      await repository.update(id, {
        ...(input.contractorId === undefined ? {} : { contractorId: input.contractorId }),
        ...(input.haulDistanceKm === undefined
          ? {}
          : { haulDistanceKm: String(input.haulDistanceKm) }),
        ...(input.month === undefined ? {} : { month: input.month }),
        ...(input.obTargetBcm === undefined ? {} : { obTargetBcm: String(input.obTargetBcm) }),
        ...(input.year === undefined ? {} : { year: input.year }),
        updatedAt: new Date(),
      })
      if (input.units !== undefined)
        await this.replacePlanUnitsInTransaction(manager, id, input.units)
      const updated = await this.plan(manager, id)
      await this.audit(manager, "plan.update", "monthly_plan", id, before, updated, actor, context)
      return updated
    })
  }

  async replacePlanUnits(
    id: string,
    units: PlanUnitInputDto[],
    actor: string,
    context: AuditContext
  ) {
    return this.transaction(async (manager) => {
      await this.requirePlan(manager, id)
      await this.replacePlanUnitsInTransaction(manager, id, units)
      const updated = await manager
        .getRepository(MonthlyPlanUnitEntity)
        .findBy({ monthlyPlanId: id })
      await this.audit(
        manager,
        "plan.units.update",
        "monthly_plan",
        id,
        null,
        updated,
        actor,
        context
      )
      return updated
    })
  }

  async putTarget(input: ProductionTargetInputDto, actor: string, context: AuditContext) {
    return this.transaction(async (manager) => {
      const existing = await manager
        .getRepository(ProductionTargetEntity)
        .findOneBy({ year: input.year })
      const repository = manager.getRepository(ProductionTargetEntity)
      const row =
        existing === null
          ? await repository.save({
              createdBy: actor,
              targetBcm: String(input.targetBcm),
              year: input.year,
            })
          : await repository.save({
              ...existing,
              createdBy: actor,
              targetBcm: String(input.targetBcm),
            })
      await this.audit(
        manager,
        "target.update",
        "production_target",
        row.id,
        existing,
        row,
        actor,
        context
      )
      return { ...row, targetBcm: Number(row.targetBcm) }
    })
  }

  async addFuelPrice(input: FuelPriceInputDto, actor: string, context: AuditContext) {
    return this.transaction(async (manager) => {
      if (input.contractorId !== undefined)
        await this.requireContractor(manager, input.contractorId)
      const row = await manager.getRepository(FuelPriceEntity).save({
        contractorId: input.contractorId ?? null,
        createdBy: actor,
        effectiveFrom: input.effectiveFrom,
        effectiveTo: null,
        priceIdrPerLiter: String(input.priceIdrPerLiter),
        sourceNote: input.sourceNote?.trim() ?? null,
      })
      await this.audit(
        manager,
        "fuel_price.create",
        "fuel_price",
        row.id,
        null,
        row,
        actor,
        context
      )
      return { ...row, priceIdrPerLiter: Number(row.priceIdrPerLiter) }
    })
  }

  async putSetting(input: SettingInputDto, actor: string, context: AuditContext) {
    return this.transaction(async (manager) => {
      const row = await manager.getRepository(AppSettingEntity).save({
        effectiveFrom: input.effectiveFrom ?? new Date().toISOString().slice(0, 10),
        effectiveTo: null,
        key: input.key.trim(),
        sourceNote: input.sourceNote?.trim() ?? null,
        updatedBy: actor,
        value: input.value,
      })
      await this.audit(manager, "settings.update", "app_setting", row.id, null, row, actor, context)
      return row
    })
  }

  async createUser(input: UserInputDto, actor: string, context: AuditContext) {
    return this.transaction(async (manager) => {
      const repository = manager.getRepository(UserEntity)
      const email = input.email.trim().toLowerCase()
      if (await repository.existsBy({ email }))
        throw new ConflictException({ code: "USER_CONFLICT", message: "User exists" })
      const user = await repository.save({
        email,
        fullName: input.fullName.trim(),
        isActive: true,
        lastLoginAt: null,
        passwordHash: await this.crypto.hashPassword(input.password),
        role: input.role,
      })
      await this.audit(
        manager,
        "user.create",
        "user",
        user.id,
        null,
        { email, fullName: user.fullName, role: user.role },
        actor,
        context
      )
      return this.safeUser(user)
    })
  }

  async updateUser(id: string, input: UserUpdateDto, actor: string, context: AuditContext) {
    return this.transaction(async (manager) => {
      const repository = manager.getRepository(UserEntity)
      const current = await repository.findOneBy({ id })
      if (current === null)
        throw new NotFoundException({ code: "NOT_FOUND", message: "User not found" })
      const before = this.safeUser(current)
      await repository.update(id, {
        ...(input.email === undefined ? {} : { email: input.email.trim().toLowerCase() }),
        ...(input.fullName === undefined ? {} : { fullName: input.fullName.trim() }),
        ...(input.isActive === undefined ? {} : { isActive: input.isActive }),
        ...(input.password === undefined
          ? {}
          : { passwordHash: await this.crypto.hashPassword(input.password) }),
        ...(input.role === undefined ? {} : { role: input.role }),
        updatedAt: new Date(),
      })
      const updated = await repository.findOneByOrFail({ id })
      await this.audit(
        manager,
        "user.update",
        "user",
        id,
        before,
        this.safeUser(updated),
        actor,
        context
      )
      return this.safeUser(updated)
    })
  }

  async decideException(
    id: string,
    input: ExceptionDecisionDto,
    actor: string,
    context: AuditContext
  ) {
    return this.transaction(async (manager) => {
      const repository = manager.getRepository(IngestExceptionEntity)
      const current = await repository.findOneBy({ id })
      if (current === null)
        throw new NotFoundException({ code: "NOT_FOUND", message: "Exception not found" })
      const status = input.decision === "dismiss" ? ReviewStatus.Dismissed : ReviewStatus.Resolved
      await repository.update(id, {
        resolvedAt: new Date(),
        resolvedBy: actor,
        status,
      })
      const updated = await repository.findOneByOrFail({ id })
      await this.audit(
        manager,
        `exception.${input.decision}`,
        "ingest_exception",
        id,
        { status: current.status },
        { status },
        actor,
        context
      )
      return updated
    })
  }

  async auditEvents(query: {
    page: number
    pageSize: number
    entityType?: string
    entityId?: string
    actorUserId?: string
    from?: string
    to?: string
    sort?: string
  }) {
    const dataSource = await this.connection.getDataSource()
    const builder = dataSource.getRepository(AuditEventEntity).createQueryBuilder("event")
    if (query.entityType)
      builder.andWhere("event.entity_type = :entityType", { entityType: query.entityType })
    if (query.entityId)
      builder.andWhere("event.entity_id = :entityId", { entityId: query.entityId })
    if (query.actorUserId)
      builder.andWhere("event.actor_user_id = :actorUserId", { actorUserId: query.actorUserId })
    if (query.from) builder.andWhere("event.occurred_at >= :from", { from: query.from })
    if (query.to)
      builder.andWhere("event.occurred_at < (:to::date + interval '1 day')", { to: query.to })
    const ordering = auditSort(query.sort)
    const [items, totalItems] = await builder
      .orderBy(ordering.column, ordering.direction)
      .skip((query.page - 1) * query.pageSize)
      .take(query.pageSize)
      .getManyAndCount()
    return { items, page: query.page, pageSize: query.pageSize, totalItems }
  }

  async recordExport(input: ExportAuditInputDto, actor: string, context: AuditContext) {
    await this.auditService.record(await this.connection.getDataSource(), {
      action: "export.generate",
      actorUserId: actor,
      afterState: input,
      beforeState: null,
      context,
      entityId: randomUUID(),
      entityType: "export",
    })
    return { recorded: true }
  }

  private async replacePlanUnitsInTransaction(
    manager: EntityManager,
    planId: string,
    units: PlanUnitInputDto[]
  ) {
    await this.requirePlan(manager, planId)
    const unitIds = units.map((unit) => unit.unitTypeId)
    if (new Set(unitIds).size !== unitIds.length)
      throw new ConflictException({ code: "PLAN_UNIT_CONFLICT", message: "Duplicate unit type" })
    for (const unit of units) await this.requireUnit(manager, unit.unitTypeId)
    const repository = manager.getRepository(MonthlyPlanUnitEntity)
    await repository.delete({ monthlyPlanId: planId })
    if (units.length > 0)
      await repository.insert(
        units.map((unit) => ({
          monthlyPlanId: planId,
          plannedQty: unit.plannedQty,
          unitTypeId: unit.unitTypeId,
        }))
      )
  }

  private async plan(manager: EntityManager, id: string) {
    const plan = await manager.getRepository(MonthlyPlanEntity).findOneBy({ id })
    if (plan === null)
      throw new NotFoundException({ code: "NOT_FOUND", message: "Monthly plan not found" })
    const contractor = await manager
      .getRepository(ContractorEntity)
      .findOneBy({ id: plan.contractorId })
    if (contractor === null)
      throw new NotFoundException({ code: "NOT_FOUND", message: "Plan contractor not found" })
    const units = await manager
      .getRepository(MonthlyPlanUnitEntity)
      .createQueryBuilder("unit")
      .innerJoin(UnitTypeEntity, "type", "type.id = unit.unit_type_id")
      .select([
        "unit.id AS id",
        'unit.monthly_plan_id AS "monthlyPlanId"',
        'unit.unit_type_id AS "unitTypeId"',
        "type.code AS code",
        'unit.planned_qty AS "plannedQty"',
      ])
      .where("unit.monthly_plan_id = :id", { id })
      .getRawMany<Record<string, unknown>>()
    return {
      ...plan,
      contractorName: contractor.name,
      haulDistanceKm: Number(plan.haulDistanceKm),
      obTargetBcm: Number(plan.obTargetBcm),
      units,
    }
  }

  private async requirePlan(manager: EntityManager, id: string) {
    const plan = await manager.getRepository(MonthlyPlanEntity).findOneBy({ id })
    if (plan === null)
      throw new NotFoundException({ code: "NOT_FOUND", message: "Monthly plan not found" })
    return plan
  }

  private async requireUnit(manager: EntityManager, id: string) {
    const unit = await manager.getRepository(UnitTypeEntity).findOneBy({ id, isActive: true })
    if (unit === null)
      throw new NotFoundException({ code: "NOT_FOUND", message: "Unit type not found" })
    return unit
  }

  private async requireContractor(manager: EntityManager, id: string) {
    const contractor = await manager.getRepository(ContractorEntity).findOneBy({ id })
    if (contractor === null)
      throw new NotFoundException({ code: "NOT_FOUND", message: "Contractor not found" })
    return contractor
  }

  private safeUser(user: UserEntity) {
    return {
      createdAt: user.createdAt,
      email: user.email,
      fullName: user.fullName,
      id: user.id,
      isActive: user.isActive,
      lastLoginAt: user.lastLoginAt,
      role: user.role,
    }
  }

  private async transaction<T>(callback: (manager: EntityManager) => Promise<T>): Promise<T> {
    return (await this.connection.getDataSource()).transaction(callback)
  }

  private async audit(
    manager: EntityManager,
    action: string,
    entityType: string,
    entityId: string,
    before: unknown,
    after: unknown,
    actor: string,
    context: AuditContext
  ) {
    await this.auditService.record(manager, {
      action,
      actorUserId: actor,
      afterState: after,
      beforeState: before,
      context,
      entityId,
      entityType,
    })
  }
}
