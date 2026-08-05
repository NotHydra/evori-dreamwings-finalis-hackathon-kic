import type { MigrationInterface, QueryRunner } from "typeorm"

export class AddInsightMetadata1785933600000 implements MigrationInterface {
  name = "AddInsightMetadata1785933600000"

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE insights
        ADD COLUMN IF NOT EXISTS requested_by uuid REFERENCES users(id),
        ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'deterministic_fallback',
        ADD COLUMN IF NOT EXISTS provenance jsonb,
        ADD COLUMN IF NOT EXISTS payload_metadata jsonb;
      CREATE INDEX IF NOT EXISTS idx_insights_requested_by_created
        ON insights (requested_by, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_insights_scope_created
        ON insights (layer, scope_ref, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_notifications_user_created
        ON notifications (user_id, created_at DESC);
    `)
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS idx_notifications_user_created;
      DROP INDEX IF EXISTS idx_insights_scope_created;
      DROP INDEX IF EXISTS idx_insights_requested_by_created;
      ALTER TABLE insights
        DROP COLUMN IF EXISTS payload_metadata,
        DROP COLUMN IF EXISTS provenance,
        DROP COLUMN IF EXISTS source,
        DROP COLUMN IF EXISTS requested_by;
    `)
  }
}
