import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

@Entity({ name: "refresh_tokens" })
export class RefreshTokenEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ name: "user_id", type: "uuid" })
  userId!: string

  @Column({ name: "token_hash", type: "text", unique: true })
  tokenHash!: string

  @Column({ name: "expires_at", type: "timestamptz" })
  expiresAt!: Date

  @Column({ name: "revoked_at", type: "timestamptz", nullable: true })
  revokedAt!: Date | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
