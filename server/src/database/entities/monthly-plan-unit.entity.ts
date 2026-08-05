import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

@Entity({ name: "monthly_plan_units" })
export class MonthlyPlanUnitEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ name: "monthly_plan_id", type: "uuid" })
  monthlyPlanId!: string

  @Column({ name: "unit_type_id", type: "uuid" })
  unitTypeId!: string

  @Column({ name: "planned_qty", type: "integer" })
  plannedQty!: number

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
