import { ConflictException, Injectable, NotFoundException } from "@nestjs/common"
import type { EntityManager } from "typeorm"

import { AuditService } from "@/audit/audit.service"
import { CalculationService } from "@/calculation/calculation.service"
import { DatabaseConnectionService } from "@/database/database-connection.service"
import { PeriodType, ReviewStatus } from "@/database/entities/database.enums"
import { ReviewItemEntity } from "@/database/entities/review-item.entity"
import { UnitAliasEntity } from "@/database/entities/unit-alias.entity"
import { UnitProfileEntity } from "@/database/entities/unit-profile.entity"
import { UnitTypeEntity } from "@/database/entities/unit-type.entity"

import { type ResolveReviewItemDto, ReviewDecision } from "./dto/resolve-review-item.dto"
import type { AuditContext } from "./master-data.service"
import { type ReplayResult, ReplayService } from "./replay.service"
import { normalizeUnitName } from "./unit-name-normalizer"

export interface ReviewListResponse {
  items: ReviewItemEntity[]
  page: number
  pageSize: number
  totalItems: number
}

export interface BulkReviewResult {
  itemsResolved: number
  replay: ReplayResult
}

function reviewSort(value?: string): { column: string; direction: "ASC" | "DESC" } {
  const parts = value?.split(":") ?? []
  if (parts.length > 2) return { column: "createdAt", direction: "DESC" }
  const [field, direction] = parts
  const columns: Record<string, string> = {
    createdAt: "createdAt",
    rawName: "rawName",
    status: "status",
  }
  const column = field === undefined ? undefined : columns[field]
  if (
    column === undefined ||
    (direction !== undefined && direction !== "asc" && direction !== "desc")
  )
    return { column: "createdAt", direction: "DESC" }
  return { column, direction: direction === "desc" ? "DESC" : "ASC" }
}

@Injectable()
export class ReviewService {
  constructor(
    private readonly connection: DatabaseConnectionService,
    private readonly replay: ReplayService,
    private readonly calculation: CalculationService,
    private readonly auditService: AuditService
  ) {}

  async list(
    page: number,
    pageSize: number,
    status: ReviewStatus,
    sort?: string
  ): Promise<ReviewListResponse> {
    const dataSource = await this.connection.getDataSource()
    const ordering = reviewSort(sort)
    const [items, totalItems] = await dataSource.getRepository(ReviewItemEntity).findAndCount({
      order: { [ordering.column]: ordering.direction },
      skip: (page - 1) * pageSize,
      take: pageSize,
      where: { status },
    })
    const itemIds = items.map((item) => item.id)
    const contextRows =
      itemIds.length === 0
        ? []
        : await dataSource.query<
            Array<{ reviewItemId: string; contractors: string[]; qtyAtStake: string | null }>
          >(
            `SELECT ri.id::text AS "reviewItemId",
                    COALESCE(array_agg(DISTINCT c.name) FILTER (WHERE c.name IS NOT NULL), '{}') AS contractors,
                    MAX(NULLIF(COALESCE(rr.payload->>'qtyUnits', rr.payload->>'qty_units'), '')::numeric)::text AS "qtyAtStake"
               FROM review_items ri
               LEFT JOIN ingest_exceptions e ON e.id = ri.exception_id
               LEFT JOIN ingest_batches b ON b.id = e.batch_id
               LEFT JOIN contractors c ON c.id = b.contractor_id
               LEFT JOIN raw_ingest_rows rr ON rr.id = e.raw_row_id
              WHERE ri.id = ANY($1::uuid[])
              GROUP BY ri.id`,
            [itemIds]
          )
    const contextById = new Map(contextRows.map((row) => [row.reviewItemId, row]))
    return {
      items: items.map((item) => {
        const context = contextById.get(item.id)
        return {
          ...item,
          contractors: context?.contractors ?? [],
          qtyAtStake:
            context?.qtyAtStake === null || context?.qtyAtStake === undefined
              ? null
              : Number(context.qtyAtStake),
        }
      }),
      page,
      pageSize,
      totalItems,
    }
  }

  async resolve(
    id: string,
    input: ResolveReviewItemDto,
    actorUserId: string,
    context: AuditContext
  ): Promise<ReplayResult> {
    const dataSource = await this.connection.getDataSource()
    const result = await dataSource.transaction(async (manager) => {
      const item = await manager.getRepository(ReviewItemEntity).findOne({
        lock: { mode: "pessimistic_write" },
        where: { id },
      })
      if (item === null) {
        throw new NotFoundException({ code: "NOT_FOUND", message: "Review item not found" })
      }
      if (item.status !== ReviewStatus.Pending) {
        return { batchesTouched: 0, factsCreated: 0, frResultsRecomputed: 0, rowsReplayed: 0 }
      }

      let decidedUnitTypeId: string | null = null
      if (input.decision === ReviewDecision.Merge || input.decision === ReviewDecision.Split) {
        decidedUnitTypeId = input.unitTypeId ?? null
        if (decidedUnitTypeId === null) {
          throw new ConflictException({
            code: "VALIDATION_ERROR",
            message: "unitTypeId is required",
          })
        }
        await this.requireActiveUnit(manager, decidedUnitTypeId)
      }
      if (input.decision === ReviewDecision.Create) {
        if (input.newUnitType === undefined) {
          throw new ConflictException({
            code: "VALIDATION_ERROR",
            message: "newUnitType is required",
          })
        }
        const units = manager.getRepository(UnitTypeEntity)
        if (await units.existsBy({ code: input.newUnitType.code.trim() })) {
          throw new ConflictException({
            code: "UNIT_TYPE_CONFLICT",
            message: "Unit type code already exists",
          })
        }
        await units.insert({
          activity: input.newUnitType.activity,
          code: input.newUnitType.code.trim(),
          displayName: input.newUnitType.displayName.trim(),
          flowM3PerHr:
            input.newUnitType.flowM3PerHr === undefined
              ? null
              : String(input.newUnitType.flowM3PerHr),
          isActive: true,
          itemClass: input.newUnitType.itemClass.trim(),
          notes: "Created from alias review",
          payloadBcm: null,
        })
        const created = await units.findOneByOrFail({ code: input.newUnitType.code.trim() })
        decidedUnitTypeId = created.id
        await this.insertAudit(manager, {
          action: "unit_type.create",
          actorUserId,
          afterState: { code: created.code, unitTypeId: created.id },
          beforeState: null,
          context,
          entityId: created.id,
          entityType: "unit_type",
        })
      }
      if (input.decision === ReviewDecision.Split) {
        if (input.profile === undefined || decidedUnitTypeId === null) {
          throw new ConflictException({ code: "VALIDATION_ERROR", message: "profile is required" })
        }
        const profiles = manager.getRepository(UnitProfileEntity)
        await profiles.insert({
          code: input.profile.code.trim(),
          flowM3PerHr:
            input.profile.flowM3PerHr === undefined ? null : String(input.profile.flowM3PerHr),
          notes: "Created from alias review split",
          pa: input.profile.pa === undefined ? null : String(input.profile.pa),
          ua: input.profile.ua === undefined ? null : String(input.profile.ua),
          unitTypeId: decidedUnitTypeId,
        })
        const profile = await profiles.findOneByOrFail({
          code: input.profile.code.trim(),
          unitTypeId: decidedUnitTypeId,
        })
        await this.insertAudit(manager, {
          action: "profile.create",
          actorUserId,
          afterState: { profileId: profile.id, unitTypeId: decidedUnitTypeId },
          beforeState: null,
          context,
          entityId: profile.id,
          entityType: "unit_profile",
        })
      }

      if (decidedUnitTypeId !== null && input.decision !== ReviewDecision.Dismiss) {
        const normalizedName = normalizeUnitName(item.rawName)
        const existing = await manager.getRepository(UnitAliasEntity).findOneBy({ normalizedName })
        if (existing !== null && existing.unitTypeId !== decidedUnitTypeId) {
          throw new ConflictException({
            code: "ALIAS_CONFLICT",
            message: "Alias already maps elsewhere",
          })
        }
        if (existing === null) {
          await manager.getRepository(UnitAliasEntity).insert({
            createdBy: actorUserId,
            normalizedName,
            rawName: item.rawName,
            unitTypeId: decidedUnitTypeId,
          })
        }
      }

      const nextStatus =
        input.decision === ReviewDecision.Dismiss ? ReviewStatus.Dismissed : ReviewStatus.Resolved
      await manager.getRepository(ReviewItemEntity).update(id, {
        decidedBy: actorUserId,
        decidedAt: new Date(),
        decidedUnitTypeId,
        decision: input.decision,
        status: nextStatus,
      })
      await this.insertAudit(manager, {
        action: `alias.${input.decision}`,
        actorUserId,
        afterState: { decision: input.decision, decidedUnitTypeId, reviewItemId: id },
        beforeState: { status: ReviewStatus.Pending },
        context,
        entityId: id,
        entityType: "review_item",
      })
      if (input.decision === ReviewDecision.Dismiss || decidedUnitTypeId === null) {
        return { batchesTouched: 0, factsCreated: 0, frResultsRecomputed: 0, rowsReplayed: 0 }
      }
      const replay = await this.replay.replay(
        manager,
        item.normalizedName,
        decidedUnitTypeId,
        actorUserId
      )
      if (replay.rowsReplayed > 0) {
        await manager.query(
          `INSERT INTO notifications (user_id, type, severity, title, body, entity_type, entity_id)
           SELECT id, 'row.replay.completed', 'info', 'Replay selesai', $1, 'review_item', $2
             FROM users
            WHERE is_active = true AND (role = 'admin' OR id = $3::uuid)`,
          [
            `${String(replay.rowsReplayed)} row berhasil direplay setelah keputusan alias.`,
            id,
            actorUserId,
          ]
        )
      }
      return replay
    })
    for (const period of result.recomputationPeriods ?? []) {
      await this.calculation.refreshRollups(period.contractorId, period.businessDate)
      const snapshot = await this.calculation.recompute({
        contractorId: period.contractorId,
        from: `${period.businessDate.slice(0, 7)}-01`,
        periodType: PeriodType.Month,
        to: period.businessDate,
      })
      result.frResultsRecomputed += snapshot.results.length
    }
    delete result.recomputationPeriods
    return result
  }

  async bulkResolve(
    itemIds: string[],
    input: ResolveReviewItemDto,
    actorUserId: string,
    context: AuditContext
  ): Promise<BulkReviewResult> {
    const replay: ReplayResult = {
      batchesTouched: 0,
      factsCreated: 0,
      frResultsRecomputed: 0,
      rowsReplayed: 0,
    }
    let itemsResolved = 0
    for (const id of itemIds) {
      const result = await this.resolve(id, input, actorUserId, context)
      replay.batchesTouched += result.batchesTouched
      replay.factsCreated += result.factsCreated
      replay.frResultsRecomputed += result.frResultsRecomputed
      replay.rowsReplayed += result.rowsReplayed
      itemsResolved += 1
    }
    return { itemsResolved, replay }
  }

  private async requireActiveUnit(manager: EntityManager, id: string): Promise<UnitTypeEntity> {
    const unit = await manager.getRepository(UnitTypeEntity).findOneBy({ id, isActive: true })
    if (unit === null) {
      throw new NotFoundException({ code: "NOT_FOUND", message: "Active unit type not found" })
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
