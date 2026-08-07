import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

export type PostProcessStatus = "pending" | "running" | "retry" | "complete" | "failed"

@Entity({ name: "postprocess_jobs" })
export class PostProcessJobEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ name: "batch_id", type: "uuid", unique: true })
  batchId!: string

  @Column({ type: "text", default: "pending" })
  status!: PostProcessStatus

  @Column({ type: "integer", default: 0 })
  attempts!: number

  @Column({ name: "next_run_at", type: "timestamptz", default: () => "now()" })
  nextRunAt!: Date

  @Column({ name: "locked_at", type: "timestamptz", nullable: true })
  lockedAt!: Date | null

  @Column({ name: "locked_by", type: "text", nullable: true })
  lockedBy!: string | null

  @Column({ name: "completed_at", type: "timestamptz", nullable: true })
  completedAt!: Date | null

  @Column({ name: "last_error_code", type: "text", nullable: true })
  lastErrorCode!: string | null

  @Column({ name: "last_error_message", type: "text", nullable: true })
  lastErrorMessage!: string | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date

  @Column({ name: "updated_at", type: "timestamptz", default: () => "now()" })
  updatedAt!: Date
}
