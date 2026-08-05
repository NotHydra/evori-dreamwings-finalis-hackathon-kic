import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

import { Activity, PeriodType, ScopeType } from "./database.enums"

@Entity({ name: "fr_results" })
export class FrResultEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ name: "scope_type", type: "enum", enum: ScopeType, enumName: "scope_type_enum" })
  scopeType!: ScopeType

  @Column({ name: "contractor_id", type: "uuid", nullable: true })
  contractorId!: string | null

  @Column({ type: "enum", enum: Activity, enumName: "activity_enum", nullable: true })
  activity!: Activity | null

  @Column({ name: "period_type", type: "enum", enum: PeriodType, enumName: "period_type_enum" })
  periodType!: PeriodType

  @Column({ name: "period_start", type: "date" })
  periodStart!: string

  @Column({ name: "period_end", type: "date" })
  periodEnd!: string

  @Column({ type: "integer", default: 1 })
  version!: number

  @Column({ name: "fr_actual", type: "numeric", precision: 12, scale: 6, nullable: true })
  frActual!: string | null

  @Column({ name: "fr_baseline", type: "numeric", precision: 12, scale: 6, nullable: true })
  frBaseline!: string | null

  @Column({ name: "deviation_pct", type: "numeric", precision: 8, scale: 3, nullable: true })
  deviationPct!: string | null

  @Column({ name: "fuel_liters", type: "numeric", precision: 18, scale: 3 })
  fuelLiters!: string

  @Column({ name: "production_bcm", type: "numeric", precision: 18, scale: 3, nullable: true })
  productionBcm!: string | null

  @Column({ name: "production_source", type: "text", nullable: true })
  productionSource!: "hauling" | "loading" | null

  @Column({ type: "jsonb", nullable: true })
  coverage!: CoverageMetadata | null

  @Column({ type: "boolean", default: false })
  provisional!: boolean

  @Column({ name: "lever_attribution", type: "jsonb", nullable: true })
  leverAttribution!: Record<string, unknown> | null

  @Column({ name: "inputs_hash", type: "text" })
  inputsHash!: string

  @Column({ name: "computed_at", type: "timestamptz", default: () => "now()" })
  computedAt!: Date
}

export interface CoverageMetadata {
  expectedBatches: number
  presentBatches: number
  ratio: number
  floor: number
}
