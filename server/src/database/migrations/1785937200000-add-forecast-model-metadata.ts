import type { MigrationInterface, QueryRunner } from "typeorm"

export class AddForecastModelMetadata1785937200000 implements MigrationInterface {
  name = "AddForecastModelMetadata1785937200000"

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE forecasts
        ADD COLUMN IF NOT EXISTS model_version text,
        ADD COLUMN IF NOT EXISTS artifact_hash text,
        ADD COLUMN IF NOT EXISTS provenance jsonb;
    `)
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE forecasts
        DROP COLUMN IF EXISTS model_version,
        DROP COLUMN IF EXISTS artifact_hash,
        DROP COLUMN IF EXISTS provenance;
    `)
  }
}
