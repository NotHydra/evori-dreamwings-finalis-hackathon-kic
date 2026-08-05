import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

@Entity({ name: "production_targets" })
export class ProductionTargetEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ type: "integer", unique: true })
  year!: number

  @Column({ name: "target_bcm", type: "numeric", precision: 16, scale: 2 })
  targetBcm!: string

  @Column({ name: "created_by", type: "uuid", nullable: true })
  createdBy!: string | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
