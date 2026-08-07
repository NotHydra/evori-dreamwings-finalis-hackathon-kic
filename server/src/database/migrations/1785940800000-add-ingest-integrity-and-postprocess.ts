import type { MigrationInterface, QueryRunner } from "typeorm"

export class AddIngestIntegrityAndPostprocess1785940800000 implements MigrationInterface {
  name = "AddIngestIntegrityAndPostprocess1785940800000"

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS ingest_files (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        batch_id uuid NOT NULL UNIQUE REFERENCES ingest_batches(id) ON DELETE CASCADE,
        file_bytes bytea NOT NULL,
        file_name text,
        detected_mime_type text NOT NULL,
        size_bytes bigint NOT NULL CHECK (size_bytes >= 0),
        sha256 text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `)
    await queryRunner.query(
      `ALTER TABLE raw_ingest_rows ADD COLUMN IF NOT EXISTS normalized_payload jsonb`
    )
    await queryRunner.query(
      `ALTER TABLE hourly_facts ADD COLUMN IF NOT EXISTS source_raw_row_id bigint REFERENCES raw_ingest_rows(id)`
    )
    await queryRunner.query(`ALTER TABLE hourly_facts ALTER COLUMN production_bcm DROP NOT NULL`)
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS hourly_facts_source_raw_row_unique
      ON hourly_facts (source_raw_row_id, ts_hour)
      WHERE source_raw_row_id IS NOT NULL
    `)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS postprocess_jobs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        batch_id uuid NOT NULL UNIQUE REFERENCES ingest_batches(id) ON DELETE CASCADE,
        status text NOT NULL DEFAULT 'pending',
        attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
        next_run_at timestamptz NOT NULL DEFAULT now(),
        locked_at timestamptz,
        locked_by text,
        completed_at timestamptz,
        last_error_code text,
        last_error_message text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT postprocess_jobs_status_check
          CHECK (status IN ('pending', 'running', 'retry', 'complete', 'failed'))
      )
    `)
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS postprocess_jobs_queue_idx
      ON postprocess_jobs (next_run_at, created_at)
      WHERE status IN ('pending', 'retry')
    `)
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS postprocess_jobs_stale_lock_idx
      ON postprocess_jobs (locked_at)
      WHERE status = 'running'
    `)
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS raw_ingest_rows_batch_row_idx
      ON raw_ingest_rows (batch_id, row_number)
    `)
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS ingest_batches_active_queue_idx
      ON ingest_batches (status, completed_at DESC)
      WHERE status IN ('uploaded', 'parsing', 'validating', 'needs_review', 'accepted')
    `)
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS ingest_exceptions_batch_status_idx
      ON ingest_exceptions (batch_id, status, created_at DESC)
    `)
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS hourly_facts_missing_shift_idx
      ON hourly_facts (contractor_id, business_date, shift)
    `)
  }

  down(): Promise<void> {
    return Promise.reject(new Error("AddIngestIntegrityAndPostprocess is forward-only"))
  }
}
