import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

@Entity({ name: "monthly_plans" })
export class MonthlyPlanEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ name: "contractor_id", type: "uuid" })
  contractorId!: string

  @Column({ type: "integer" })
  year!: number

  @Column({ type: "integer" })
  month!: number

  @Column({ name: "ob_target_bcm", type: "numeric", precision: 16, scale: 2 })
  obTargetBcm!: string

  @Column({ name: "haul_distance_km", type: "numeric", precision: 6, scale: 2 })
  haulDistanceKm!: string

  @Column({ name: "created_by", type: "uuid", nullable: true })
  createdBy!: string | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date

  @Column({ name: "updated_at", type: "timestamptz", default: () => "now()" })
  updatedAt!: Date
}
