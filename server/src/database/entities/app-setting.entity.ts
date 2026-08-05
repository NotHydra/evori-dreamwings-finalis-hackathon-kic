import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

@Entity({ name: "app_settings" })
export class AppSettingEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ type: "text" })
  key!: string

  @Column({ type: "jsonb" })
  value!: unknown

  @Column({ name: "source_note", type: "text", nullable: true })
  sourceNote!: string | null

  @Column({ name: "effective_from", type: "date", default: () => "CURRENT_DATE" })
  effectiveFrom!: string

  @Column({ name: "effective_to", type: "date", nullable: true })
  effectiveTo!: string | null

  @Column({ name: "updated_by", type: "uuid", nullable: true })
  updatedBy!: string | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
