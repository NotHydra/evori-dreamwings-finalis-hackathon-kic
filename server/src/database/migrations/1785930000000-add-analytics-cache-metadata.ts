import type { MigrationInterface, QueryRunner } from "typeorm"

export class AddAnalyticsCacheMetadata1785930000000 implements MigrationInterface {
  name = "AddAnalyticsCacheMetadata1785930000000"

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE forecasts
        ADD COLUMN IF NOT EXISTS inputs_hash text,
        ADD COLUMN IF NOT EXISTS source_from date,
        ADD COLUMN IF NOT EXISTS source_to date,
        ADD COLUMN IF NOT EXISTS activity activity_enum;
      CREATE INDEX IF NOT EXISTS idx_forecasts_scope_generated
        ON forecasts (scope_type, contractor_id, generated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_fuel_prices_effective
        ON fuel_prices (contractor_id, effective_from DESC);
    `)
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS idx_forecasts_scope_generated;
      DROP INDEX IF EXISTS idx_fuel_prices_effective;
      ALTER TABLE forecasts
        DROP COLUMN IF EXISTS inputs_hash,
        DROP COLUMN IF EXISTS source_from,
        DROP COLUMN IF EXISTS source_to,
        DROP COLUMN IF EXISTS activity;
    `)
  }
}
