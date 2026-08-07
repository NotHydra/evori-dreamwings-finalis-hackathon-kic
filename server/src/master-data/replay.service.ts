import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"

import { IngestPipelineService } from "@/ingest/ingest-pipeline.service"

import { normalizeUnitName } from "./unit-name-normalizer"

export interface ReplayResult {
  batchesTouched: number
  factsCreated: number
  frResultsRecomputed: number
  rowsReplayed: number
  recomputationPeriods?: Array<{ businessDate: string; contractorId: string }>
}

interface QuarantinedRow {
  batch_id: string
  batch_status: string
  business_date: string
  contractor_id: string
  context: Record<string, unknown> | null
  exception_id: string
  payload: Record<string, unknown>
  raw_row_id: string
  shift: "1" | "2"
  source: string
}

function textValue(payload: Record<string, unknown>, key: string): string | null {
  const value = payload[key]
  return typeof value === "string" || typeof value === "number" ? String(value) : null
}

@Injectable()
export class ReplayService {
  constructor(private readonly pipeline: IngestPipelineService) {}

  async replay(
    manager: EntityManager,
    normalizedName: string,
    unitTypeId: string,
    actorUserId: string
  ): Promise<ReplayResult> {
    const rows: QuarantinedRow[] = await manager.query(
      `SELECT e.id AS exception_id, e.context, r.id AS raw_row_id, r.payload,
              b.id AS batch_id, b.contractor_id, b.business_date::text AS business_date,
              b.shift, b.source, b.status AS batch_status
         FROM ingest_exceptions e
         JOIN raw_ingest_rows r ON r.id = e.raw_row_id
         JOIN ingest_batches b ON b.id = e.batch_id
        WHERE e.status = 'pending'
          AND e.code IN ('UNIT_UNKNOWN', 'UNIT_AMBIGUOUS')`
    )
    const result: ReplayResult = {
      batchesTouched: 0,
      factsCreated: 0,
      frResultsRecomputed: 0,
      rowsReplayed: 0,
      recomputationPeriods: [],
    }
    const touchedBatches = new Set<string>()
    for (const row of rows) {
      const rawName = textValue(row.payload, "unit_type") ?? textValue(row.payload, "unitType")
      if (rawName === null || normalizeUnitName(rawName) !== normalizedName) {
        continue
      }
      if (row.context?.replayed === true) {
        continue
      }
      const replayed = await this.pipeline.replayRawRow(manager, {
        actorUserId,
        batchId: row.batch_id,
        exceptionId: row.exception_id,
        rawRowId: row.raw_row_id,
        unitTypeId,
      })
      if (!replayed) continue
      touchedBatches.add(row.batch_id)
      result.rowsReplayed += 1
      result.factsCreated += 1
      result.recomputationPeriods?.push({
        businessDate: row.business_date,
        contractorId: row.contractor_id,
      })
    }
    result.batchesTouched = touchedBatches.size
    result.recomputationPeriods = [
      ...new Map(
        (result.recomputationPeriods ?? []).map((period) => [
          `${period.contractorId}:${period.businessDate}`,
          period,
        ])
      ).values(),
    ]
    return result
  }
}
