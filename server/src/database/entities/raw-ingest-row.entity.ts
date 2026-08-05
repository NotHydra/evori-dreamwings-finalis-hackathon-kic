import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

@Entity({ name: "raw_ingest_rows" })
export class RawIngestRowEntity {
  @PrimaryGeneratedColumn({ type: "bigint" })
  id!: string

  @Column({ name: "batch_id", type: "uuid" })
  batchId!: string

  @Column({ name: "row_number", type: "integer" })
  rowNumber!: number

  @Column({ type: "jsonb" })
  payload!: unknown

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
