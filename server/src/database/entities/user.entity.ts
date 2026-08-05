import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

import { UserRole } from "./database.enums"

@Entity({ name: "users" })
export class UserEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ type: "citext", unique: true })
  email!: string

  @Column({ name: "password_hash", type: "text" })
  passwordHash!: string

  @Column({ name: "full_name", type: "text" })
  fullName!: string

  @Column({ type: "enum", enum: UserRole, enumName: "user_role_enum" })
  role!: UserRole

  @Column({ name: "is_active", type: "boolean", default: true })
  isActive!: boolean

  @Column({ name: "last_login_at", type: "timestamptz", nullable: true })
  lastLoginAt!: Date | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date

  @Column({ name: "updated_at", type: "timestamptz", default: () => "now()" })
  updatedAt!: Date
}
