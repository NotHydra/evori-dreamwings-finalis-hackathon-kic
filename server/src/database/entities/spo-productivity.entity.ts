import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

@Entity({ name: "spo_productivity" })
export class SpoProductivityEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ name: "unit_type_id", type: "uuid" })
  unitTypeId!: string

  @Column({ name: "bcm_per_hr", type: "numeric", precision: 10, scale: 2 })
  bcmPerHour!: string

  @Column({ name: "effective_from", type: "date" })
  effectiveFrom!: string

  @Column({ name: "effective_to", type: "date", nullable: true })
  effectiveTo!: string | null

  @Column({ name: "created_by", type: "uuid", nullable: true })
  createdBy!: string | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
