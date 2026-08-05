import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

import { Severity } from "./database.enums"

@Entity({ name: "notifications" })
export class NotificationEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ name: "user_id", type: "uuid", nullable: true })
  userId!: string | null

  @Column({ type: "text" })
  type!: string

  @Column({ type: "enum", enum: Severity, enumName: "severity_enum" })
  severity!: Severity

  @Column({ type: "text" })
  title!: string

  @Column({ type: "text", nullable: true })
  body!: string | null

  @Column({ name: "entity_type", type: "text", nullable: true })
  entityType!: string | null

  @Column({ name: "entity_id", type: "text", nullable: true })
  entityId!: string | null

  @Column({ name: "read_at", type: "timestamptz", nullable: true })
  readAt!: Date | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
