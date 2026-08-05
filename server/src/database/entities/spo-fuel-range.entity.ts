import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

@Entity({ name: "spo_fuel_ranges" })
export class SpoFuelRangeEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ name: "unit_type_id", type: "uuid" })
  unitTypeId!: string

  @Column({ name: "low_l_per_hr", type: "numeric", precision: 8, scale: 2 })
  lowLitersPerHour!: string

  @Column({ name: "mid_l_per_hr", type: "numeric", precision: 8, scale: 2 })
  midLitersPerHour!: string

  @Column({ name: "high_l_per_hr", type: "numeric", precision: 8, scale: 2 })
  highLitersPerHour!: string

  @Column({ name: "source_note", type: "text", nullable: true })
  sourceNote!: string | null

  @Column({ name: "effective_from", type: "date" })
  effectiveFrom!: string

  @Column({ name: "effective_to", type: "date", nullable: true })
  effectiveTo!: string | null

  @Column({ name: "created_by", type: "uuid", nullable: true })
  createdBy!: string | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
