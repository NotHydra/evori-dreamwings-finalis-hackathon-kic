import type { MigrationInterface, QueryRunner } from "typeorm"

export class AddIngestIdempotencyAndReplacements1785912000000 implements MigrationInterface {
  name = "AddIngestIdempotencyAndReplacements1785912000000"

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE ingest_batches ADD COLUMN IF NOT EXISTS idempotency_key text`
    )
    await queryRunner.query(
      `ALTER TABLE ingest_batches DROP CONSTRAINT IF EXISTS ingest_batches_key_unique`
    )
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS ingest_batches_active_key_unique
      ON ingest_batches (contractor_id, business_date, shift, source)
      WHERE status <> 'superseded'
    `)
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS ingest_batches_fms_idempotency_unique
      ON ingest_batches (source, idempotency_key)
      WHERE source = 'api_fms' AND idempotency_key IS NOT NULL
    `)
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS ingest_batches_fms_idempotency_unique`)
    await queryRunner.query(`DROP INDEX IF EXISTS ingest_batches_active_key_unique`)
    await queryRunner.query(`ALTER TABLE ingest_batches DROP COLUMN IF EXISTS idempotency_key`)
    await queryRunner.query(
      `ALTER TABLE ingest_batches ADD CONSTRAINT ingest_batches_key_unique UNIQUE (contractor_id, business_date, shift, source)`
    )
  }
}
