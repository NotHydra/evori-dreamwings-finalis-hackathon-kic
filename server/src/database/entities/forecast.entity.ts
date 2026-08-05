import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

import { Activity, Metric, ScopeType } from "./database.enums"

@Entity({ name: "forecasts" })
export class ForecastEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ name: "scope_type", type: "enum", enum: ScopeType, enumName: "scope_type_enum" })
  scopeType!: ScopeType

  @Column({ name: "contractor_id", type: "uuid", nullable: true })
  contractorId!: string | null

  @Column({ type: "enum", enum: Activity, enumName: "activity_enum", nullable: true })
  activity!: Activity | null

  @Column({ name: "metric", type: "enum", enum: Metric, enumName: "metric_enum" })
  metric!: Metric

  @Column({ type: "text" })
  method!: string

  @Column({ type: "jsonb" })
  params!: Record<string, unknown>

  @Column({ name: "fit_from", type: "date" })
  fitFrom!: string

  @Column({ name: "fit_to", type: "date" })
  fitTo!: string

  @Column({ name: "horizon_days", type: "integer" })
  horizonDays!: number

  @Column({ type: "jsonb" })
  points!: unknown[]

  @Column({ type: "jsonb", nullable: true })
  quality!: Record<string, number> | null

  @Column({ name: "inputs_hash", type: "text", nullable: true })
  inputsHash!: string | null

  @Column({ name: "model_version", type: "text", nullable: true })
  modelVersion!: string | null

  @Column({ name: "artifact_hash", type: "text", nullable: true })
  artifactHash!: string | null

  @Column({ type: "jsonb", nullable: true })
  provenance!: Record<string, unknown> | null

  @Column({ name: "source_from", type: "date", nullable: true })
  sourceFrom!: string | null

  @Column({ name: "source_to", type: "date", nullable: true })
  sourceTo!: string | null

  @Column({ name: "generated_at", type: "timestamptz", default: () => "now()" })
  generatedAt!: Date
}
