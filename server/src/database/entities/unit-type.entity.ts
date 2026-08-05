import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

import { Activity } from "./database.enums"

@Entity({ name: "unit_types" })
export class UnitTypeEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ type: "text", unique: true })
  code!: string

  @Column({ name: "display_name", type: "text" })
  displayName!: string

  @Column({ type: "enum", enum: Activity, enumName: "activity_enum" })
  activity!: Activity

  @Column({ name: "item_class", type: "text" })
  itemClass!: string

  @Column({ name: "payload_bcm", type: "numeric", precision: 10, scale: 2, nullable: true })
  payloadBcm!: string | null

  @Column({ name: "flow_m3_per_hr", type: "numeric", precision: 10, scale: 2, nullable: true })
  flowM3PerHr!: string | null

  @Column({ name: "is_active", type: "boolean", default: true })
  isActive!: boolean

  @Column({ type: "text", nullable: true })
  notes!: string | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date

  @Column({ name: "updated_at", type: "timestamptz", default: () => "now()" })
  updatedAt!: Date
}
