import { Column, Entity } from "typeorm"

import { Activity } from "./database.enums"

@Entity({ name: "fact_monthly" })
export class FactMonthlyEntity {
  @Column({ name: "contractor_id", type: "uuid", primary: true })
  contractorId!: string

  @Column({ name: "unit_type_id", type: "uuid", primary: true })
  unitTypeId!: string

  @Column({ type: "enum", enum: Activity, enumName: "activity_enum" })
  activity!: Activity

  @Column({ type: "integer", primary: true })
  year!: number

  @Column({ type: "integer", primary: true })
  month!: number

  @Column({ name: "operating_hours", type: "numeric", precision: 14, scale: 3 })
  operatingHours!: string

  @Column({ name: "fuel_liters", type: "numeric", precision: 18, scale: 3 })
  fuelLiters!: string

  @Column({ name: "production_bcm", type: "numeric", precision: 18, scale: 3 })
  productionBcm!: string

  @Column({ name: "updated_at", type: "timestamptz", default: () => "now()" })
  updatedAt!: Date
}
