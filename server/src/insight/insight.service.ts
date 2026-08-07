import { BadRequestException, Injectable, Logger, NotFoundException } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import type { DataSource } from "typeorm"

import { AuditService } from "@/audit/audit.service"
import { CalculationService } from "@/calculation/calculation.service"
import { DatabaseConnectionService } from "@/database/database-connection.service"
import {
  Activity,
  BatchStatus,
  PeriodType,
  ScopeType,
  Severity,
} from "@/database/entities/database.enums"
import { IngestBatchEntity } from "@/database/entities/ingest-batch.entity"
import { InsightEntity } from "@/database/entities/insight.entity"
import { NotificationEntity } from "@/database/entities/notification.entity"
import { RateLimitService } from "@/database/rate-limit.service"

import { ClaudeNarrationAdapter } from "./claude.adapter"
import { validateInsightContent } from "./content-validator"
import { deterministicFallback } from "./fallback"
import type {
  InsightFlag,
  InsightLayer,
  InsightPayload,
  InsightResult,
  InsightSource,
} from "./insight.types"
import { InsightPayloadBuilder } from "./payload-builder"
import { evaluateRuleFlags } from "./rule-engine"
import { stableHash } from "./stable-hash"

interface ScopeInfo {
  layer: InsightLayer
  ref: string
  contractorId?: string
  from: string
  to: string
  activity?: Activity
  batchId?: string
  factId?: string
}

interface ExceptionRow {
  code: string
  severity: "info" | "warning" | "critical"
  message: string
}

const PROMPT_VERSION = "1.0"
function scopeType(scope: ScopeInfo): ScopeType {
  if (scope.contractorId !== undefined && scope.activity !== undefined)
    return ScopeType.ContractorActivity
  if (scope.contractorId !== undefined) return ScopeType.Contractor
  if (scope.activity !== undefined) return ScopeType.Activity
  return ScopeType.Global
}

function error(code: string, message: string): BadRequestException {
  return new BadRequestException({ code, message })
}

function insightSort(value?: string): { column: string; direction: "ASC" | "DESC" } {
  const parts = value?.split(":") ?? []
  if (parts.length > 2) return { column: "created_at", direction: "DESC" }
  const [field, direction] = parts
  const columns: Record<string, string> = {
    createdAt: "created_at",
    layer: "layer",
    scopeRef: "scope_ref",
    source: "source",
  }
  const column = field === undefined ? undefined : columns[field]
  if (
    column === undefined ||
    (direction !== undefined && direction !== "asc" && direction !== "desc")
  )
    return { column: "created_at", direction: "DESC" }
  return { column, direction: direction === "desc" ? "DESC" : "ASC" }
}

function notificationSort(value?: string): { column: string; direction: "ASC" | "DESC" } {
  const parts = value?.split(":") ?? []
  if (parts.length > 2) return { column: "notification.createdAt", direction: "DESC" }
  const [field, direction] = parts
  const columns: Record<string, string> = {
    createdAt: "notification.createdAt",
    readAt: "notification.readAt",
  }
  const column = field === undefined ? undefined : columns[field]
  if (
    column === undefined ||
    (direction !== undefined && direction !== "asc" && direction !== "desc")
  )
    return { column: "notification.createdAt", direction: "DESC" }
  return { column, direction: direction === "desc" ? "DESC" : "ASC" }
}

function mapException(row: ExceptionRow): InsightFlag | null {
  const codeMap: Record<string, InsightFlag["code"]> = {
    FC_ABOVE_HIGH: "FC_ABOVE_HIGH",
    FC_BELOW_LOW: "FC_BELOW_LOW",
    PRODUCTIVITY_BELOW_BASELINE: "PRODUCTIVITY_BELOW_BASELINE",
    QTY_SPIKE: "QTY_SPIKE",
    UNIT_UNKNOWN: "UNRESOLVED_UNIT",
    UNIT_AMBIGUOUS: "UNRESOLVED_UNIT",
    SHORTFALL_UNEXPLAINED: "SHORTFALL_UNEXPLAINED",
    SHORTFALL_REASON_MISSING: "SHORTFALL_UNEXPLAINED",
    COVERAGE_GAP: "COVERAGE_GAP",
  }
  const mapped = codeMap[row.code]
  return mapped === undefined
    ? null
    : { code: mapped, severity: row.severity, message: row.message, path: "context.top_flags" }
}

@Injectable()
export class InsightService {
  private readonly logger = new Logger(InsightService.name)
  private readonly dailyCalls = new Map<string, number>()

  constructor(
    private readonly connection: DatabaseConnectionService,
    private readonly calculation: CalculationService,
    private readonly builder: InsightPayloadBuilder,
    private readonly claude: ClaudeNarrationAdapter,
    private readonly config: ConfigService,
    private readonly rateLimit: RateLimitService,
    private readonly auditService: AuditService
  ) {}

  async list(
    page: number,
    pageSize: number,
    layer?: InsightLayer,
    scopeRef?: string,
    sort?: string
  ) {
    const dataSource = await this.connection.getDataSource()
    const where: string[] = []
    const values: unknown[] = []
    if (layer !== undefined) {
      values.push(layer)
      where.push(`layer = $${values.length}`)
    }
    if (scopeRef !== undefined) {
      values.push(scopeRef)
      where.push(`scope_ref = $${values.length}`)
    }
    const predicate = where.length === 0 ? "" : `WHERE ${where.join(" AND ")}`
    const ordering = insightSort(sort)
    values.push(pageSize, (page - 1) * pageSize)
    const rows = await dataSource.query<Array<Record<string, unknown>>>(
      `SELECT id::text, layer, scope_ref, content, payload_hash, source, model, requested_by::text,
              created_at::text
         FROM insights ${predicate}
        ORDER BY ${ordering.column} ${ordering.direction} LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values
    )
    const countRows = await dataSource.query<Array<{ count: number }>>(
      `SELECT COUNT(*)::int AS count FROM insights ${predicate}`,
      values.slice(0, -2)
    )
    return { items: rows, page, pageSize, totalItems: countRows[0]?.count ?? 0 }
  }

  async generate(
    layer: InsightLayer,
    scopeRef: string,
    userId: string | null,
    force = false
  ): Promise<InsightResult> {
    const scope = this.parseScope(layer, scopeRef)
    if (layer !== "batch" && userId !== null) await this.rateLimit.consume(`insight:${userId}`, 10)
    const payload = await this.buildPayload(scope)
    const payloadHash = stableHash(payload)
    const dataSource = await this.connection.getDataSource()
    const cached = await dataSource.getRepository(InsightEntity).findOne({
      where: { layer, scopeRef, payloadHash },
      order: { createdAt: "DESC" },
    })
    if (cached !== null && !force) {
      const result = this.asResult(cached, true, scopeRef)
      await this.recordAudit(
        dataSource,
        userId,
        "insight.generate",
        cached.id,
        {
          cached: true,
          force,
          model: cached.model,
          payloadHash,
          promptVersion: cached.promptVersion,
          source: "cached",
          tokenUsage: cached.tokenUsage,
        },
        true
      )
      return result
    }

    const flags = await this.flagsForScope(dataSource, scope)
    const fallback = deterministicFallback(flags)
    let content = fallback
    let source: InsightSource = "deterministic_fallback"
    const canCall = this.llmEnabled() && this.dailyBatchCapAllows(layer)
    if (canCall) {
      try {
        content = validateInsightContent(await this.claude.narrate(payload), payload)
        source = "fresh"
        this.incrementDailyCount()
      } catch (cause) {
        const violation = cause instanceof Error && cause.name === "INSIGHT_NUMERIC_VIOLATION"
        this.logger.warn(violation ? "INSIGHT_NUMERIC_VIOLATION" : "Claude narration unavailable")
        await this.recordAudit(
          dataSource,
          userId,
          "INSIGHT_NUMERIC_VIOLATION",
          scopeRef,
          {
            reason: cause instanceof Error ? cause.message : "unknown",
          },
          violation
        )
      }
    }
    const saved = await dataSource.getRepository(InsightEntity).save(
      cached !== null && force
        ? {
            ...cached,
            content,
            createdAt: new Date(),
            model:
              source === "fresh"
                ? this.config.get<string>("LLM_MODEL", "claude-sonnet-5")
                : "deterministic",
            payloadHash,
            requestedBy: userId,
            source,
            tokenUsage: null,
          }
        : dataSource.getRepository(InsightEntity).create({
            content,
            inputPayload: payload as unknown as Record<string, unknown>,
            layer,
            model:
              source === "fresh"
                ? this.config.get<string>("LLM_MODEL", "claude-sonnet-5")
                : "deterministic",
            payloadHash,
            payloadMetadata: { schemaVersion: payload.schema_version, scopeRef },
            promptVersion: PROMPT_VERSION,
            provenance: payload.context.provenance as Record<string, unknown>,
            requestedBy: userId,
            scopeRef,
            scopeType: scopeType(scope),
            source,
            tokenUsage: null,
          })
    )
    await this.recordAudit(
      dataSource,
      userId,
      "insight.generate",
      saved.id,
      {
        cached: false,
        force,
        model: saved.model,
        payloadHash,
        promptVersion: saved.promptVersion,
        source: saved.source,
        tokenUsage: saved.tokenUsage,
      },
      true
    )
    if (source === "deterministic_fallback" && userId !== null)
      await this.createFlagNotification(dataSource, userId, scopeRef, flags)
    return this.asResult(saved, false, scopeRef)
  }

  async queueBatchSummary(batchId: string, requestedBy?: string | null): Promise<void> {
    try {
      const batch = await this.batch(batchId)
      if (
        batch === null ||
        (batch.status !== BatchStatus.Accepted && batch.status !== BatchStatus.NeedsReview)
      )
        return
      await this.generate("batch", `batch:${batchId}`, requestedBy ?? batch.importedBy, false)
    } catch (cause) {
      this.logger.warn(
        `Batch insight skipped: ${cause instanceof Error ? cause.message : "unknown"}`
      )
    }
  }

  async notifications(
    userId: string,
    page: number,
    pageSize: number,
    unreadOnly: boolean,
    sort?: string
  ) {
    const dataSource = await this.connection.getDataSource()
    const repository = dataSource.getRepository(NotificationEntity)
    const ordering = notificationSort(sort)
    const query = repository
      .createQueryBuilder("notification")
      .where("notification.userId = :userId", { userId })
      .orderBy(ordering.column, ordering.direction)
      .skip((page - 1) * pageSize)
      .take(pageSize)
    if (unreadOnly) query.andWhere("notification.readAt IS NULL")
    const [items] = await query.getManyAndCount()
    const countRows = await dataSource.query<Array<{ count: number }>>(
      `SELECT COUNT(*)::int AS count FROM notifications WHERE user_id = $1${unreadOnly ? " AND read_at IS NULL" : ""}`,
      [userId]
    )
    return { items, page, pageSize, totalItems: countRows[0]?.count ?? 0 }
  }

  async markNotificationRead(
    notificationId: string,
    userId: string,
    context: Record<string, unknown>
  ) {
    const dataSource = await this.connection.getDataSource()
    return dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(NotificationEntity)
      const notification = await repository.findOneBy({ id: notificationId, userId })
      if (notification === null) throw new NotFoundException("Notification not found")
      if (notification.readAt === null) {
        notification.readAt = new Date()
        await repository.save(notification)
        await this.auditService.record(manager, {
          action: "notification.read",
          actorUserId: userId,
          afterState: { readAt: notification.readAt.toISOString() },
          beforeState: { readAt: null },
          context,
          entityId: notificationId,
          entityType: "notification",
        })
      }
      return notification
    })
  }

  private parseScope(layer: InsightLayer, scopeRef: string): ScopeInfo {
    const parts = scopeRef.split(":")
    if (layer === "batch" && parts.length === 2 && parts[0] === "batch") {
      return { layer, ref: scopeRef, batchId: parts[1], from: "2026-01-01", to: "2026-12-31" }
    }
    if (layer === "record" && parts.length === 2 && parts[0] === "record") {
      return { layer, ref: scopeRef, factId: parts[1], from: "2026-01-01", to: "2026-12-31" }
    }
    if (layer === "period" && parts.length >= 4 && parts.length <= 5 && parts[0] === "period") {
      const contractorId = parts[1] === "global" ? undefined : parts[1]
      const from = parts[2]
      const to = parts[3]
      const activity = parts[4] as Activity | undefined
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(from) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(to) ||
        (activity !== undefined && !Object.values(Activity).includes(activity))
      )
        throw error("INVALID_SCOPE_REF", "Period scopeRef has an invalid date or activity")
      return { layer, ref: scopeRef, contractorId, from, to, activity }
    }
    throw error("INVALID_SCOPE_REF", "scopeRef does not match the documented format")
  }

  private async buildPayload(scope: ScopeInfo): Promise<InsightPayload> {
    const dataSource = await this.connection.getDataSource()
    let resolved = scope
    if (scope.batchId !== undefined) {
      const batch = await this.batch(scope.batchId)
      if (batch === null) throw new NotFoundException("Batch not found")
      resolved = {
        ...scope,
        contractorId: batch.contractorId,
        from: batch.businessDate,
        to: batch.businessDate,
      }
    }
    if (scope.factId !== undefined) {
      const rows = await dataSource.query<
        Array<{ contractor_id: string; business_date: string; activity: Activity }>
      >(
        `SELECT contractor_id::text, business_date::text, activity FROM hourly_facts WHERE id = $1`,
        [scope.factId]
      )
      const row = rows[0]
      if (row === undefined) throw new NotFoundException("Fact not found")
      resolved = {
        ...scope,
        contractorId: row.contractor_id,
        from: row.business_date,
        to: row.business_date,
        activity: row.activity,
      }
    }
    const snapshot = await this.calculation.calculate({
      contractorId: resolved.contractorId,
      activity: resolved.activity,
      from: resolved.from,
      periodType: PeriodType.Day,
      to: resolved.to,
    })
    const flags = await this.flagsForScope(dataSource, resolved)
    const coverage = snapshot.provenance.coverage
    if (coverage.expectedBatches > coverage.presentBatches) {
      flags.push({
        code: "COVERAGE_GAP",
        severity: "critical",
        message: "Expected batch coverage is incomplete",
        path: "context.data_quality.coverage",
      })
    }
    const shortfallRows = await dataSource.query<Array<{ shortfall_reason: string | null }>>(
      `SELECT DISTINCT shortfall_reason FROM hourly_facts
        WHERE ($1::uuid IS NULL OR contractor_id = $1::uuid)
          AND business_date BETWEEN $2::date AND $3::date
          AND shortfall_reason IS NOT NULL`,
      [resolved.contractorId ?? null, resolved.from, resolved.to]
    )
    return this.builder.build({
      layer: scope.layer,
      scope: {
        scope_ref: scope.ref,
        contractor_id: resolved.contractorId ?? "global",
        activity: resolved.activity ?? null,
        period: { start: resolved.from, end: resolved.to },
      },
      snapshot: {
        frActual: snapshot.result?.frActual ?? null,
        frBaseline: snapshot.result?.frBaseline ?? null,
        deviationPct: snapshot.result?.deviationPct ?? null,
        fuelLiters: snapshot.result?.fuelLiters ?? null,
        productionBcm: snapshot.result?.productionBcm ?? null,
        attribution: (snapshot.result?.attribution as Record<string, unknown> | null) ?? null,
        provenance: snapshot.provenance as unknown as Record<string, unknown>,
      },
      flags,
      shortfallReasons: shortfallRows
        .map((row) => row.shortfall_reason)
        .filter((value): value is string => value !== null),
      extraContext: { provenance: snapshot.provenance, source_scope: scope.layer },
    })
  }

  private async flagsForScope(dataSource: DataSource, scope: ScopeInfo): Promise<InsightFlag[]> {
    const conditions =
      scope.batchId !== undefined
        ? "e.batch_id = $1::uuid"
        : scope.contractorId === undefined
          ? "b.business_date BETWEEN $1::date AND $2::date"
          : "b.contractor_id = $1::uuid AND b.business_date BETWEEN $2::date AND $3::date"
    const values =
      scope.batchId !== undefined
        ? [scope.batchId]
        : scope.contractorId === undefined
          ? [scope.from, scope.to]
          : [scope.contractorId, scope.from, scope.to]
    const rows = await dataSource.query<ExceptionRow[]>(
      `SELECT e.code, e.severity, e.message
         FROM ingest_exceptions e
         JOIN ingest_batches b ON b.id = e.batch_id
        WHERE ${conditions}`,
      values
    )
    const flags = rows.map(mapException).filter((value): value is InsightFlag => value !== null)
    const factRows = await dataSource.query<
      Array<{
        fuel_liters: string
        operating_hours: string
        production_bcm: string
        qty_units: number
        shortfall_reason: string | null
        low_l_per_hr: string | null
        high_l_per_hr: string | null
        productivity_baseline: string | null
      }>
    >(
      `SELECT h.fuel_liters::text, h.operating_hours::text, h.production_bcm::text, h.qty_units,
              h.shortfall_reason, f.low_l_per_hr::text, f.high_l_per_hr::text,
              p.bcm_per_hr::text AS productivity_baseline
         FROM hourly_facts h
         LEFT JOIN LATERAL (
           SELECT low_l_per_hr, high_l_per_hr
             FROM spo_fuel_ranges f0
            WHERE f0.unit_type_id = h.unit_type_id
              AND f0.effective_from <= h.business_date
              AND (f0.effective_to IS NULL OR f0.effective_to >= h.business_date)
            ORDER BY f0.effective_from DESC LIMIT 1
         ) f ON true
         LEFT JOIN LATERAL (
           SELECT bcm_per_hr
             FROM spo_productivity p0
            WHERE p0.unit_type_id = h.unit_type_id
              AND p0.effective_from <= h.business_date
              AND (p0.effective_to IS NULL OR p0.effective_to >= h.business_date)
            ORDER BY p0.effective_from DESC LIMIT 1
         ) p ON true
        WHERE ($1::uuid IS NULL OR h.contractor_id = $1::uuid)
          AND ($2::uuid IS NULL OR h.batch_id = $2::uuid)
          AND h.business_date BETWEEN $3::date AND $4::date
          AND ($5::activity_enum IS NULL OR h.activity = $5::activity_enum)`,
      [
        scope.contractorId ?? null,
        scope.batchId ?? null,
        scope.from,
        scope.to,
        scope.activity ?? null,
      ]
    )
    for (const row of factRows) {
      flags.push(
        ...evaluateRuleFlags({
          fuelLiters: Number(row.fuel_liters),
          operatingHours: Number(row.operating_hours),
          productionBcm: Number(row.production_bcm),
          productivityBaseline:
            row.productivity_baseline === null ? null : Number(row.productivity_baseline),
          qtyUnits: row.qty_units,
          fuelLowLPerHr: row.low_l_per_hr === null ? null : Number(row.low_l_per_hr),
          fuelHighLPerHr: row.high_l_per_hr === null ? null : Number(row.high_l_per_hr),
          shortfallReason: row.shortfall_reason,
          paths: {
            FC_ABOVE_HIGH: "context.top_flags",
            FC_BELOW_LOW: "context.top_flags",
            PRODUCTIVITY_BELOW_BASELINE: "context.top_flags",
            SHORTFALL_UNEXPLAINED: "context.shortfall_reasons",
          },
        })
      )
    }
    return flags
  }

  private async batch(batchId: string): Promise<IngestBatchEntity | null> {
    const dataSource = await this.connection.getDataSource()
    return dataSource.getRepository(IngestBatchEntity).findOneBy({ id: batchId })
  }

  private llmEnabled(): boolean {
    return (
      this.config.get<boolean>("LLM_ENABLED", false) &&
      this.config.get<string>("ANTHROPIC_API_KEY") !== undefined
    )
  }

  private dailyBatchCapAllows(layer: InsightLayer): boolean {
    if (layer !== "batch") return true
    const cap = this.config.get<number>("LLM_DAILY_CALL_CAP", 50)
    return (this.dailyCalls.get(new Date().toISOString().slice(0, 10)) ?? 0) < cap
  }

  private incrementDailyCount(): void {
    const key = new Date().toISOString().slice(0, 10)
    this.dailyCalls.set(key, (this.dailyCalls.get(key) ?? 0) + 1)
  }

  private async createFlagNotification(
    dataSource: DataSource,
    userId: string | null,
    scopeRef: string,
    flags: InsightFlag[]
  ) {
    if (flags.length === 0) return
    const recipients = await dataSource.query<Array<{ id: string }>>(
      `SELECT id::text FROM users
        WHERE is_active AND (role = 'admin' OR id = $1::uuid)`,
      [userId]
    )
    await dataSource.getRepository(NotificationEntity).save(
      recipients.map(({ id }) => ({
        body: flags
          .slice(0, 3)
          .map((item) => item.message)
          .join("; "),
        entityId: scopeRef,
        entityType: "insight",
        severity: flags.some((item) => item.severity === "critical")
          ? Severity.Critical
          : Severity.Warning,
        title: "Anomali Fuel Ratio perlu ditinjau",
        type: "insight.flag",
        userId: id,
      }))
    )
  }

  private async recordAudit(
    dataSource: DataSource,
    userId: string | null,
    action: string,
    entityId: string,
    context: Record<string, unknown>,
    isViolation: boolean
  ) {
    if (!isViolation && action === "INSIGHT_NUMERIC_VIOLATION") return
    await dataSource.transaction((manager) =>
      this.auditService.record(manager, {
        action,
        actorUserId: userId,
        afterState: null,
        beforeState: null,
        context,
        entityId,
        entityType: "insight",
      })
    )
  }

  private asResult(entity: InsightEntity, cached: boolean, scopeRef: string): InsightResult {
    return {
      cached,
      createdAt: entity.createdAt.toISOString(),
      ...entity.content,
      id: entity.id,
      layer: entity.layer,
      payloadHash: entity.payloadHash,
      scopeRef,
      source: cached ? "cached" : entity.source,
    }
  }
}
