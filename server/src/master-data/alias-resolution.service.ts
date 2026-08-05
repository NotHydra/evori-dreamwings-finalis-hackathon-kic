import { Injectable } from "@nestjs/common"
import { IsNull } from "typeorm"

import { DatabaseConnectionService } from "@/database/database-connection.service"
import { AppSettingEntity } from "@/database/entities/app-setting.entity"
import { ReviewStatus } from "@/database/entities/database.enums"
import { ReviewItemEntity } from "@/database/entities/review-item.entity"
import { UnitAliasEntity } from "@/database/entities/unit-alias.entity"
import { UnitTypeEntity } from "@/database/entities/unit-type.entity"
import { InferenceClient } from "@/inference/inference.client"
import type { InferenceAliasResult } from "@/inference/inference.types"

import type { AuditContext } from "./master-data.service"
import { isAutoMap, type MatchCandidate, rankCandidates } from "./unit-matcher"
import { normalizeUnitName } from "./unit-name-normalizer"

export interface ResolutionContext {
  actorUserId?: string
  audit?: AuditContext
  declaredActivity?: string
}

export interface ResolvedUnit {
  status: "resolved"
  unitTypeId: string
  code: string
  normalizedName: string
  aliasCreated: boolean
}

export interface ReviewUnit {
  status: "needs_review"
  normalizedName: string
  reviewItemId: string
  candidates: MatchCandidate[]
}

export type ResolutionResult = ResolvedUnit | ReviewUnit

@Injectable()
export class AliasResolutionService {
  constructor(
    private readonly connection: DatabaseConnectionService,
    private readonly inference: InferenceClient
  ) {}

  async resolve(rawName: string, context: ResolutionContext = {}): Promise<ResolutionResult> {
    const dataSource = await this.connection.getDataSource()
    const normalizedName = normalizeUnitName(rawName)
    const alias = await dataSource.getRepository(UnitAliasEntity).findOneBy({ normalizedName })
    if (alias !== null) {
      const unit = await dataSource.getRepository(UnitTypeEntity).findOneBy({
        id: alias.unitTypeId,
        isActive: true,
      })
      if (unit !== null) {
        return {
          aliasCreated: false,
          code: unit.code,
          normalizedName,
          status: "resolved",
          unitTypeId: unit.id,
        }
      }
    }

    const unitTypes = await dataSource.getRepository(UnitTypeEntity).find()
    const canonical = unitTypes.find(
      (unit) => normalizeUnitName(unit.code) === normalizedName && unit.isActive
    )
    if (canonical !== undefined) {
      return this.autoAlias(dataSource, canonical, rawName, normalizedName, context)
    }

    const candidates = rankCandidates(
      normalizedName,
      unitTypes.map((unit) => ({
        activity: unit.activity,
        code: unit.code,
        id: unit.id,
        isActive: unit.isActive,
        normalizedName: normalizeUnitName(unit.code),
      })),
      undefined
    )
    const compatibleCandidates =
      context.declaredActivity === undefined
        ? candidates
        : candidates.filter((candidate) => candidate.activity === context.declaredActivity)
    const enrichedCandidates = await this.enrichCandidates(
      rawName,
      context.declaredActivity,
      compatibleCandidates
    )
    const [top] = enrichedCandidates
    const thresholds = await this.thresholds(dataSource)
    const autoAllowed =
      top !== undefined &&
      (context.declaredActivity === undefined || top.activity === context.declaredActivity) &&
      isAutoMap(enrichedCandidates, thresholds.autoMapThreshold, thresholds.minimumMargin)
    if (autoAllowed && top !== undefined) {
      const unit = unitTypes.find(({ id }) => id === top.id)
      if (unit !== undefined && unit.isActive) {
        return this.autoAlias(dataSource, unit, rawName, normalizedName, context)
      }
    }

    const reviewCandidates = enrichedCandidates
    const reviewItem = await this.createOrIncrementReviewItem(
      dataSource,
      rawName,
      normalizedName,
      reviewCandidates,
      context
    )
    return {
      candidates: reviewCandidates,
      normalizedName,
      reviewItemId: reviewItem.id,
      status: "needs_review",
    }
  }

  private async enrichCandidates(
    rawName: string,
    declaredActivity: string | undefined,
    candidates: MatchCandidate[]
  ): Promise<MatchCandidate[]> {
    if (candidates.length === 0) return candidates
    const base = candidates.map(({ activity, code, id }) => ({
      activity,
      code,
      id,
      normalized_name: normalizeUnitName(code),
    }))
    try {
      const response = await this.inference.rankAlias({
        candidates: base,
        ...(declaredActivity === undefined ? {} : { declared_activity: declaredActivity }),
        raw_name: rawName,
      })
      const ranking = new Map<string, InferenceAliasResult>(
        response.candidates.map((candidate) => [candidate.id, candidate])
      )
      return candidates.map((candidate) => {
        const result = ranking.get(candidate.id)
        return {
          ...candidate,
          inferenceStatus: "available",
          ...(result === undefined
            ? {}
            : {
                mlModelVersion: response.model_version,
                mlRank: result.rank,
                mlScore: result.score,
              }),
        }
      })
    } catch {
      return candidates.map((candidate) => ({ ...candidate, inferenceStatus: "unavailable" }))
    }
  }

  private async thresholds(
    dataSource: Awaited<ReturnType<DatabaseConnectionService["getDataSource"]>>
  ): Promise<{ autoMapThreshold: number; minimumMargin: number }> {
    const settings = await dataSource.getRepository(AppSettingEntity).find({
      where: [
        { effectiveTo: IsNull(), key: "alias_auto_map_threshold" },
        { effectiveTo: IsNull(), key: "alias_review_threshold" },
      ],
      order: { effectiveFrom: "DESC" },
    })
    const value = (key: string, fallback: number): number => {
      const setting = settings.find(({ key: settingKey }) => settingKey === key)
      return typeof setting?.value === "number" ? setting.value : fallback
    }
    const autoMapThreshold = value("alias_auto_map_threshold", 0.95)
    const reviewThreshold = value("alias_review_threshold", 0.7)
    return { autoMapThreshold, minimumMargin: Math.max(0.1, autoMapThreshold - reviewThreshold) }
  }

  private async autoAlias(
    dataSource: Awaited<ReturnType<DatabaseConnectionService["getDataSource"]>>,
    unit: UnitTypeEntity,
    rawName: string,
    normalizedName: string,
    context: ResolutionContext
  ): Promise<ResolvedUnit> {
    await dataSource.transaction(async (manager) => {
      const existing = await manager.getRepository(UnitAliasEntity).findOneBy({ normalizedName })
      if (existing === null) {
        await manager.getRepository(UnitAliasEntity).insert({
          createdBy: context.actorUserId ?? null,
          normalizedName,
          rawName,
          unitTypeId: unit.id,
        })
      }
      await manager.query(
        `INSERT INTO audit_events
          (actor_user_id, actor_token_id, action, entity_type, entity_id,
           before_state, after_state, context)
         VALUES ($1, NULL, 'alias.auto_map', 'unit_alias', $2, NULL, $3::jsonb, $4::jsonb)`,
        [
          context.actorUserId ?? null,
          unit.id,
          JSON.stringify({ auto: true, normalizedName, unitTypeId: unit.id }),
          JSON.stringify(context.audit ?? null),
        ]
      )
    })
    return {
      aliasCreated: true,
      code: unit.code,
      normalizedName,
      status: "resolved",
      unitTypeId: unit.id,
    }
  }

  private async createOrIncrementReviewItem(
    dataSource: Awaited<ReturnType<DatabaseConnectionService["getDataSource"]>>,
    rawName: string,
    normalizedName: string,
    candidates: MatchCandidate[],
    context: ResolutionContext
  ): Promise<ReviewItemEntity> {
    return dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(ReviewItemEntity)
      const pending = await repository.findOne({
        lock: { mode: "pessimistic_write" },
        where: { normalizedName, status: ReviewStatus.Pending },
      })
      if (pending !== null) {
        pending.occurrenceCount += 1
        pending.candidates = candidates
        return repository.save(pending)
      }
      const dismissed = await repository.findOneBy({
        normalizedName,
        status: ReviewStatus.Dismissed,
      })
      if (dismissed !== null) {
        dismissed.occurrenceCount += 1
        return repository.save(dismissed)
      }
      const item = await repository.save(
        repository.create({
          candidates,
          createdAt: new Date(),
          decidedBy: null,
          decidedAt: null,
          decidedUnitTypeId: null,
          decision: null,
          exceptionId: null,
          normalizedName,
          occurrenceCount: 1,
          rawName,
          status: ReviewStatus.Pending,
        })
      )
      if (context.actorUserId !== undefined && context.audit !== undefined) {
        await manager.query(
          `INSERT INTO audit_events
            (actor_user_id, actor_token_id, action, entity_type, entity_id,
             before_state, after_state, context)
           VALUES ($1, NULL, 'alias.review_queued', 'review_item', $2, NULL, $3::jsonb, $4::jsonb)`,
          [
            context.actorUserId,
            item.id,
            JSON.stringify({ candidates, normalizedName, rawName }),
            JSON.stringify(context.audit),
          ]
        )
      }
      return item
    })
  }
}
