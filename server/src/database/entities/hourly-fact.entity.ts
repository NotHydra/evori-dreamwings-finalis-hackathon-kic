import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

import { Activity, IngestSource, Shift } from "./database.enums"

@Entity({ name: "hourly_facts" })
export class HourlyFactEntity {
  @PrimaryGeneratedColumn({ type: "bigint" })
  id!: string

  @Column({ name: "batch_id", type: "uuid" })
  batchId!: string

  @Column({ name: "source_raw_row_id", type: "bigint", nullable: true })
  sourceRawRowId!: string | null

  @Column({ name: "contractor_id", type: "uuid" })
  contractorId!: string

  @Column({ name: "unit_type_id", type: "uuid" })
  unitTypeId!: string

  @Column({ name: "unit_profile_id", type: "uuid", nullable: true })
  unitProfileId!: string | null

  @Column({ type: "enum", enum: Activity, enumName: "activity_enum" })
  activity!: Activity

  @Column({ name: "ts_hour", type: "timestamptz" })
  tsHour!: Date

  @Column({ name: "business_date", type: "date" })
  businessDate!: string

  @Column({ type: "enum", enum: Shift, enumName: "shift_enum" })
  shift!: Shift

  @Column({ name: "asset_id", type: "text", nullable: true })
  assetId!: string | null

  @Column({ name: "qty_units", type: "integer" })
  qtyUnits!: number

  @Column({ name: "operating_hours", type: "numeric", precision: 8, scale: 3 })
  operatingHours!: string

  @Column({ name: "fuel_liters", type: "numeric", precision: 14, scale: 3 })
  fuelLiters!: string

  @Column({ name: "production_bcm", type: "numeric", precision: 14, scale: 3, nullable: true })
  productionBcm!: string | null

  @Column({ name: "rit_count", type: "integer", nullable: true })
  ritCount!: number | null

  @Column({ name: "shortfall_reason", type: "text", nullable: true })
  shortfallReason!: string | null

  @Column({ type: "enum", enum: IngestSource, enumName: "ingest_source_enum" })
  source!: IngestSource

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
