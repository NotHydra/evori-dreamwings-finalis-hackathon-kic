import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

import { Activity } from "./database.enums"

@Entity({ name: "spo_availability" })
export class SpoAvailabilityEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ type: "enum", enum: Activity, enumName: "activity_enum" })
  activity!: Activity

  @Column({ type: "numeric", precision: 4, scale: 3 })
  pa!: string

  @Column({ type: "numeric", precision: 4, scale: 3 })
  ua!: string

  @Column({ name: "effective_from", type: "date" })
  effectiveFrom!: string

  @Column({ name: "effective_to", type: "date", nullable: true })
  effectiveTo!: string | null

  @Column({ name: "created_by", type: "uuid", nullable: true })
  createdBy!: string | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
