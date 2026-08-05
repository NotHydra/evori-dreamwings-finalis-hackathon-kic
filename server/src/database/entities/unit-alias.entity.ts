import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

@Entity({ name: "unit_aliases" })
export class UnitAliasEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ name: "unit_type_id", type: "uuid" })
  unitTypeId!: string

  @Column({ name: "raw_name", type: "text" })
  rawName!: string

  @Column({ name: "normalized_name", type: "text", unique: true })
  normalizedName!: string

  @Column({ name: "created_by", type: "uuid", nullable: true })
  createdBy!: string | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
