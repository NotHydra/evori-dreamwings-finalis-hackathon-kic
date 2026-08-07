import { randomUUID } from "node:crypto"

import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common"

import { CalculationService } from "@/calculation/calculation.service"
import { DatabaseConnectionService } from "@/database/database-connection.service"
import { BatchStatus, PeriodType, Severity } from "@/database/entities/database.enums"
import { IngestBatchEntity } from "@/database/entities/ingest-batch.entity"
import { PostProcessJobEntity } from "@/database/entities/postprocess-job.entity"
import { InsightService } from "@/insight/insight.service"

const RETRY_DELAYS_MS = [60_000, 300_000, 1_800_000]
const POLL_INTERVAL_MS = 5_000

interface ClaimedJob {
  attempts: number
  batchId: string
  id: string
}

@Injectable()
export class PostProcessService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PostProcessService.name)
  private readonly workerId = randomUUID()
  private pollHandle: NodeJS.Timeout | undefined
  private polling = false

  constructor(
    private readonly connection: DatabaseConnectionService,
    private readonly calculation: CalculationService,
    private readonly insights: InsightService
  ) {}

  onModuleInit(): void {
    this.pollHandle = setInterval(() => void this.poll(), POLL_INTERVAL_MS)
    this.pollHandle.unref()
  }

  onModuleDestroy(): void {
    if (this.pollHandle !== undefined) clearInterval(this.pollHandle)
  }

  async enqueue(batchId: string): Promise<void> {
    const dataSource = await this.connection.getDataSource()
    await dataSource.query(
      `INSERT INTO postprocess_jobs (batch_id, status, attempts, next_run_at)
       VALUES ($1, 'pending', 0, now())
       ON CONFLICT (batch_id) DO NOTHING`,
      [batchId]
    )
  }

  private async poll(): Promise<void> {
    if (this.polling) return
    this.polling = true
    try {
      const job = await this.claim()
      if (job !== null) await this.process(job)
    } catch (cause) {
      this.logger.error(
        `Post-process worker error: ${cause instanceof Error ? cause.message : "unknown"}`
      )
    } finally {
      this.polling = false
    }
  }

  private async claim(): Promise<ClaimedJob | null> {
    const dataSource = await this.connection.getDataSource()
    await dataSource.query(
      `UPDATE postprocess_jobs
          SET status = CASE WHEN attempts >= 5 THEN 'failed' ELSE 'retry' END,
              next_run_at = CASE WHEN attempts >= 5 THEN next_run_at ELSE now() END,
              locked_at = NULL,
              locked_by = NULL,
              updated_at = now()
        WHERE status = 'running' AND locked_at < now() - interval '5 minutes'`
    )
    const rows = await dataSource.query<ClaimedJob[]>(
      `WITH candidate AS (
        SELECT id
          FROM postprocess_jobs
         WHERE status IN ('pending', 'retry')
           AND next_run_at <= now()
         ORDER BY next_run_at, created_at
         FOR UPDATE SKIP LOCKED
         LIMIT 1
      )
      UPDATE postprocess_jobs job
         SET status = 'running', attempts = job.attempts + 1,
             locked_at = now(), locked_by = $1, updated_at = now()
        FROM candidate
       WHERE job.id = candidate.id
      RETURNING job.id, job.batch_id AS "batchId", job.attempts`,
      [this.workerId]
    )
    return rows[0] ?? null
  }

  private async process(job: ClaimedJob): Promise<void> {
    const dataSource = await this.connection.getDataSource()
    try {
      const batch = await dataSource.getRepository(IngestBatchEntity).findOneBy({ id: job.batchId })
      if (batch === null || batch.status === BatchStatus.Superseded) {
        await this.complete(job.id)
        return
      }
      await this.calculation.refreshRollups(batch.contractorId, batch.businessDate)
      await this.calculation.recompute({
        contractorId: batch.contractorId,
        from: `${batch.businessDate.slice(0, 7)}-01`,
        periodType: PeriodType.Month,
        to: batch.businessDate,
      })
      await this.insights.queueBatchSummary(batch.id, batch.importedBy)
      await this.complete(job.id)
    } catch (cause) {
      await this.fail(job, cause)
    }
  }

  private async complete(jobId: string): Promise<void> {
    const dataSource = await this.connection.getDataSource()
    await dataSource.getRepository(PostProcessJobEntity).update(
      { id: jobId },
      {
        completedAt: new Date(),
        lockedAt: null,
        lockedBy: null,
        status: "complete",
        updatedAt: new Date(),
      }
    )
  }

  private async fail(job: ClaimedJob, cause: unknown): Promise<void> {
    const dataSource = await this.connection.getDataSource()
    const terminal = job.attempts >= 5
    const message = cause instanceof Error ? cause.message : "Unknown post-process failure"
    const nextRunAt = new Date(
      Date.now() + (RETRY_DELAYS_MS[Math.min(job.attempts - 1, 2)] ?? 1_800_000)
    )
    await dataSource.transaction(async (manager) => {
      await manager.getRepository(PostProcessJobEntity).update(
        { id: job.id },
        {
          lastErrorCode: "POSTPROCESS_FAILED",
          lastErrorMessage: message.slice(0, 500),
          lockedAt: null,
          lockedBy: null,
          nextRunAt,
          status: terminal ? "failed" : "retry",
          updatedAt: new Date(),
        }
      )
      if (terminal) {
        await manager.query(
          `INSERT INTO notifications (user_id, type, severity, title, body, entity_type, entity_id)
           SELECT id, 'postprocess.failed', $1, 'Post-processing failed', $2, 'batch', $3
             FROM users WHERE is_active = true`,
          [Severity.Critical, "Batch post-processing reached the maximum retry count.", job.batchId]
        )
      }
    })
  }
}
