import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"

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

function numberValue(payload: Record<string, unknown>, key: string, fallback = 0): number {
  const value = Number(payload[key])
  return Number.isFinite(value) ? value : fallback
}

@Injectable()
export class ReplayService {
  async replay(
    manager: EntityManager,
    normalizedName: string,
    unitTypeId: string,
    actorUserId: string
  ): Promise<ReplayResult> {
    const rows: QuarantinedRow[] = await manager.query(
      `SELECT e.id AS exception_id, e.context, r.id AS raw_row_id, r.payload,
              b.id AS batch_id, b.contractor_id, b.business_date, b.shift, b.source, b.status AS batch_status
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
      const timestamp = new Date(
        `${row.business_date}T${String(numberValue(row.payload, "hour")).padStart(2, "0")}:00:00+08:00`
      )
      if (Number.isNaN(timestamp.getTime())) {
        continue
      }
      const unit: { activity: string }[] = await manager.query(
        `SELECT activity FROM unit_types WHERE id = $1`,
        [unitTypeId]
      )
      if (unit[0] === undefined) {
        continue
      }
      await manager.query(
        `INSERT INTO hourly_facts
          (batch_id, contractor_id, unit_type_id, activity, ts_hour, business_date, shift,
           asset_id, qty_units, operating_hours, fuel_liters, production_bcm, rit_count,
           shortfall_reason, source)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
        [
          row.batch_id,
          row.contractor_id,
          unitTypeId,
          unit[0].activity,
          timestamp,
          row.business_date,
          row.shift,
          textValue(row.payload, "asset_id"),
          numberValue(row.payload, "qty_units"),
          numberValue(row.payload, "operating_hours"),
          numberValue(row.payload, "fuel_liters"),
          numberValue(row.payload, "production_bcm"),
          row.payload.rit_count === null ? null : numberValue(row.payload, "rit_count"),
          textValue(row.payload, "shortfall_reason"),
          row.source,
        ]
      )
      const context = {
        ...(row.context ?? {}),
        replayed: true,
        replayedBy: actorUserId,
        replayedUnitTypeId: unitTypeId,
      }
      await manager.query(
        `UPDATE ingest_exceptions
            SET status = 'resolved', resolved_by = $1, resolved_at = now(), context = $2::jsonb
          WHERE id = $3`,
        [actorUserId, JSON.stringify(context), row.exception_id]
      )
      await manager.query(
        `UPDATE ingest_batches b
            SET row_count_rejected = GREATEST(row_count_rejected - 1, 0),
                row_count_accepted = row_count_accepted + 1,
                status = CASE WHEN NOT EXISTS (
                  SELECT 1 FROM ingest_exceptions e WHERE e.batch_id = b.id AND e.status = 'pending'
                ) THEN 'accepted'::batch_status_enum ELSE b.status END,
                completed_at = CASE WHEN NOT EXISTS (
                  SELECT 1 FROM ingest_exceptions e WHERE e.batch_id = b.id AND e.status = 'pending'
                ) THEN now() ELSE b.completed_at END
          WHERE b.id = $1`,
        [row.batch_id]
      )
      await manager.query(
        `INSERT INTO audit_events
          (actor_user_id, actor_token_id, action, entity_type, entity_id,
           before_state, after_state, context)
         VALUES ($1, NULL, 'row.replay', 'raw_ingest_row', $2, $3::jsonb, $4::jsonb, NULL)`,
        [
          actorUserId,
          row.raw_row_id,
          JSON.stringify({ status: "quarantined", unitTypeId: null }),
          JSON.stringify({ status: "accepted", unitTypeId }),
        ]
      )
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
