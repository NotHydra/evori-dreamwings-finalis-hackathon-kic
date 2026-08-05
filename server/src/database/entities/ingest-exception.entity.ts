import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

import { ReviewStatus, Severity } from "./database.enums"

@Entity({ name: "ingest_exceptions" })
export class IngestExceptionEntity {
  @PrimaryGeneratedColumn({ type: "bigint" })
  id!: string

  @Column({ name: "batch_id", type: "uuid" })
  batchId!: string

  @Column({ name: "raw_row_id", type: "bigint", nullable: true })
  rawRowId!: string | null

  @Column({ type: "text" })
  code!: string

  @Column({ type: "enum", enum: Severity, enumName: "severity_enum" })
  severity!: Severity

  @Column({ type: "text", nullable: true })
  field!: string | null

  @Column({ name: "raw_value", type: "text", nullable: true })
  rawValue!: string | null

  @Column({ type: "text" })
  message!: string

  @Column({ type: "jsonb", nullable: true })
  context!: unknown

  @Column({
    type: "enum",
    enum: ReviewStatus,
    enumName: "review_status_enum",
    default: ReviewStatus.Pending,
  })
  status!: ReviewStatus

  @Column({ name: "resolved_by", type: "uuid", nullable: true })
  resolvedBy!: string | null

  @Column({ name: "resolved_at", type: "timestamptz", nullable: true })
  resolvedAt!: Date | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
