import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

@Entity({ name: "ingest_files" })
export class IngestFileEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ name: "batch_id", type: "uuid", unique: true })
  batchId!: string

  @Column({ name: "file_bytes", type: "bytea" })
  fileBytes!: Buffer

  @Column({ name: "file_name", type: "text", nullable: true })
  fileName!: string | null

  @Column({ name: "detected_mime_type", type: "text" })
  detectedMimeType!: string

  @Column({ name: "size_bytes", type: "bigint" })
  sizeBytes!: string

  @Column({ type: "text" })
  sha256!: string

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
