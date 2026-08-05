import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

@Entity({ name: "api_tokens" })
export class ApiTokenEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ name: "contractor_id", type: "uuid" })
  contractorId!: string

  @Column({ type: "text" })
  name!: string

  @Column({ name: "token_hash", type: "text", unique: true })
  tokenHash!: string

  @Column({ name: "created_by", type: "uuid" })
  createdBy!: string

  @Column({ name: "last_used_at", type: "timestamptz", nullable: true })
  lastUsedAt!: Date | null

  @Column({ name: "revoked_at", type: "timestamptz", nullable: true })
  revokedAt!: Date | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
