import type { MigrationInterface, QueryRunner } from "typeorm"

export class AllowInvalidFuelReferenceSourceRanges1785904800000 implements MigrationInterface {
  name = "AllowInvalidFuelReferenceSourceRanges1785904800000"

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fuel_reference_entries
      DROP CONSTRAINT IF EXISTS fuel_reference_order
    `)
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fuel_reference_entries
      ADD CONSTRAINT fuel_reference_order CHECK (
        low_l_per_hr <= mid_l_per_hr AND mid_l_per_hr <= high_l_per_hr
      )
    `)
  }
}
