import { Column, Entity } from "typeorm"

import { Activity, Shift } from "./database.enums"

@Entity({ name: "fact_daily" })
export class FactDailyEntity {
  @Column({ name: "contractor_id", type: "uuid", primary: true })
  contractorId!: string

  @Column({ name: "unit_type_id", type: "uuid", primary: true })
  unitTypeId!: string

  @Column({ type: "enum", enum: Activity, enumName: "activity_enum" })
  activity!: Activity

  @Column({ name: "business_date", type: "date", primary: true })
  businessDate!: string

  @Column({ type: "enum", enum: Shift, enumName: "shift_enum", primary: true, nullable: true })
  shift!: Shift | null

  @Column({ name: "qty_units_avg", type: "numeric", precision: 10, scale: 2 })
  qtyUnitsAvg!: string

  @Column({ name: "operating_hours", type: "numeric", precision: 12, scale: 3 })
  operatingHours!: string

  @Column({ name: "fuel_liters", type: "numeric", precision: 16, scale: 3 })
  fuelLiters!: string

  @Column({ name: "production_bcm", type: "numeric", precision: 16, scale: 3 })
  productionBcm!: string

  @Column({ name: "rit_count", type: "integer", nullable: true })
  ritCount!: number | null

  @Column({ name: "row_count", type: "integer" })
  rowCount!: number

  @Column({ name: "updated_at", type: "timestamptz", default: () => "now()" })
  updatedAt!: Date
}
