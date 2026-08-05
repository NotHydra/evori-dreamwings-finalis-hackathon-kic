import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

@Entity({ name: "fuel_prices" })
export class FuelPriceEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string

  @Column({ name: "contractor_id", type: "uuid", nullable: true })
  contractorId!: string | null

  @Column({ name: "price_idr_per_liter", type: "numeric", precision: 12, scale: 2 })
  priceIdrPerLiter!: string

  @Column({ name: "effective_from", type: "date" })
  effectiveFrom!: string

  @Column({ name: "effective_to", type: "date", nullable: true })
  effectiveTo!: string | null

  @Column({ name: "source_note", type: "text", nullable: true })
  sourceNote!: string | null

  @Column({ name: "created_by", type: "uuid", nullable: true })
  createdBy!: string | null

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date
}
