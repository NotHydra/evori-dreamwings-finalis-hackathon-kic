import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

@Entity({ name: "unit_profiles" })
export class UnitProfileEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ name: "unit_type_id", type: "uuid" })
  unitTypeId!: string

  @Column({ type: "text" })
  code!: string

  @Column({ type: "numeric", precision: 4, scale: 3, nullable: true })
  pa!: string | null

  @Column({ type: "numeric", precision: 4, scale: 3, nullable: true })
  ua!: string | null

  @Column({ name: "flow_m3_per_hr", type: "numeric", precision: 10, scale: 2, nullable: true })
  flowM3PerHr!: string | null

  @Column({ type: "text", nullable: true })
  notes!: string | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
