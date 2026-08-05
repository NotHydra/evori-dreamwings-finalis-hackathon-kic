import type { MigrationInterface, QueryRunner } from "typeorm"

export class InitialSchema1785890400000 implements MigrationInterface {
  name = "InitialSchema1785890400000"

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE EXTENSION IF NOT EXISTS pgcrypto;
      CREATE EXTENSION IF NOT EXISTS citext;
      CREATE EXTENSION IF NOT EXISTS pg_trgm;

      DO $$ BEGIN CREATE TYPE activity_enum AS ENUM ('loading','hauling','supporting','dewatering'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
      DO $$ BEGIN CREATE TYPE user_role_enum AS ENUM ('admin','operator'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
      DO $$ BEGIN CREATE TYPE ingest_source_enum AS ENUM ('excel_import','manual','api_fms'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
      DO $$ BEGIN CREATE TYPE batch_status_enum AS ENUM ('uploaded','parsing','validating','needs_review','accepted','rejected','superseded'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
      DO $$ BEGIN CREATE TYPE shift_enum AS ENUM ('1','2'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
      DO $$ BEGIN CREATE TYPE severity_enum AS ENUM ('info','warning','critical'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
      DO $$ BEGIN CREATE TYPE review_status_enum AS ENUM ('pending','resolved','dismissed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
      DO $$ BEGIN CREATE TYPE period_type_enum AS ENUM ('hour','shift','day','month','year'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
      DO $$ BEGIN CREATE TYPE scope_type_enum AS ENUM ('global','contractor','contractor_activity','activity'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
      DO $$ BEGIN CREATE TYPE metric_enum AS ENUM ('fuel_liters','emission_kg','cost_idr','production_bcm'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `)

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email citext NOT NULL UNIQUE,
        password_hash text NOT NULL,
        full_name text NOT NULL,
        role user_role_enum NOT NULL,
        is_active boolean NOT NULL DEFAULT true,
        last_login_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS contractors (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        code text NOT NULL UNIQUE,
        name text NOT NULL,
        is_active boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS api_tokens (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        contractor_id uuid NOT NULL REFERENCES contractors(id),
        name text NOT NULL,
        token_hash text NOT NULL UNIQUE,
        created_by uuid NOT NULL REFERENCES users(id),
        last_used_at timestamptz,
        revoked_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS unit_types (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        code text NOT NULL UNIQUE,
        display_name text NOT NULL,
        activity activity_enum NOT NULL,
        item_class text NOT NULL,
        payload_bcm numeric(10,2),
        flow_m3_per_hr numeric(10,2),
        is_active boolean NOT NULL DEFAULT true,
        notes text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS unit_aliases (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        unit_type_id uuid NOT NULL REFERENCES unit_types(id) ON DELETE RESTRICT,
        raw_name text NOT NULL,
        normalized_name text NOT NULL,
        created_by uuid REFERENCES users(id),
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT unit_aliases_normalized_unique UNIQUE (normalized_name)
      );

      CREATE TABLE IF NOT EXISTS unit_profiles (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        unit_type_id uuid NOT NULL REFERENCES unit_types(id) ON DELETE CASCADE,
        code text NOT NULL,
        pa numeric(4,3),
        ua numeric(4,3),
        flow_m3_per_hr numeric(10,2),
        notes text,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT unit_profiles_code_unique UNIQUE (unit_type_id, code),
        CONSTRAINT unit_profiles_pa_range CHECK (pa IS NULL OR (pa > 0 AND pa <= 1)),
        CONSTRAINT unit_profiles_ua_range CHECK (ua IS NULL OR (ua > 0 AND ua <= 1))
      );

      CREATE TABLE IF NOT EXISTS spo_fuel_ranges (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        unit_type_id uuid NOT NULL REFERENCES unit_types(id) ON DELETE CASCADE,
        low_l_per_hr numeric(8,2) NOT NULL,
        mid_l_per_hr numeric(8,2) NOT NULL,
        high_l_per_hr numeric(8,2) NOT NULL,
        source_note text,
        effective_from date NOT NULL,
        effective_to date,
        created_by uuid REFERENCES users(id),
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT spo_fuel_order CHECK (low_l_per_hr <= mid_l_per_hr AND mid_l_per_hr <= high_l_per_hr)
      );

      CREATE TABLE IF NOT EXISTS spo_availability (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        activity activity_enum NOT NULL,
        pa numeric(4,3) NOT NULL,
        ua numeric(4,3) NOT NULL,
        effective_from date NOT NULL,
        effective_to date,
        created_by uuid REFERENCES users(id),
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT spo_avail_range CHECK (pa > 0 AND pa <= 1 AND ua > 0 AND ua <= 1)
      );

      CREATE TABLE IF NOT EXISTS spo_productivity (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        unit_type_id uuid NOT NULL REFERENCES unit_types(id) ON DELETE CASCADE,
        bcm_per_hr numeric(10,2) NOT NULL,
        effective_from date NOT NULL,
        effective_to date,
        created_by uuid REFERENCES users(id),
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS production_targets (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        year integer NOT NULL UNIQUE,
        target_bcm numeric(16,2) NOT NULL,
        created_by uuid REFERENCES users(id),
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS monthly_plans (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        contractor_id uuid NOT NULL REFERENCES contractors(id),
        year integer NOT NULL,
        month integer NOT NULL CHECK (month BETWEEN 1 AND 12),
        ob_target_bcm numeric(16,2) NOT NULL,
        haul_distance_km numeric(6,2) NOT NULL,
        created_by uuid REFERENCES users(id),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT monthly_plans_unique UNIQUE (contractor_id, year, month),
        CONSTRAINT monthly_plans_distance CHECK (haul_distance_km > 0.4)
      );

      CREATE TABLE IF NOT EXISTS monthly_plan_units (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        monthly_plan_id uuid NOT NULL REFERENCES monthly_plans(id) ON DELETE CASCADE,
        unit_type_id uuid NOT NULL REFERENCES unit_types(id),
        planned_qty integer NOT NULL CHECK (planned_qty >= 0),
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT monthly_plan_units_unique UNIQUE (monthly_plan_id, unit_type_id)
      );

      CREATE TABLE IF NOT EXISTS fuel_prices (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        contractor_id uuid REFERENCES contractors(id),
        price_idr_per_liter numeric(12,2) NOT NULL,
        effective_from date NOT NULL,
        effective_to date,
        source_note text,
        created_by uuid REFERENCES users(id),
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS app_settings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        key text NOT NULL,
        value jsonb NOT NULL,
        source_note text,
        effective_from date NOT NULL DEFAULT CURRENT_DATE,
        effective_to date,
        updated_by uuid REFERENCES users(id),
        created_at timestamptz NOT NULL DEFAULT now()
      );
    `)

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS ingest_batches (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        contractor_id uuid NOT NULL REFERENCES contractors(id),
        business_date date NOT NULL,
        shift shift_enum NOT NULL,
        source ingest_source_enum NOT NULL,
        status batch_status_enum NOT NULL DEFAULT 'uploaded',
        file_name text,
        file_sha256 text,
        row_count_total integer NOT NULL DEFAULT 0,
        row_count_accepted integer NOT NULL DEFAULT 0,
        row_count_rejected integer NOT NULL DEFAULT 0,
        supersedes_id uuid REFERENCES ingest_batches(id),
        imported_by uuid REFERENCES users(id),
        api_token_id uuid REFERENCES api_tokens(id),
        started_at timestamptz NOT NULL DEFAULT now(),
        completed_at timestamptz,
        CONSTRAINT ingest_batches_key_unique UNIQUE (contractor_id, business_date, shift, source)
      );

      CREATE TABLE IF NOT EXISTS raw_ingest_rows (
        id bigserial PRIMARY KEY,
        batch_id uuid NOT NULL REFERENCES ingest_batches(id) ON DELETE CASCADE,
        row_number integer NOT NULL,
        payload jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT raw_rows_unique UNIQUE (batch_id, row_number)
      );

      CREATE TABLE IF NOT EXISTS hourly_facts (
        id bigserial,
        batch_id uuid NOT NULL REFERENCES ingest_batches(id),
        contractor_id uuid NOT NULL REFERENCES contractors(id),
        unit_type_id uuid NOT NULL REFERENCES unit_types(id),
        unit_profile_id uuid REFERENCES unit_profiles(id),
        activity activity_enum NOT NULL,
        ts_hour timestamptz NOT NULL,
        business_date date NOT NULL,
        shift shift_enum NOT NULL,
        asset_id text,
        qty_units integer NOT NULL,
        operating_hours numeric(8,3) NOT NULL,
        fuel_liters numeric(14,3) NOT NULL,
        production_bcm numeric(14,3) NOT NULL DEFAULT 0,
        rit_count integer,
        shortfall_reason text,
        source ingest_source_enum NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (id, ts_hour),
        CONSTRAINT hourly_facts_nonneg CHECK (
          qty_units >= 0 AND operating_hours >= 0 AND fuel_liters >= 0 AND production_bcm >= 0
        )
      ) PARTITION BY RANGE (ts_hour);

      CREATE TABLE IF NOT EXISTS hourly_facts_2026_08 PARTITION OF hourly_facts
        FOR VALUES FROM ('2026-08-01') TO ('2026-09-01');
      CREATE TABLE IF NOT EXISTS hourly_facts_2026_09 PARTITION OF hourly_facts
        FOR VALUES FROM ('2026-09-01') TO ('2026-10-01');

      CREATE TABLE IF NOT EXISTS ingest_exceptions (
        id bigserial PRIMARY KEY,
        batch_id uuid NOT NULL REFERENCES ingest_batches(id) ON DELETE CASCADE,
        raw_row_id bigint REFERENCES raw_ingest_rows(id) ON DELETE CASCADE,
        code text NOT NULL,
        severity severity_enum NOT NULL,
        field text,
        raw_value text,
        message text NOT NULL,
        context jsonb,
        status review_status_enum NOT NULL DEFAULT 'pending',
        resolved_by uuid REFERENCES users(id),
        resolved_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS review_items (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        exception_id bigint REFERENCES ingest_exceptions(id) ON DELETE SET NULL,
        raw_name text NOT NULL,
        normalized_name text NOT NULL,
        candidates jsonb NOT NULL,
        occurrence_count integer NOT NULL DEFAULT 1,
        status review_status_enum NOT NULL DEFAULT 'pending',
        decision text,
        decided_unit_type_id uuid REFERENCES unit_types(id),
        decided_by uuid REFERENCES users(id),
        decided_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT review_items_name_unique UNIQUE (normalized_name, status)
      );
    `)

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fact_daily (
        contractor_id uuid NOT NULL REFERENCES contractors(id),
        unit_type_id uuid NOT NULL REFERENCES unit_types(id),
        activity activity_enum NOT NULL,
        business_date date NOT NULL,
        shift shift_enum,
        qty_units_avg numeric(10,2) NOT NULL,
        operating_hours numeric(12,3) NOT NULL,
        fuel_liters numeric(16,3) NOT NULL,
        production_bcm numeric(16,3) NOT NULL,
        rit_count integer,
        row_count integer NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fact_daily_unique UNIQUE NULLS NOT DISTINCT
          (contractor_id, unit_type_id, business_date, shift)
      );

      CREATE TABLE IF NOT EXISTS fact_monthly (
        contractor_id uuid NOT NULL REFERENCES contractors(id),
        unit_type_id uuid NOT NULL REFERENCES unit_types(id),
        activity activity_enum NOT NULL,
        year integer NOT NULL,
        month integer NOT NULL,
        operating_hours numeric(14,3) NOT NULL,
        fuel_liters numeric(18,3) NOT NULL,
        production_bcm numeric(18,3) NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (contractor_id, unit_type_id, year, month)
      );

      CREATE TABLE IF NOT EXISTS fr_results (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        scope_type scope_type_enum NOT NULL,
        contractor_id uuid REFERENCES contractors(id),
        activity activity_enum,
        period_type period_type_enum NOT NULL,
        period_start date NOT NULL,
        period_end date NOT NULL,
        version integer NOT NULL DEFAULT 1,
        fr_actual numeric(12,6),
        fr_baseline numeric(12,6),
        deviation_pct numeric(8,3),
        fuel_liters numeric(18,3) NOT NULL,
        production_bcm numeric(18,3),
        production_source text,
        coverage jsonb,
        provisional boolean NOT NULL DEFAULT false,
        lever_attribution jsonb,
        inputs_hash text NOT NULL,
        computed_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fr_results_unique UNIQUE NULLS NOT DISTINCT
          (scope_type, contractor_id, activity, period_type, period_start, version)
      );

      CREATE TABLE IF NOT EXISTS forecasts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        scope_type scope_type_enum NOT NULL,
        contractor_id uuid REFERENCES contractors(id),
        metric metric_enum NOT NULL,
        method text NOT NULL,
        params jsonb NOT NULL,
        fit_from date NOT NULL,
        fit_to date NOT NULL,
        horizon_days integer NOT NULL,
        points jsonb NOT NULL,
        quality jsonb,
        generated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS insights (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        layer text NOT NULL,
        scope_type scope_type_enum NOT NULL,
        scope_ref text NOT NULL,
        input_payload jsonb NOT NULL,
        payload_hash text NOT NULL,
        content jsonb NOT NULL,
        model text NOT NULL,
        prompt_version text NOT NULL,
        token_usage jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT insights_cache_unique UNIQUE (layer, scope_ref, payload_hash)
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid REFERENCES users(id),
        type text NOT NULL,
        severity severity_enum NOT NULL,
        title text NOT NULL,
        body text,
        entity_type text,
        entity_id text,
        read_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS audit_events (
        id bigserial PRIMARY KEY,
        actor_user_id uuid REFERENCES users(id),
        actor_token_id uuid REFERENCES api_tokens(id),
        action text NOT NULL,
        entity_type text NOT NULL,
        entity_id text NOT NULL,
        before_state jsonb,
        after_state jsonb,
        context jsonb,
        occurred_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS refresh_tokens (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash text NOT NULL UNIQUE,
        expires_at timestamptz NOT NULL,
        revoked_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );
    `)

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_facts_contractor_time ON hourly_facts (contractor_id, ts_hour DESC);
      CREATE INDEX IF NOT EXISTS idx_facts_activity_time ON hourly_facts (activity, ts_hour DESC);
      CREATE INDEX IF NOT EXISTS idx_facts_unit_time ON hourly_facts (unit_type_id, ts_hour DESC);
      CREATE INDEX IF NOT EXISTS idx_facts_batch ON hourly_facts (batch_id);
      CREATE INDEX IF NOT EXISTS idx_facts_date_shift ON hourly_facts (business_date, shift);
      CREATE INDEX IF NOT EXISTS idx_aliases_normalized ON unit_aliases (normalized_name);
      CREATE INDEX IF NOT EXISTS idx_aliases_unit_type ON unit_aliases (unit_type_id);
      CREATE INDEX IF NOT EXISTS idx_unit_types_activity ON unit_types (activity) WHERE is_active;
      CREATE INDEX IF NOT EXISTS idx_aliases_trgm ON unit_aliases USING gin (normalized_name gin_trgm_ops);
      CREATE INDEX IF NOT EXISTS idx_unit_types_code_trgm ON unit_types USING gin (code gin_trgm_ops);
      CREATE INDEX IF NOT EXISTS idx_exceptions_open ON ingest_exceptions (status, severity, created_at DESC)
        WHERE status = 'pending';
      CREATE INDEX IF NOT EXISTS idx_review_pending ON review_items (status, created_at DESC)
        WHERE status = 'pending';
      CREATE INDEX IF NOT EXISTS idx_batches_recent ON ingest_batches (contractor_id, business_date DESC, shift);
      CREATE INDEX IF NOT EXISTS idx_spo_fuel_current ON spo_fuel_ranges (unit_type_id, effective_from DESC)
        WHERE effective_to IS NULL;
      CREATE INDEX IF NOT EXISTS idx_prices_current ON fuel_prices (contractor_id, effective_from DESC);
      CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_events (entity_type, entity_id, occurred_at DESC);
      CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_events (actor_user_id, occurred_at DESC);
      CREATE INDEX IF NOT EXISTS idx_fr_scope_period
        ON fr_results (scope_type, contractor_id, period_type, period_start DESC);
    `)
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS refresh_tokens;
      DROP TABLE IF EXISTS audit_events;
      DROP TABLE IF EXISTS notifications;
      DROP TABLE IF EXISTS insights;
      DROP TABLE IF EXISTS forecasts;
      DROP TABLE IF EXISTS fr_results;
      DROP TABLE IF EXISTS fact_monthly;
      DROP TABLE IF EXISTS fact_daily;
      DROP TABLE IF EXISTS review_items;
      DROP TABLE IF EXISTS ingest_exceptions;
      DROP TABLE IF EXISTS hourly_facts_2026_09;
      DROP TABLE IF EXISTS hourly_facts_2026_08;
      DROP TABLE IF EXISTS hourly_facts;
      DROP TABLE IF EXISTS raw_ingest_rows;
      DROP TABLE IF EXISTS ingest_batches;
      DROP TABLE IF EXISTS app_settings;
      DROP TABLE IF EXISTS fuel_prices;
      DROP TABLE IF EXISTS monthly_plan_units;
      DROP TABLE IF EXISTS monthly_plans;
      DROP TABLE IF EXISTS production_targets;
      DROP TABLE IF EXISTS spo_productivity;
      DROP TABLE IF EXISTS spo_availability;
      DROP TABLE IF EXISTS spo_fuel_ranges;
      DROP TABLE IF EXISTS unit_profiles;
      DROP TABLE IF EXISTS unit_aliases;
      DROP TABLE IF EXISTS api_tokens;
      DROP TABLE IF EXISTS unit_types;
      DROP TABLE IF EXISTS contractors;
      DROP TABLE IF EXISTS users;

      DROP TYPE IF EXISTS metric_enum;
      DROP TYPE IF EXISTS scope_type_enum;
      DROP TYPE IF EXISTS period_type_enum;
      DROP TYPE IF EXISTS review_status_enum;
      DROP TYPE IF EXISTS severity_enum;
      DROP TYPE IF EXISTS shift_enum;
      DROP TYPE IF EXISTS batch_status_enum;
      DROP TYPE IF EXISTS ingest_source_enum;
      DROP TYPE IF EXISTS user_role_enum;
      DROP TYPE IF EXISTS activity_enum;

      DROP EXTENSION IF EXISTS pg_trgm;
      DROP EXTENSION IF EXISTS citext;
      DROP EXTENSION IF EXISTS pgcrypto;
    `)
  }
}
