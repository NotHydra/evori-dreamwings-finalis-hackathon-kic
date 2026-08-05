import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

export enum FuelReferenceResolutionStatus {
  Mapped = "mapped",
  NeedsReview = "needs_review",
  Unmatched = "unmatched",
}

@Entity({ name: "fuel_reference_entries" })
export class FuelReferenceEntryEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ name: "source_row_number", type: "integer", unique: true })
  sourceRowNumber!: number

  @Column({ name: "source_code", type: "text" })
  sourceCode!: string

  @Column({ name: "normalized_name", type: "text" })
  normalizedName!: string

  @Column({ type: "text" })
  brands!: string

  @Column({ name: "activity_hint", type: "text", nullable: true })
  activityHint!: string | null

  @Column({ name: "low_l_per_hr", type: "numeric", precision: 8, scale: 2 })
  lowLitersPerHour!: string

  @Column({ name: "mid_l_per_hr", type: "numeric", precision: 8, scale: 2 })
  midLitersPerHour!: string

  @Column({ name: "high_l_per_hr", type: "numeric", precision: 8, scale: 2 })
  highLitersPerHour!: string

  @Column({ name: "other_mid_l_per_hr", type: "numeric", precision: 8, scale: 2, array: true })
  otherMidLitersPerHour!: string[]

  @Column({ name: "source_occurrence_count", type: "integer" })
  sourceOccurrenceCount!: number

  @Column({ name: "is_conflicted", type: "boolean" })
  isConflicted!: boolean

  @Column({ name: "unit_type_id", type: "uuid", nullable: true })
  unitTypeId!: string | null

  @Column({ name: "resolution_status", type: "text" })
  resolutionStatus!: FuelReferenceResolutionStatus

  @Column({ name: "resolution_note", type: "text", nullable: true })
  resolutionNote!: string | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
