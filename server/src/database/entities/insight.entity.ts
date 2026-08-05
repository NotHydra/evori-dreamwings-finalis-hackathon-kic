import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

import type { InsightContent, InsightLayer, InsightSource } from "@/insight/insight.types"

@Entity({ name: "insights" })
export class InsightEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ type: "text" })
  layer!: InsightLayer

  @Column({
    name: "scope_type",
    type: "enum",
    enum: ["global", "contractor", "contractor_activity", "activity"],
  })
  scopeType!: string

  @Column({ name: "scope_ref", type: "text" })
  scopeRef!: string

  @Column({ name: "input_payload", type: "jsonb" })
  inputPayload!: Record<string, unknown>

  @Column({ name: "payload_hash", type: "text" })
  payloadHash!: string

  @Column({ type: "jsonb" })
  content!: InsightContent

  @Column({ type: "text" })
  model!: string

  @Column({ name: "prompt_version", type: "text" })
  promptVersion!: string

  @Column({ name: "token_usage", type: "jsonb", nullable: true })
  tokenUsage!: Record<string, unknown> | null

  @Column({ name: "requested_by", type: "uuid", nullable: true })
  requestedBy!: string | null

  @Column({ type: "text", default: "deterministic_fallback" })
  source!: InsightSource

  @Column({ type: "jsonb", nullable: true })
  provenance!: Record<string, unknown> | null

  @Column({ name: "payload_metadata", type: "jsonb", nullable: true })
  payloadMetadata!: Record<string, unknown> | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
