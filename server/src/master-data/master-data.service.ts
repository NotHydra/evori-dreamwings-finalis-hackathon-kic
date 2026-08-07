import { ConflictException, Injectable, NotFoundException } from "@nestjs/common"
import type { DataSource, EntityManager } from "typeorm"

import { AuditService } from "@/audit/audit.service"
import { DatabaseConnectionService } from "@/database/database-connection.service"
import { Activity } from "@/database/entities/database.enums"
import { UnitAliasEntity } from "@/database/entities/unit-alias.entity"
import { UnitProfileEntity } from "@/database/entities/unit-profile.entity"
import { UnitTypeEntity } from "@/database/entities/unit-type.entity"

import { normalizeUnitName } from "./unit-name-normalizer"

export interface UnitTypeListResponse {
  items: UnitTypeEntity[]
  page: number
  pageSize: number
  totalItems: number
}

export interface AuditContext {
  ip: string | null
  requestId: string
  userAgent: string | null
}

function unitTypeSort(value?: string): { column: string; direction: "ASC" | "DESC" } {
  const parts = value?.split(":") ?? []
  if (parts.length > 2) return { column: "unit.code", direction: "ASC" }
  const [field, direction] = parts
  const columns: Record<string, string> = {
    activity: "unit.activity",
    code: "unit.code",
    displayName: "unit.display_name",
  }
  const column = field === undefined ? undefined : columns[field]
  if (
    column === undefined ||
    (direction !== undefined && direction !== "asc" && direction !== "desc")
  )
    return { column: "unit.code", direction: "ASC" }
  return { column, direction: direction === "desc" ? "DESC" : "ASC" }
}

@Injectable()
export class MasterDataService {
  constructor(
    private readonly connection: DatabaseConnectionService,
    private readonly auditService: AuditService
  ) {}

  async listUnitTypes(
    page: number,
    pageSize: number,
    activity?: Activity,
    search?: string,
    sort?: string
  ): Promise<UnitTypeListResponse> {
    const dataSource = await this.connection.getDataSource()
    const query = dataSource.getRepository(UnitTypeEntity).createQueryBuilder("unit")
    if (activity !== undefined) {
      query.andWhere("unit.activity = :activity", { activity })
    }
    if (search?.trim() !== undefined && search.trim() !== "") {
      query.andWhere("(unit.code ILIKE :search OR unit.display_name ILIKE :search)", {
        search: `%${search.trim()}%`,
      })
    }
    const ordering = unitTypeSort(sort)
    const [items, totalItems] = await query
      .orderBy(ordering.column, ordering.direction)
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount()
    return { items, page, pageSize, totalItems }
  }

  async getUnitType(
    id: string
  ): Promise<UnitTypeEntity & { aliases: UnitAliasEntity[]; profiles: UnitProfileEntity[] }> {
    const dataSource = await this.connection.getDataSource()
    const unit = await dataSource.getRepository(UnitTypeEntity).findOneBy({ id })
    if (unit === null) {
      throw new NotFoundException({ code: "NOT_FOUND", message: "Unit type not found" })
    }
    const [aliases, profiles] = await Promise.all([
      dataSource
        .getRepository(UnitAliasEntity)
        .find({ where: { unitTypeId: id }, order: { rawName: "ASC" } }),
      dataSource
        .getRepository(UnitProfileEntity)
        .find({ where: { unitTypeId: id }, order: { code: "ASC" } }),
    ])
    return { ...unit, aliases, profiles }
  }

  async createUnitType(
    input: {
      activity: Activity
      code: string
      displayName: string
      flowM3PerHr?: number
      itemClass: string
      notes?: string
      payloadBcm?: number
    },
    actorUserId: string,
    context: AuditContext
  ): Promise<UnitTypeEntity> {
    const dataSource = await this.connection.getDataSource()
    return dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(UnitTypeEntity)
      const code = input.code.trim()
      if (await repository.existsBy({ code })) {
        throw new ConflictException({
          code: "UNIT_TYPE_CONFLICT",
          message: "Unit type code already exists",
        })
      }
      await repository.insert({
        activity: input.activity,
        code,
        displayName: input.displayName.trim(),
        flowM3PerHr: input.flowM3PerHr === undefined ? null : String(input.flowM3PerHr),
        isActive: true,
        itemClass: input.itemClass.trim(),
        notes: input.notes?.trim() ?? null,
        payloadBcm: input.payloadBcm === undefined ? null : String(input.payloadBcm),
      })
      const unit = await repository.findOneByOrFail({ code })
      await this.insertAudit(manager, {
        action: "unit_type.create",
        actorUserId,
        afterState: { activity: unit.activity, code: unit.code, unitTypeId: unit.id },
        beforeState: null,
        context,
        entityId: unit.id,
        entityType: "unit_type",
      })
      return unit
    })
  }

  async updateUnitType(
    id: string,
    input: {
      activity?: Activity
      displayName?: string
      flowM3PerHr?: number
      itemClass?: string
      notes?: string
      payloadBcm?: number
    },
    actorUserId: string,
    context: AuditContext
  ): Promise<UnitTypeEntity> {
    const dataSource = await this.connection.getDataSource()
    return dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(UnitTypeEntity)
      const unit = await repository.findOne({ lock: { mode: "pessimistic_write" }, where: { id } })
      if (unit === null) {
        throw new NotFoundException({ code: "NOT_FOUND", message: "Unit type not found" })
      }
      const beforeState = {
        activity: unit.activity,
        displayName: unit.displayName,
        flowM3PerHr: unit.flowM3PerHr,
        itemClass: unit.itemClass,
        notes: unit.notes,
        payloadBcm: unit.payloadBcm,
      }
      await repository.update(id, {
        ...(input.activity === undefined ? {} : { activity: input.activity }),
        ...(input.displayName === undefined ? {} : { displayName: input.displayName.trim() }),
        ...(input.flowM3PerHr === undefined ? {} : { flowM3PerHr: String(input.flowM3PerHr) }),
        ...(input.itemClass === undefined ? {} : { itemClass: input.itemClass.trim() }),
        ...(input.notes === undefined ? {} : { notes: input.notes.trim() }),
        ...(input.payloadBcm === undefined ? {} : { payloadBcm: String(input.payloadBcm) }),
        updatedAt: new Date(),
      })
      const updated = await repository.findOneByOrFail({ id })
      await this.insertAudit(manager, {
        action: "unit_type.update",
        actorUserId,
        afterState: { ...updated, id: updated.id },
        beforeState,
        context,
        entityId: id,
        entityType: "unit_type",
      })
      return updated
    })
  }

  async listAliases(unitTypeId: string): Promise<UnitAliasEntity[]> {
    const dataSource = await this.connection.getDataSource()
    await this.requireUnitType(dataSource, unitTypeId)
    return dataSource.getRepository(UnitAliasEntity).find({
      order: { rawName: "ASC" },
      where: { unitTypeId },
    })
  }

  async createAlias(
    unitTypeId: string,
    rawName: string,
    actorUserId: string,
    context: AuditContext
  ): Promise<UnitAliasEntity> {
    const dataSource = await this.connection.getDataSource()
    return dataSource.transaction(async (manager) => {
      const unit = await manager.getRepository(UnitTypeEntity).findOneBy({ id: unitTypeId })
      if (unit === null) {
        throw new NotFoundException({ code: "NOT_FOUND", message: "Unit type not found" })
      }
      const normalizedName = normalizeUnitName(rawName)
      const existing = await manager.getRepository(UnitAliasEntity).findOneBy({ normalizedName })
      if (existing !== null) {
        if (existing.unitTypeId === unitTypeId) {
          return existing
        }
        throw new ConflictException({
          code: "ALIAS_CONFLICT",
          message: "Normalized alias already maps to another unit type",
          details: { normalizedName },
        })
      }
      const alias = await manager.getRepository(UnitAliasEntity).save({
        createdBy: actorUserId,
        normalizedName,
        rawName,
        unitTypeId,
      })
      await this.insertAudit(manager, {
        action: "alias.create",
        actorUserId,
        afterState: { aliasId: alias.id, normalizedName, unitTypeId },
        beforeState: null,
        context,
        entityId: alias.id,
        entityType: "unit_alias",
      })
      return alias
    })
  }

  async deleteAlias(id: string, actorUserId: string, context: AuditContext): Promise<void> {
    const dataSource = await this.connection.getDataSource()
    await dataSource.transaction(async (manager) => {
      const alias = await manager.getRepository(UnitAliasEntity).findOne({
        lock: { mode: "pessimistic_write" },
        where: { id },
      })
      if (alias === null) {
        throw new NotFoundException({ code: "NOT_FOUND", message: "Alias not found" })
      }
      await manager.getRepository(UnitAliasEntity).delete(id)
      await this.insertAudit(manager, {
        action: "alias.delete",
        actorUserId,
        afterState: null,
        beforeState: { normalizedName: alias.normalizedName, unitTypeId: alias.unitTypeId },
        context,
        entityId: id,
        entityType: "unit_alias",
      })
    })
  }

  async listProfiles(unitTypeId: string): Promise<UnitProfileEntity[]> {
    const dataSource = await this.connection.getDataSource()
    await this.requireUnitType(dataSource, unitTypeId)
    return dataSource
      .getRepository(UnitProfileEntity)
      .find({ order: { code: "ASC" }, where: { unitTypeId } })
  }

  async createProfile(
    unitTypeId: string,
    input: { code: string; flowM3PerHr?: number; notes?: string; pa?: number; ua?: number },
    actorUserId: string,
    context: AuditContext
  ): Promise<UnitProfileEntity> {
    const dataSource = await this.connection.getDataSource()
    return dataSource.transaction(async (manager) => {
      await this.requireUnitType(dataSource, unitTypeId, manager)
      const profiles = manager.getRepository(UnitProfileEntity)
      await profiles.insert({
        code: input.code.trim(),
        flowM3PerHr: input.flowM3PerHr === undefined ? null : String(input.flowM3PerHr),
        notes: input.notes?.trim() ?? null,
        pa: input.pa === undefined ? null : String(input.pa),
        ua: input.ua === undefined ? null : String(input.ua),
        unitTypeId,
      })
      const profile = await profiles.findOneByOrFail({ code: input.code.trim(), unitTypeId })
      await this.insertAudit(manager, {
        action: "profile.create",
        actorUserId,
        afterState: { code: profile.code, profileId: profile.id, unitTypeId },
        beforeState: null,
        context,
        entityId: profile.id,
        entityType: "unit_profile",
      })
      return profile
    })
  }

  private async requireUnitType(
    dataSource: DataSource,
    id: string,
    manager?: EntityManager
  ): Promise<UnitTypeEntity> {
    const repository = (manager ?? dataSource).getRepository(UnitTypeEntity)
    const unit = await repository.findOneBy({ id })
    if (unit === null) {
      throw new NotFoundException({ code: "NOT_FOUND", message: "Unit type not found" })
    }
    return unit
  }

  private async insertAudit(
    manager: EntityManager,
    event: Parameters<AuditService["record"]>[1]
  ): Promise<void> {
    await this.auditService.record(manager, event)
  }
}
