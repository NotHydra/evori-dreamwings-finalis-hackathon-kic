import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

import { BatchStatus, IngestSource, Shift } from "./database.enums"

@Entity({ name: "ingest_batches" })
export class IngestBatchEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ name: "contractor_id", type: "uuid" })
  contractorId!: string

  @Column({ name: "business_date", type: "date" })
  businessDate!: string

  @Column({ type: "enum", enum: Shift, enumName: "shift_enum" })
  shift!: Shift

  @Column({ type: "enum", enum: IngestSource, enumName: "ingest_source_enum" })
  source!: IngestSource

  @Column({
    type: "enum",
    enum: BatchStatus,
    enumName: "batch_status_enum",
    default: BatchStatus.Uploaded,
  })
  status!: BatchStatus

  @Column({ name: "file_name", type: "text", nullable: true })
  fileName!: string | null

  @Column({ name: "file_sha256", type: "text", nullable: true })
  fileSha256!: string | null

  @Column({ name: "idempotency_key", type: "text", nullable: true })
  idempotencyKey!: string | null

  @Column({ name: "row_count_total", type: "integer", default: 0 })
  rowCountTotal!: number

  @Column({ name: "row_count_accepted", type: "integer", default: 0 })
  rowCountAccepted!: number

  @Column({ name: "row_count_rejected", type: "integer", default: 0 })
  rowCountRejected!: number

  @Column({ name: "supersedes_id", type: "uuid", nullable: true })
  supersedesId!: string | null

  @Column({ name: "imported_by", type: "uuid", nullable: true })
  importedBy!: string | null

  @Column({ name: "api_token_id", type: "uuid", nullable: true })
  apiTokenId!: string | null

  @Column({ name: "started_at", type: "timestamptz", default: () => "now()" })
  startedAt!: Date

  @Column({ name: "completed_at", type: "timestamptz", nullable: true })
  completedAt!: Date | null
}
