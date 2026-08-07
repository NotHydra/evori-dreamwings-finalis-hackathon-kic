# Data Model

> **Purpose** — The physical database design: entity relationships, PostgreSQL DDL, the fact grain, indexing, aggregation strategy, and seed data.
> **Read this if** — you are writing a migration, a repository/entity class, or a query.
> **Depends on** — [`02-domain-model-and-glossary.md`](./02-domain-model-and-glossary.md) for entity meaning and constants.
> **Defines** — all tables, keys, constraints, indexes, roll-up tables, seeding rules.

---

## §1 Design principles

| #   | Principle                                                                                                                                                |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | **Raw input is immutable.** Verbatim payloads are stored separately from parsed facts and are never updated `[02 §6 I5]`.                                |
| P2  | **Reference data is effect-dated.** SPO values, prices, and settings carry `effective_from` / `effective_to` so history stays reproducible `[02 §6 I7]`. |
| P3  | **Facts are append-only.** Corrections create a new batch that supersedes the old one; rows are not edited in place.                                     |
| P4  | **Every fact traces to a batch, and every batch to an actor.**                                                                                           |
| P5  | **Money and physical quantities use `numeric`, never floating point**, except where a ratio is a derived display value.                                  |
| P6  | **All timestamps are `timestamptz`,** stored in UTC. Business dates and shifts are stored explicitly because a shift crosses midnight.                   |

## §2 Entity relationship diagram

```mermaid
erDiagram
    USERS ||--o{ AUDIT_EVENTS : performs
    USERS ||--o{ INGEST_BATCHES : imports
    USERS ||--o{ REVIEW_ITEMS : decides

    CONTRACTORS ||--o{ MONTHLY_PLANS : has
    MONTHLY_PLANS ||--o{ MONTHLY_PLAN_UNITS : "plans population"
    UNIT_TYPES ||--o{ MONTHLY_PLAN_UNITS : "planned as"
    CONTRACTORS ||--o{ INGEST_BATCHES : supplies
    CONTRACTORS ||--o{ HOURLY_FACTS : operates
    CONTRACTORS ||--o{ FUEL_PRICES : "priced by"
    CONTRACTORS ||--o{ API_TOKENS : "authenticates via"

    UNIT_TYPES ||--o{ UNIT_ALIASES : "known as"
    UNIT_TYPES ||--o{ UNIT_PROFILES : "varies into"
    UNIT_TYPES ||--o{ FUEL_REFERENCE_ENTRIES : "deterministically maps"
    UNIT_TYPES ||--o{ SPO_FUEL_RANGES : "referenced by"
    UNIT_TYPES ||--o{ SPO_PRODUCTIVITY : "referenced by"
    UNIT_TYPES ||--o{ HOURLY_FACTS : classifies
    UNIT_TYPES ||--o{ REVIEW_ITEMS : "resolved to"

    INGEST_BATCHES ||--o{ RAW_INGEST_ROWS : contains
    INGEST_BATCHES ||--o{ HOURLY_FACTS : produces
    INGEST_BATCHES ||--o{ INGEST_EXCEPTIONS : raises
    RAW_INGEST_ROWS ||--o{ INGEST_EXCEPTIONS : "source of"
    INGEST_EXCEPTIONS ||--o| REVIEW_ITEMS : escalates

    HOURLY_FACTS }o--o| UNIT_PROFILES : "may specify"

    MONTHLY_PLANS ||--o{ FR_RESULTS : "baselines"
    FR_RESULTS ||--o{ INSIGHTS : "explained by"
    FR_RESULTS ||--o{ FORECASTS : "projected from"

    SPO_AVAILABILITY }o--|| ACTIVITY_ENUM : "parameterises"
```

## §3 The fact grain

```
one row of hourly_facts = (contractor, unit_type, hour)
```

Carrying: units operating, operating hours, fuel liters, production BCM, rit count, optional shortfall reason, optional `asset_id` FMS hook `[02 §4.3]`.

**Volume estimate.** ~800 unit-type/contractor combinations × 24 h ≈ 19,200 rows/day ≈ **576,000 rows/month**. This drives the partitioning and roll-up strategy in §7.

## §4 Enumerations

```sql
CREATE TYPE activity_enum      AS ENUM ('loading','hauling','supporting','dewatering');
CREATE TYPE user_role_enum     AS ENUM ('admin','operator');
CREATE TYPE ingest_source_enum AS ENUM ('excel_import','manual','api_fms');
CREATE TYPE batch_status_enum  AS ENUM ('uploaded','parsing','validating','needs_review','accepted','rejected','superseded');
CREATE TYPE shift_enum         AS ENUM ('1','2');
CREATE TYPE severity_enum      AS ENUM ('info','warning','critical');
CREATE TYPE review_status_enum AS ENUM ('pending','resolved','dismissed');
CREATE TYPE period_type_enum   AS ENUM ('hour','shift','day','month','year');
CREATE TYPE scope_type_enum    AS ENUM ('global','contractor','contractor_activity','activity');
CREATE TYPE metric_enum        AS ENUM ('fuel_liters','emission_kg','cost_idr','production_bcm');
```

> `user_role_enum` uses `operator` as the stored value for the **Operator/Analis** role `[02 §1]`.

## §5 Master data and reference tables

### §5.1 Identity and organisation

```sql
CREATE TABLE users (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email          citext NOT NULL UNIQUE,
    password_hash  text NOT NULL,
    full_name      text NOT NULL,
    role           user_role_enum NOT NULL,
    is_active      boolean NOT NULL DEFAULT true,
    last_login_at  timestamptz,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE contractors (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code        text NOT NULL UNIQUE,          -- short code used in file names and UI
    name        text NOT NULL,
    is_active   boolean NOT NULL DEFAULT true,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE api_tokens (                       -- FMS push credentials, one per contractor integration
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    contractor_id uuid NOT NULL REFERENCES contractors(id),
    name          text NOT NULL,
    token_hash    text NOT NULL UNIQUE,         -- store hash only
    created_by    uuid NOT NULL REFERENCES users(id),
    last_used_at  timestamptz,
    revoked_at    timestamptz,
    created_at    timestamptz NOT NULL DEFAULT now()
);
```

### §5.2 Unit master data

```sql
CREATE TABLE unit_types (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code           text NOT NULL UNIQUE,        -- canonical, e.g. 'PC2000-8', 'HD7857'
    display_name   text NOT NULL,
    activity       activity_enum NOT NULL,      -- invariant I9: exactly one activity
    item_class     text NOT NULL,               -- 'Excavator OB', 'Dump Truck OB', 'Water Pump', ...
    payload_bcm    numeric(10,2),               -- haulers only
    flow_m3_per_hr numeric(10,2),               -- dewatering pumps only; the meaningful identity per [expert #1]
    is_active      boolean NOT NULL DEFAULT true,
    notes          text,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE unit_aliases (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_type_id    uuid NOT NULL REFERENCES unit_types(id) ON DELETE RESTRICT,
    raw_name        text NOT NULL,              -- exactly as seen in contractor data
    normalized_name text NOT NULL,              -- output of the normalization algorithm [05 §3]
    created_by      uuid REFERENCES users(id),  -- null = seeded
    created_at      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT unit_aliases_normalized_unique UNIQUE (normalized_name)
);

-- Audit-preserving source catalogue; a reference spelling is not automatically a canonical unit type
CREATE TABLE fuel_reference_entries (
    id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    source_row_number       integer NOT NULL UNIQUE,
    source_code             text NOT NULL,
    normalized_name         text NOT NULL,
    brands                  text NOT NULL,
    activity_hint           text,               -- retained verbatim; never treated as authoritative
    low_l_per_hr            numeric(8,2) NOT NULL,
    mid_l_per_hr            numeric(8,2) NOT NULL,
    high_l_per_hr           numeric(8,2) NOT NULL,
    other_mid_l_per_hr      numeric(8,2)[] NOT NULL DEFAULT '{}',
    source_occurrence_count integer NOT NULL,
    is_conflicted           boolean NOT NULL,
    unit_type_id            uuid REFERENCES unit_types(id) ON DELETE SET NULL,
    resolution_status       text NOT NULL DEFAULT 'unmatched',
    resolution_note         text,
    created_at              timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT fuel_reference_source_row_positive CHECK (source_row_number > 0),
    CONSTRAINT fuel_reference_occurrence_count_positive CHECK (source_occurrence_count > 0),
    CONSTRAINT fuel_reference_resolution_status CHECK (
        resolution_status IN ('mapped', 'needs_review', 'unmatched')
    ),
    CONSTRAINT fuel_reference_mapping_consistency CHECK (
        (resolution_status = 'mapped') = (unit_type_id IS NOT NULL)
    )
);

-- Same name, different operating parameters -> split into profiles [expert #1]
CREATE TABLE unit_profiles (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_type_id    uuid NOT NULL REFERENCES unit_types(id) ON DELETE CASCADE,
    code            text NOT NULL,              -- e.g. 'KSB-1'
    pa              numeric(4,3),               -- overrides SPO availability when present
    ua              numeric(4,3),
    flow_m3_per_hr  numeric(10,2),
    notes           text,
    created_at      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT unit_profiles_code_unique UNIQUE (unit_type_id, code),
    CONSTRAINT unit_profiles_pa_range CHECK (pa IS NULL OR (pa > 0 AND pa <= 1)),
    CONSTRAINT unit_profiles_ua_range CHECK (ua IS NULL OR (ua > 0 AND ua <= 1))
);
```

### §5.3 SPO reference data (effect-dated)

```sql
CREATE TABLE spo_fuel_ranges (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_type_id  uuid NOT NULL REFERENCES unit_types(id) ON DELETE CASCADE,
    low_l_per_hr  numeric(8,2) NOT NULL,
    mid_l_per_hr  numeric(8,2) NOT NULL,        -- the 'Average' column; the value used by the engine
    high_l_per_hr numeric(8,2) NOT NULL,
    source_note   text,                          -- e.g. 'Ref_fuel row 187; conflicts: 68,77'
    effective_from date NOT NULL,
    effective_to   date,                         -- null = current
    created_by     uuid REFERENCES users(id),
    created_at     timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT spo_fuel_order CHECK (low_l_per_hr <= mid_l_per_hr AND mid_l_per_hr <= high_l_per_hr)
);

CREATE TABLE spo_availability (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    activity       activity_enum NOT NULL,
    pa             numeric(4,3) NOT NULL,
    ua             numeric(4,3) NOT NULL,
    effective_from date NOT NULL,
    effective_to   date,
    created_by     uuid REFERENCES users(id),
    created_at     timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT spo_avail_range CHECK (pa > 0 AND pa <= 1 AND ua > 0 AND ua <= 1)
);

CREATE TABLE spo_productivity (                  -- loaders; haulers are computed from the cycle-time curve [06 §5]
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_type_id    uuid NOT NULL REFERENCES unit_types(id) ON DELETE CASCADE,
    bcm_per_hr      numeric(10,2) NOT NULL,
    effective_from  date NOT NULL,
    effective_to    date,
    created_by      uuid REFERENCES users(id),
    created_at      timestamptz NOT NULL DEFAULT now()
);
```

### §5.4 Plans, prices, settings

```sql
CREATE TABLE production_targets (               -- annual, the FR denominator [02 §5.1]
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    year           integer NOT NULL UNIQUE,
    target_bcm     numeric(16,2) NOT NULL,      -- 86930000 for 2026; NO multiplier applied
    created_by     uuid REFERENCES users(id),
    created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE monthly_plans (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    contractor_id     uuid NOT NULL REFERENCES contractors(id),
    year              integer NOT NULL,
    month             integer NOT NULL CHECK (month BETWEEN 1 AND 12),
    ob_target_bcm     numeric(16,2) NOT NULL,
    haul_distance_km  numeric(6,2) NOT NULL,    -- one-way, locked for the month [expert #2]
    created_by        uuid REFERENCES users(id),
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT monthly_plans_unique UNIQUE (contractor_id, year, month),
    CONSTRAINT monthly_plans_distance CHECK (haul_distance_km > 0.4)  -- cycle-time model floor [06 §5]
);

-- Planned equipment population per unit type for the month.
-- Required as the q_plan input to the baseline FR calculation [06 §6.1].
-- The expert notes the monthly plan already accounts for the contractor's
-- population and unit condition, which is what makes it the anti-manipulation
-- anchor [expert #2].
CREATE TABLE monthly_plan_units (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    monthly_plan_id uuid NOT NULL REFERENCES monthly_plans(id) ON DELETE CASCADE,
    unit_type_id    uuid NOT NULL REFERENCES unit_types(id),
    planned_qty     integer NOT NULL CHECK (planned_qty >= 0),
    created_at      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT monthly_plan_units_unique UNIQUE (monthly_plan_id, unit_type_id)
);

CREATE TABLE fuel_prices (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    contractor_id       uuid REFERENCES contractors(id),   -- null = applies to all contractors
    price_idr_per_liter numeric(12,2) NOT NULL,
    effective_from      date NOT NULL,
    effective_to        date,
    source_note         text,
    created_by          uuid REFERENCES users(id),
    created_at          timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app_settings (                     -- typed key/value with history
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    key            text NOT NULL,               -- 'emission_factor_kg_co2e_per_liter', 'shift_1_start', ...
    value          jsonb NOT NULL,
    source_note    text,                        -- citation for factors
    effective_from date NOT NULL DEFAULT CURRENT_DATE,
    effective_to   date,
    updated_by     uuid REFERENCES users(id),
    created_at     timestamptz NOT NULL DEFAULT now()
);
```

## §6 Ingest and fact tables

### §6.1 Batches and raw payloads

```sql
CREATE TABLE ingest_batches (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    contractor_id      uuid NOT NULL REFERENCES contractors(id),
    business_date      date NOT NULL,           -- the date the shift belongs to
    shift              shift_enum NOT NULL,
    source             ingest_source_enum NOT NULL,
    status             batch_status_enum NOT NULL DEFAULT 'uploaded',
    file_name          text,
    file_sha256        text,                    -- duplicate-file detection
    row_count_total    integer NOT NULL DEFAULT 0,
    row_count_accepted integer NOT NULL DEFAULT 0,
    row_count_rejected integer NOT NULL DEFAULT 0,
    supersedes_id      uuid REFERENCES ingest_batches(id),
    imported_by        uuid REFERENCES users(id),   -- null when source = api_fms
    api_token_id       uuid REFERENCES api_tokens(id),
    started_at         timestamptz NOT NULL DEFAULT now(),
    completed_at       timestamptz,
    CONSTRAINT ingest_batches_key_unique
        UNIQUE (contractor_id, business_date, shift, source)   -- invariant I11
);

CREATE TABLE raw_ingest_rows (
    id           bigserial PRIMARY KEY,
    batch_id     uuid NOT NULL REFERENCES ingest_batches(id) ON DELETE CASCADE,
    row_number   integer NOT NULL,
    payload      jsonb NOT NULL,                -- verbatim, never modified (P1)
    created_at   timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT raw_rows_unique UNIQUE (batch_id, row_number)
);
```

### §6.2 Hourly facts (partitioned)

```sql
CREATE TABLE hourly_facts (
    id                bigserial,
    batch_id          uuid NOT NULL REFERENCES ingest_batches(id),
    contractor_id     uuid NOT NULL REFERENCES contractors(id),
    unit_type_id      uuid NOT NULL REFERENCES unit_types(id),
    unit_profile_id   uuid REFERENCES unit_profiles(id),
    activity          activity_enum NOT NULL,   -- denormalised from unit_types for query speed
    ts_hour           timestamptz NOT NULL,     -- truncated to the hour, UTC
    business_date     date NOT NULL,
    shift             shift_enum NOT NULL,
    asset_id          text,                     -- nullable FMS hook [02 §4.3]
    qty_units         integer NOT NULL,         -- units operating in this hour
    operating_hours   numeric(8,3) NOT NULL,    -- total unit-hours (qty x hours), from HM
    fuel_liters       numeric(14,3) NOT NULL,
    production_bcm    numeric(14,3) NOT NULL DEFAULT 0,   -- 0 for supporting/dewatering
    rit_count         integer,                  -- hauling only
    shortfall_reason  text,                     -- "alasannya kenapa nggak achieve" [expert #2]
    source            ingest_source_enum NOT NULL,
    created_at        timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (id, ts_hour),
    CONSTRAINT hourly_facts_nonneg CHECK (
        qty_units >= 0 AND operating_hours >= 0 AND fuel_liters >= 0 AND production_bcm >= 0
    )
) PARTITION BY RANGE (ts_hour);

-- One partition per month; created by migration and by a monthly maintenance job.
CREATE TABLE hourly_facts_2026_08 PARTITION OF hourly_facts
    FOR VALUES FROM ('2026-08-01') TO ('2026-09-01');
CREATE TABLE hourly_facts_2026_09 PARTITION OF hourly_facts
    FOR VALUES FROM ('2026-09-01') TO ('2026-10-01');
```

> **Why `production_bcm` on supporting/dewatering rows is 0:** those activities produce no BCM by definition `[02 §1.5]`. Their FR denominator is the annual production target, not their own output.

### §6.3 Exceptions and review queue

```sql
CREATE TABLE ingest_exceptions (
    id           bigserial PRIMARY KEY,
    batch_id     uuid NOT NULL REFERENCES ingest_batches(id) ON DELETE CASCADE,
    raw_row_id   bigint REFERENCES raw_ingest_rows(id) ON DELETE CASCADE,
    code         text NOT NULL,                 -- see error taxonomy [04 §7]
    severity     severity_enum NOT NULL,
    field        text,
    raw_value    text,
    message      text NOT NULL,
    context      jsonb,                         -- e.g. candidate matches, expected range
    status       review_status_enum NOT NULL DEFAULT 'pending',
    resolved_by  uuid REFERENCES users(id),
    resolved_at  timestamptz,
    created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE review_items (                     -- ambiguous unit names awaiting an admin decision
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exception_id         bigint REFERENCES ingest_exceptions(id) ON DELETE SET NULL,
    raw_name             text NOT NULL,
    normalized_name      text NOT NULL,
    candidates           jsonb NOT NULL,        -- [{unit_type_id, code, score, reason}]
    occurrence_count     integer NOT NULL DEFAULT 1,
    status               review_status_enum NOT NULL DEFAULT 'pending',
    decision             text,                  -- 'merge' | 'create' | 'split' | 'dismiss'
    decided_unit_type_id uuid REFERENCES unit_types(id),
    decided_by           uuid REFERENCES users(id),
    decided_at           timestamptz,
    created_at           timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT review_items_name_unique UNIQUE (normalized_name, status)
);
```

## §7 Results, aggregates and analytics

### §7.0 Ingest integrity and durable post-processing extensions

The forward-only migration `1785940800000-add-ingest-integrity-and-postprocess` adds
`ingest_files` for immutable original bytes and file metadata, `raw_ingest_rows.normalized_payload`,
the partial idempotency key `hourly_facts.source_raw_row_id`, and `postprocess_jobs`. It also adds
indexes for active batches, replay lookups, queue polling, and missing-shift queries. Historical
facts, raw rows, and superseded batches remain retained as evidence.

### §7.1 Roll-up strategy

Querying 576k rows per month directly for every dashboard is unacceptable. Strategy:

| Level        | Mechanism                    | Refresh                                        |
| ------------ | ---------------------------- | ---------------------------------------------- |
| Hour         | `hourly_facts` (partitioned) | Write path                                     |
| Shift / day  | `fact_daily` roll-up table   | Incrementally, at the end of each batch ingest |
| Month / year | `fact_monthly` roll-up table | Incrementally, from `fact_daily`               |
| FR results   | `fr_results`, versioned      | On demand and after each accepted batch        |

```sql
CREATE TABLE fact_daily (
    contractor_id    uuid NOT NULL REFERENCES contractors(id),
    unit_type_id     uuid NOT NULL REFERENCES unit_types(id),
    activity         activity_enum NOT NULL,
    business_date    date NOT NULL,
    shift            shift_enum,                -- null = whole-day roll-up
    qty_units_avg    numeric(10,2) NOT NULL,
    operating_hours  numeric(12,3) NOT NULL,
    fuel_liters      numeric(16,3) NOT NULL,
    production_bcm   numeric(16,3) NOT NULL,
    rit_count        integer,
    row_count        integer NOT NULL,
    updated_at       timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT fact_daily_unique UNIQUE NULLS NOT DISTINCT
        (contractor_id, unit_type_id, business_date, shift)
);

CREATE TABLE fact_monthly (
    contractor_id    uuid NOT NULL REFERENCES contractors(id),
    unit_type_id     uuid NOT NULL REFERENCES unit_types(id),
    activity         activity_enum NOT NULL,
    year             integer NOT NULL,
    month            integer NOT NULL,
    operating_hours  numeric(14,3) NOT NULL,
    fuel_liters      numeric(18,3) NOT NULL,
    production_bcm   numeric(18,3) NOT NULL,
    updated_at       timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (contractor_id, unit_type_id, year, month)
);
```

### §7.2 FR results

```sql
CREATE TABLE fr_results (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    scope_type        scope_type_enum NOT NULL,
    contractor_id     uuid REFERENCES contractors(id),
    activity          activity_enum,
    period_type       period_type_enum NOT NULL,
    period_start      date NOT NULL,
    period_end        date NOT NULL,
    version           integer NOT NULL DEFAULT 1,
    fr_actual         numeric(12,6),            -- L/BCM
    fr_baseline       numeric(12,6),            -- from SPO + monthly plan [06 §6]
    deviation_pct     numeric(8,3),
    fuel_liters       numeric(18,3) NOT NULL,
    production_bcm    numeric(18,3) NOT NULL,
    lever_attribution jsonb,                    -- {"L1": -0.04, "L2": 0.11, "L3": 0.02}
    inputs_hash       text NOT NULL,            -- determinism guard, invariant I6
    computed_at       timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT fr_results_unique UNIQUE NULLS NOT DISTINCT
        (scope_type, contractor_id, activity, period_type, period_start, version)
);
```

`NULLS NOT DISTINCT` preserves the intended uniqueness for whole-day and global scopes while allowing the nullable `shift`, `contractor_id`, and `activity` values those scopes require.

`inputs_hash` is a digest of every input that fed the computation (fact ids, SPO version ids, plan id, denominator). Recomputation with the same hash MUST produce the same numbers `[02 §6 I6]`; a changed hash creates `version + 1` rather than overwriting `[02 §6 I7]`.

### §7.3 Analytics artefacts

```sql
CREATE TABLE forecasts (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    scope_type    scope_type_enum NOT NULL,
    contractor_id uuid REFERENCES contractors(id),
    metric        metric_enum NOT NULL,
    method        text NOT NULL,                -- 'moving_average' | 'linear_regression' | 'holt_winters'
    params        jsonb NOT NULL,
    fit_from      date NOT NULL,
    fit_to        date NOT NULL,
    horizon_days  integer NOT NULL,
    points        jsonb NOT NULL,               -- [{t, yhat, lower, upper}]
    quality       jsonb,                        -- {mape, rmse}
    generated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE insights (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    layer          text NOT NULL,               -- 'batch' | 'period' | 'record'
    scope_type     scope_type_enum NOT NULL,
    scope_ref      text NOT NULL,               -- batch id, fr_result id, or fact key
    input_payload  jsonb NOT NULL,              -- exactly what was sent to the model
    payload_hash   text NOT NULL,               -- cache key
    content        jsonb NOT NULL,              -- structured model output [08 §5]
    model          text NOT NULL,
    prompt_version text NOT NULL,
    token_usage    jsonb,
    created_at     timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT insights_cache_unique UNIQUE (layer, scope_ref, payload_hash)
);

CREATE TABLE notifications (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      uuid REFERENCES users(id),     -- null = broadcast to all users
    type         text NOT NULL,                 -- 'threshold_breach' | 'new_exception' | 'batch_complete'
    severity     severity_enum NOT NULL,
    title        text NOT NULL,
    body         text,
    entity_type  text,
    entity_id    text,
    read_at      timestamptz,
    created_at   timestamptz NOT NULL DEFAULT now()
);
```

## §8 Audit and sessions

```sql
CREATE TABLE audit_events (
    id             bigserial PRIMARY KEY,
    actor_user_id  uuid REFERENCES users(id),   -- null for system/API actions
    actor_token_id uuid REFERENCES api_tokens(id),
    action         text NOT NULL,               -- 'batch.import' | 'alias.merge' | 'spo.update' | ...
    entity_type    text NOT NULL,
    entity_id      text NOT NULL,
    before_state   jsonb,
    after_state    jsonb,
    context        jsonb,                       -- ip, user agent, request id
    occurred_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE refresh_tokens (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  text NOT NULL UNIQUE,
    expires_at  timestamptz NOT NULL,
    revoked_at  timestamptz,
    created_at  timestamptz NOT NULL DEFAULT now()
);
```

`audit_events` is **append-only**: no `UPDATE` or `DELETE` grants for the application role. See [`11 §4`](./11-security-and-audit.md).

## §9 Indexes

```sql
-- Fact access paths: dashboards filter by contractor + period, then by activity
CREATE INDEX idx_facts_contractor_time ON hourly_facts (contractor_id, ts_hour DESC);
CREATE INDEX idx_facts_activity_time   ON hourly_facts (activity, ts_hour DESC);
CREATE INDEX idx_facts_unit_time       ON hourly_facts (unit_type_id, ts_hour DESC);
CREATE INDEX idx_facts_batch           ON hourly_facts (batch_id);
CREATE INDEX idx_facts_date_shift      ON hourly_facts (business_date, shift);

-- Alias resolution is on the hot ingest path
CREATE INDEX idx_aliases_normalized    ON unit_aliases (normalized_name);
CREATE INDEX idx_aliases_unit_type     ON unit_aliases (unit_type_id);
CREATE INDEX idx_fuel_reference_normalized ON fuel_reference_entries (normalized_name);
CREATE INDEX idx_fuel_reference_resolution ON fuel_reference_entries (resolution_status, source_row_number);
CREATE INDEX idx_fuel_reference_unit_type ON fuel_reference_entries (unit_type_id) WHERE unit_type_id IS NOT NULL;
CREATE INDEX idx_unit_types_activity   ON unit_types (activity) WHERE is_active;

-- Fuzzy matching support [05 §4]
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX idx_aliases_trgm ON unit_aliases USING gin (normalized_name gin_trgm_ops);
CREATE INDEX idx_unit_types_code_trgm ON unit_types USING gin (code gin_trgm_ops);

-- Operational queues
CREATE INDEX idx_exceptions_open   ON ingest_exceptions (status, severity, created_at DESC)
    WHERE status = 'pending';
CREATE INDEX idx_review_pending    ON review_items (status, created_at DESC) WHERE status = 'pending';
CREATE INDEX idx_batches_recent    ON ingest_batches (contractor_id, business_date DESC, shift);

-- Effect-dated lookups
CREATE INDEX idx_spo_fuel_current  ON spo_fuel_ranges (unit_type_id, effective_from DESC)
    WHERE effective_to IS NULL;
CREATE INDEX idx_prices_current    ON fuel_prices (contractor_id, effective_from DESC);

-- Audit and results
CREATE INDEX idx_audit_entity      ON audit_events (entity_type, entity_id, occurred_at DESC);
CREATE INDEX idx_audit_actor       ON audit_events (actor_user_id, occurred_at DESC);
CREATE INDEX idx_fr_scope_period   ON fr_results (scope_type, contractor_id, period_type, period_start DESC);
```

## §10 Seed data

Migrations MUST seed the following before the system is usable.

| Target                   | Source                                                                       | Rule                                                                                                                                                                                                                                                                                                   |
| ------------------------ | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `unit_types`             | `Equipment Summary` sheet, deduplicated                                      | One row per operational canonical code; activity and item class come only from this authoritative equipment list                                                                                                                                                                                       |
| `unit_aliases`           | Known spelling variants `[02 §7]`                                            | Deterministic variants map to their canonical type: `RF-85MW`→`RF85MW`, `MF-420E`→`MF420E`, `D155A-6R`→`D155A6R`, `FM9␠`→`FM9`, `D85ESS-2`→`D85ESS2`. Truncations such as `DREDGER 12/1` are not seeded as aliases and must go to review `[05 §3.1]`                                                   |
| `fuel_reference_entries` | [`../03_REFERENCE_FUEL_CONSUMPTION.md`](../03_REFERENCE_FUEL_CONSUMPTION.md) | Preserve all **524 source entries** verbatim enough for audit, including the 131 source conflicts, four invalid Low/Mid/High orderings, and the non-authoritative activity hint. Mapping to a canonical unit is nullable; invalid ranges go to review rather than being rejected or corrected silently |
| `spo_fuel_ranges`        | Deterministically mapped `fuel_reference_entries`                            | Seed Low/Mid/High only when a reference resolves unambiguously to a canonical operational unit. Record the source row and all conflicting values in `source_note`; never create an SPO for an unresolved reference                                                                                     |
| `spo_availability`       | `[02 §5.2]`                                                                  | supporting `PA 0.90 / UA 0.53`; dewatering `PA 0.90 / UA 0.63`                                                                                                                                                                                                                                         |
| `spo_productivity`       | `Equipment Summary`                                                          | Loader BCM/hr values; haulers omitted (computed from the curve)                                                                                                                                                                                                                                        |
| `production_targets`     | `[02 §5.1]`                                                                  | 2026 → 86,930,000 BCM                                                                                                                                                                                                                                                                                  |
| `app_settings`           | `[02 §5.4]`                                                                  | `emission_factor_kg_co2e_per_liter` = 2.68 with citation; shift boundaries                                                                                                                                                                                                                             |
| `users`                  | —                                                                            | One admin account from environment variables                                                                                                                                                                                                                                                           |

**Seeding MUST NOT invent data.** Where the source is silent (e.g. no fuel range for a type), leave the row absent so ingest raises a visible exception rather than substituting a guess `[02 §6 I4]`.

## §11 Retention and growth

| Data              | Retention                       | Note                                                        |
| ----------------- | ------------------------------- | ----------------------------------------------------------- |
| `hourly_facts`    | Indefinite, partitioned monthly | Old partitions MAY be detached and archived after 24 months |
| `raw_ingest_rows` | Minimum 24 months               | Required for claim disputes                                 |
| `audit_events`    | Indefinite                      | Never deleted by the application                            |
| `insights`        | 12 months                       | Regenerable from facts                                      |
| `forecasts`       | 12 months                       | Regenerable                                                 |

```yaml
document: 03-data-model
version: 1.0
database: postgresql
fact_table: hourly_facts
fact_grain: [contractor_id, unit_type_id, ts_hour]
fact_partitioning: range_by_month_on_ts_hour
estimated_rows_per_month: 576000
rollup_tables: [fact_daily, fact_monthly]
effect_dated_tables:
  [
    spo_fuel_ranges,
    spo_availability,
    spo_productivity,
    fuel_prices,
    app_settings,
  ]
append_only_tables: [raw_ingest_rows, audit_events, hourly_facts]
unique_batch_key: [contractor_id, business_date, shift, source]
extensions: [pgcrypto_or_gen_random_uuid, citext, pg_trgm]
seed_required:
  [
    unit_types,
    unit_aliases,
    fuel_reference_entries,
    spo_fuel_ranges,
    spo_availability,
    spo_productivity,
    production_targets,
    app_settings,
    admin_user,
  ]
```
