import type { MigrationInterface, QueryRunner } from "typeorm"

export class AddFuelReferenceEntries1785901200000 implements MigrationInterface {
  name = "AddFuelReferenceEntries1785901200000"

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fuel_reference_entries (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        source_row_number integer NOT NULL UNIQUE,
        source_code text NOT NULL,
        normalized_name text NOT NULL,
        brands text NOT NULL,
        activity_hint text,
        low_l_per_hr numeric(8,2) NOT NULL,
        mid_l_per_hr numeric(8,2) NOT NULL,
        high_l_per_hr numeric(8,2) NOT NULL,
        other_mid_l_per_hr numeric(8,2)[] NOT NULL DEFAULT '{}',
        source_occurrence_count integer NOT NULL,
        is_conflicted boolean NOT NULL,
        unit_type_id uuid REFERENCES unit_types(id) ON DELETE SET NULL,
        resolution_status text NOT NULL DEFAULT 'unmatched',
        resolution_note text,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fuel_reference_source_row_positive CHECK (source_row_number > 0),
        CONSTRAINT fuel_reference_occurrence_count_positive CHECK (source_occurrence_count > 0),
        CONSTRAINT fuel_reference_order CHECK (
          low_l_per_hr <= mid_l_per_hr AND mid_l_per_hr <= high_l_per_hr
        ),
        CONSTRAINT fuel_reference_resolution_status CHECK (
          resolution_status IN ('mapped', 'needs_review', 'unmatched')
        ),
        CONSTRAINT fuel_reference_mapping_consistency CHECK (
          (resolution_status = 'mapped') = (unit_type_id IS NOT NULL)
        )
      );

      CREATE INDEX IF NOT EXISTS idx_fuel_reference_normalized
        ON fuel_reference_entries (normalized_name);
      CREATE INDEX IF NOT EXISTS idx_fuel_reference_resolution
        ON fuel_reference_entries (resolution_status, source_row_number);
      CREATE INDEX IF NOT EXISTS idx_fuel_reference_unit_type
        ON fuel_reference_entries (unit_type_id) WHERE unit_type_id IS NOT NULL;
    `)
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fuel_reference_entries`)
  }
}
