import { Injectable } from "@nestjs/common"
import type { DataSource, EntityManager } from "typeorm"

export interface AuditEventInput {
  action: string
  actorTokenId?: string | null
  actorUserId: string | null
  afterState: unknown
  beforeState: unknown
  context: object
  entityId: string
  entityType: string
}

@Injectable()
export class AuditService {
  async record(manager: EntityManager | DataSource, event: AuditEventInput): Promise<void> {
    await manager.query(
      `INSERT INTO audit_events
        (actor_user_id, actor_token_id, action, entity_type, entity_id,
         before_state, after_state, context)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb)`,
      [
        event.actorUserId,
        event.actorTokenId ?? null,
        event.action,
        event.entityType,
        event.entityId,
        event.beforeState === null ? null : JSON.stringify(event.beforeState),
        event.afterState === null ? null : JSON.stringify(event.afterState),
        JSON.stringify(event.context),
      ]
    )
  }
}
