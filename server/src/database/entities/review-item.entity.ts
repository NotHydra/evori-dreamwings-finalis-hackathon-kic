import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

import { ReviewStatus } from "./database.enums"

@Entity({ name: "review_items" })
export class ReviewItemEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ name: "exception_id", type: "bigint", nullable: true })
  exceptionId!: string | null

  @Column({ name: "raw_name", type: "text" })
  rawName!: string

  @Column({ name: "normalized_name", type: "text" })
  normalizedName!: string

  @Column({ type: "jsonb" })
  candidates!: unknown

  @Column({ name: "occurrence_count", type: "integer", default: 1 })
  occurrenceCount!: number

  @Column({
    type: "enum",
    enum: ReviewStatus,
    enumName: "review_status_enum",
    default: ReviewStatus.Pending,
  })
  status!: ReviewStatus

  @Column({ type: "text", nullable: true })
  decision!: string | null

  @Column({ name: "decided_unit_type_id", type: "uuid", nullable: true })
  decidedUnitTypeId!: string | null

  @Column({ name: "decided_by", type: "uuid", nullable: true })
  decidedBy!: string | null

  @Column({ name: "decided_at", type: "timestamptz", nullable: true })
  decidedAt!: Date | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
