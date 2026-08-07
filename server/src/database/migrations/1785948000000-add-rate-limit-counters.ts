import type { MigrationInterface, QueryRunner } from "typeorm"

export class AddRateLimitCounters1785948000000 implements MigrationInterface {
  name = "AddRateLimitCounters1785948000000"

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS rate_limit_counters (
        bucket_key text NOT NULL,
        window_start timestamptz NOT NULL,
        request_count integer NOT NULL,
        PRIMARY KEY (bucket_key, window_start)
      )
    `)
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_rate_limit_counters_window ON rate_limit_counters (window_start)`
    )
    const role = process.env.DATABASE_APP_ROLE?.trim() || "kideco_app"
    if (!/^[a-z_][a-z0-9_]*$/.test(role)) throw new Error("Database role name is invalid")
    await queryRunner.query(
      `GRANT SELECT, INSERT, UPDATE, DELETE ON rate_limit_counters TO "${role}"`
    )
  }

  down(): Promise<void> {
    return Promise.reject(new Error("Forward-only migration: rate-limit history is retained"))
  }
}
