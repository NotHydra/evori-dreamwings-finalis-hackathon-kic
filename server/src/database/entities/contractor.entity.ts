import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

@Entity({ name: "contractors" })
export class ContractorEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ type: "text", unique: true })
  code!: string

  @Column({ type: "text" })
  name!: string

  @Column({ name: "is_active", type: "boolean", default: true })
  isActive!: boolean

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date

  @Column({ name: "updated_at", type: "timestamptz", default: () => "now()" })
  updatedAt!: Date
}
