import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

@Entity({ name: "audit_events" })
export class AuditEventEntity {
  @PrimaryGeneratedColumn({ type: "bigint" })
  id!: string

  @Column({ name: "actor_user_id", type: "uuid", nullable: true })
  actorUserId!: string | null

  @Column({ name: "actor_token_id", type: "uuid", nullable: true })
  actorTokenId!: string | null

  @Column({ type: "text" })
  action!: string

  @Column({ name: "entity_type", type: "text" })
  entityType!: string

  @Column({ name: "entity_id", type: "text" })
  entityId!: string

  @Column({ name: "before_state", type: "jsonb", nullable: true })
  beforeState!: Record<string, unknown> | null

  @Column({ name: "after_state", type: "jsonb", nullable: true })
  afterState!: Record<string, unknown> | null

  @Column({ type: "jsonb", nullable: true })
  context!: Record<string, unknown> | null

  @Column({ name: "occurred_at", type: "timestamptz", default: () => "now()" })
  occurredAt!: Date
}
