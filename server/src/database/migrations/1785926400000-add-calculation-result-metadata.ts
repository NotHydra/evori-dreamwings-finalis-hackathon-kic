import type { MigrationInterface, QueryRunner } from "typeorm"

export class AddCalculationResultMetadata1785926400000 implements MigrationInterface {
  name = "AddCalculationResultMetadata1785926400000"

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fr_results
        ADD COLUMN IF NOT EXISTS production_source text,
        ADD COLUMN IF NOT EXISTS coverage jsonb,
        ADD COLUMN IF NOT EXISTS provisional boolean NOT NULL DEFAULT false
    `)
    await queryRunner.query(`ALTER TABLE fr_results ALTER COLUMN production_bcm DROP NOT NULL`)
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_fr_latest_lookup
      ON fr_results (scope_type, contractor_id, activity, period_type, period_start, version DESC)
    `)
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_fr_latest_lookup`)
    await queryRunner.query(`
      ALTER TABLE fr_results
        DROP COLUMN IF EXISTS provisional,
        DROP COLUMN IF EXISTS coverage,
        DROP COLUMN IF EXISTS production_source
    `)
  }
}
