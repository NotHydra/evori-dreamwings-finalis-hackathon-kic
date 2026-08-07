# Deployment and Configuration

> **Purpose** — How the system is laid out, configured, containerised, migrated, seeded, and demonstrated.
> **Read this if** — you are setting up the project, adding an environment variable, writing a migration, or preparing the demo.
> **Depends on** — [`03-data-model.md`](./03-data-model.md) (schema and seeds), [`11-security-and-audit.md`](./11-security-and-audit.md) (secrets).
> **Defines** — repository layout, server module structure, environment variables, docker-compose, migration and seeding order, the demo data generator, the demo runbook.

---

## §1 Repository layout

```
2026-lomba-kideco-hackathon-finalis/
├── docs/
│   ├── 00_CASE_STUDY.md
│   ├── 01_FUEL_RATIO_CALCULATION.xlsx
│   ├── 02_FUEL_RATIO_CALCULATION.md          # verified model — the numeric authority
│   ├── 03_REFERENCE_FUEL_CONSUMPTION.md      # 524 unit types, seed source
│   ├── transcript/                           # expert discussions
│   └── system-design/                        # this design
├── design-system/                            # tokens + design contract
├── web/                                      # existing frontend (extended)
├── server/                                   # NEW — NestJS application
│   ├── src/
│   │   ├── main.ts
│   │   ├── app.module.ts
│   │   ├── common/          # envelope interceptor, filters, pipes, decorators
│   │   ├── auth/            # JWT, guards, RBAC
│   │   ├── master-data/     # contractors, unit types, aliases, profiles
│   │   ├── spo/             # fuel ranges, availability, productivity
│   │   ├── plans/           # monthly plans, targets, prices, settings
│   │   ├── ingest/          # parsers, pipeline, batches, exceptions
│   │   ├── alias/           # normalization, matching, review queue, replay
│   │   ├── calculation/     # FR engine, cycle-time, roll-ups, attribution
│   │   ├── analytics/       # forecasting, emission, cost, simulator, gap-solver
│   │   ├── inference/       # internal FastAPI model client
│   │   ├── insight/         # rule flags, LLM orchestration, cache
│   │   ├── audit/           # audit events
│   │   └── database/        # entities, migrations, seeds
│   └── test/                # e2e specs
├── docker-compose.yml
└── .env.example
```

### §1.1 Module boundaries

```mermaid
flowchart TD
    AUTH[auth] --> COMMON[common]
    MD[master-data] --> COMMON
    SPO[spo] --> COMMON
    PLANS[plans] --> COMMON
    ING[ingest] --> ALIAS[alias]
    ING --> MD
    ING --> AUDIT[audit]
    ALIAS --> MD
    ALIAS --> AUDIT
    CALC[calculation] --> SPO
    CALC --> PLANS
    CALC --> AUDIT
    ANA[analytics] --> CALC
    INS[insight] --> CALC
    INS --> ANA
    ING --> CALC
    ANA --> INF[FastAPI inference]
    MD --> INF
```

> **MUST NOT** create a cycle. `calculation` never imports `ingest`; ingest triggers recomputation through an event or an explicit service call in one direction only.

## §2 Environment variables

Documented in `.env.example` with safe defaults; secrets have **no** defaults.

| Variable                                  | Required | Default                | Purpose                                        |
| ----------------------------------------- | :------: | ---------------------- | ---------------------------------------------- |
| `NODE_ENV`                                |    ✅    | `development`          | Runtime mode                                   |
| `PORT`                                    |    —     | `3000`                 | Server port                                    |
| `DATABASE_URL`                            |    ✅    | —                      | PostgreSQL connection string                   |
| `JWT_ACCESS_SECRET`                       |    ✅    | —                      | Access-token signing key                       |
| `JWT_REFRESH_SECRET`                      |    ✅    | —                      | Refresh-token signing key                      |
| `JWT_ACCESS_TTL`                          |    —     | `15m`                  | Access-token lifetime                          |
| `JWT_REFRESH_TTL`                         |    —     | `7d`                   | Refresh-token lifetime                         |
| `CORS_ORIGINS`                            |    ✅    | —                      | Comma-separated allowlist                      |
| `ANTHROPIC_API_KEY`                       |    —     | —                      | Insight; absent means layer 1 only             |
| `LLM_MODEL`                               |    —     | `claude-sonnet-5`      | Insight model                                  |
| `LLM_ENABLED`                             |    —     | `false`                | Master switch for layers 2 and 3               |
| `LLM_DAILY_CALL_CAP`                      |    —     | `50`                   | Cost ceiling for automatic batch narration     |
| `SHIFT_1_START`, `SHIFT_2_START`          |    —     | `06:00`, `18:00`       | Shift boundaries, WITA                         |
| `TIMEZONE`                                |    —     | `Asia/Makassar`        | WITA, the mine's local time                    |
| `COVERAGE_FLOOR`                          |    —     | `0.80`                 | Below this a period is provisional `[06 §8.2]` |
| `PRODUCTION_MISMATCH_TOLERANCE`           |    —     | `0.05`                 | Loading vs hauling divergence `[06 §3.3]`      |
| `ALIAS_AUTO_MAP_THRESHOLD`                |    —     | `0.95`                 | Alias auto-map floor `[05 §4.2]`               |
| `ALIAS_REVIEW_THRESHOLD`                  |    —     | `0.70`                 | Review-queue floor                             |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` |    ✅    | —                      | Initial admin account                          |
| `SEED_ADMIN_FULL_NAME`                    |    —     | `System Administrator` | Initial admin display name                     |
| `MAX_UPLOAD_MB`                           |    —     | `25`                   | Upload ceiling `[11 §7]`                       |
| `INFERENCE_ENABLED`                       |    —     | `false`                | Enable optional alias/forecast inference       |
| `INFERENCE_SERVER_URL`                    |    —     | `http://localhost:8001` | Internal FastAPI base URL                     |
| `INFERENCE_SERVER_TOKEN`                  |    —     | —                      | Shared bearer token; never commit             |
| `INFERENCE_SERVER_TIMEOUT_MS`             |    —     | `5000`                 | Internal request timeout                      |
| `GOOGLE_APPLICATION_CREDENTIALS`          |    —     | —                      | Service-account file for Drive downloads      |
| `GOOGLE_DRIVE_FOLDER_URL`                 |    —     | —                      | Public Drive artifact folder URL              |
| `ALIAS_ARTIFACT_DRIVE_FILE_ID`            |    —     | —                      | Alias ZIP file ID                             |
| `FORECAST_ARTIFACT_DRIVE_FILE_ID`         |    —     | —                      | Forecast ZIP file ID                          |
| `ALIAS_ARTIFACT_DRIVE_FOLDER_ID`          |    —     | —                      | Public alias artifact folder ID               |
| `FORECAST_ARTIFACT_DRIVE_FOLDER_ID`       |    —     | —                      | Public forecast artifact folder ID            |
| `MODEL_CACHE_DIR`                         |    —     | `/models`              | Container model cache                         |
| `MODEL_DOWNLOAD_ON_START`                 |    —     | `true`                 | Download missing ZIPs during startup          |

> Thresholds are **also** stored in `app_settings` `[03 §5.4]`, which takes precedence at runtime. Environment values are bootstrap defaults so a fresh database is usable.

## §3 docker-compose

Four services, with Google Drive used only for optional startup artifact retrieval.

| Service  | Image / build        | Ports                     | Notes                                            |
| -------- | -------------------- | ------------------------- | ------------------------------------------------ |
| `db`     | `postgres:16-alpine` | 5432                      | Named volume; healthcheck via `pg_isready`       |
| `server` | `./server`           | 3000                      | Waits for `db` healthy; runs migrations on start |
| `inference` | `./inference-server` | 8001 (internal)          | FastAPI model runtime and artifact readiness    |
| `web`    | `./web`              | 5173 (dev) / 80 (preview) | Proxies `/api` to `server`                       |

```yaml
services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: kideco_fr
      POSTGRES_USER: kideco
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U kideco -d kideco_fr"]
      interval: 5s
      retries: 10

  server:
    build: ./server
    depends_on:
      db:
        condition: service_healthy
    environment:
      DATABASE_URL: postgres://kideco:${DB_PASSWORD}@db:5432/kideco_fr
    env_file: .env
    ports: ["3000:3000"]

  web:
    build: ./web
    depends_on: [server]
    ports: ["5173:5173"]

volumes:
  pgdata:
```

## §4 Migrations and seeding

### §4.1 Order

```mermaid
flowchart LR
    M1["1 · Extensions<br/>pgcrypto · citext · pg_trgm"] --> M2
    M2["2 · Enum types"] --> M3
    M3["3 · Master data tables"] --> M4
    M4["4 · SPO + plan tables"] --> M5
    M5["5 · Ingest + fact tables<br/>+ first partitions"] --> M6
    M6["6 · Results + analytics tables"] --> M7
    M7["7 · Audit + auth tables"] --> M8
    M8["8 · Indexes"] --> S1
    S1["9 · Seed reference data"] --> S2
    S2["10 · Seed admin user"] --> S3
    S3["11 · Optional: demo dataset"]
```

### §4.2 Seeding rules

Sources and content are specified in [`03 §10`](./03-data-model.md).

- **SD1** — Seeds are **idempotent**: re-running changes nothing.
- **SD2** — Reference seeds are derived from the committed markdown sources, so they are reviewable in version control.
- **SD3** — Preserve all 524 fuel-reference source entries and their 131 source conflicts. Seed an effective SPO only for a deterministic canonical mapping, using the first-match value and recording every conflicting value in `source_note` `[05 §8]`.
- **SD4** — **Seeding MUST NOT invent data.** A missing value stays absent so ingest raises a visible exception rather than substituting a guess `[02 §6 I4]`.
- **SD5** — The demo dataset (step 11) is opt-in via `SEED_DEMO=true` and never runs in production mode.

### §4.3 Partition maintenance

`hourly_facts` is range-partitioned by month `[03 §6.2]`. A scheduled job creates the next month's partition ahead of time; the migration creates the current and next month at install.

The server maintenance command (`npm run maintenance`) ensures the current and next UTC-month partitions exist, removes refresh tokens expired for more than 30 days, and removes insight/forecast rows older than 12 months. It never deletes facts, raw ingest rows, FR versions, or audit events.

## §5 Health and observability

| Endpoint / signal      | Purpose                                                                                             |
| ---------------------- | --------------------------------------------------------------------------------------------------- |
| `GET /health/live`     | Process is up                                                                                       |
| `GET /health/ready`    | Database reachable, migrations applied                                                              |
| Structured JSON logs   | One line per request with `requestId`, user, route, status, duration                                |
| Correlation            | `requestId` flows into responses `[09 §1.1]`, logs, and audit context                               |
| Metrics worth exposing | Batches processed, rows quarantined, LLM calls and cost, calculation duration, open exception count |

## §6 Demo data generator

Without this the forecast charts are flat lines and the demo falls apart `[07 §2.6 FC4]`.

### §6.1 Requirements

| Property        | Requirement                                                                                                                        |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Grain           | Hourly rows per contractor × unit type `[03 §3]`                                                                                   |
| Span            | ≥ 90 days, so 14-point minimums and seasonal fitting are satisfiable                                                               |
| Contractors     | ≥ 3, with **deliberately different** performance profiles so ranking is meaningful                                                 |
| Trend           | A gradual rise in fuel ratio for at least one contractor — the case study's 17% overrun made visible                               |
| Seasonality     | Weekday/weekend and shift-1/shift-2 differences                                                                                    |
| Noise           | Plausible variance; not a smooth curve                                                                                             |
| Realism anchors | Populations, fuel rates, and productivities drawn from the verified model `[FR-model]` so demo figures land near the golden values |

### §6.2 Planted cases

The generator **MUST** plant the real data hazards `[02 §7]` so the pipeline can be demonstrated catching them:

| Planted                                            | Demonstrates                                        |
| -------------------------------------------------- | --------------------------------------------------- |
| `RF-85MW` alongside `RF85MW`                       | Automatic alias merge                               |
| `D85ESS-2` where master data holds `D85ESS2`       | The workbook's silent-zero bug, now caught          |
| `DREDGER 12/1`                                     | Truncation routed to human review, not auto-guessed |
| `HD7857OTD`                                        | Unknown unit surfacing as an exception              |
| `FM9␠` with a trailing space                       | Whitespace normalization                            |
| A handful of rows above `high_l_per_hr`            | `FC_ABOVE_HIGH` as a business signal                |
| One missing shift                                  | Missing-batch detection                             |
| A month with distance 4.6 km against a 3.9 km plan | Lever attribution to infrastructure                 |

> This is the demo's strongest moment: show the original spreadsheet silently counting `D85ESS-2` as zero, then the system catching it, proposing the mapping, and correcting the Fuel Ratio.

## §7 Demo runbook

```bash
cp .env.example .env          # fill secrets
docker compose up -d db
docker compose run --rm server npm run migration:run
SEED_DEMO=true DEMO_ANCHOR_DATE=2026-08-08 docker compose run --rm server npm run seed
docker compose up -d server web
# web at http://localhost:5173, API at http://localhost:3000/api/v1
```

For a local demonstration from `server/`, use `npm run seed:demo`. The fixture covers the
90-day period ending `2026-08-08`, creates three contractors, accepted facts, a pending review,
missing-shift coverage, roll-ups, FR results, a classic forecast, deterministic insight,
notifications, audit events, and one hashed FMS API token. Set `DEMO_API_TOKEN` to choose the
development token input; only its SHA-256 hash is stored. Refresh tokens and rate-limit counters
remain runtime state and are intentionally empty after seeding.

Pre-flight checklist before presenting:

- [ ] Demo dataset seeded, with all planted cases present
- [ ] Insights pre-generated and cached so a network failure cannot blank the panel `[08 §7.3 G3]`
- [ ] At least one batch left in `needs_review` so the review queue is not empty on screen
- [ ] Forecast charts show visible trend and interval bands
- [ ] Golden-value test suite green `[13 §C]`
- [ ] One sample Excel file ready to import live

## §8 Production considerations

Out of scope for the hackathon, recorded so the design is not mistaken for complete:

| Concern            | Note                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------ |
| TLS termination    | Reverse proxy in front of `server` and `web`                                         |
| Backups            | Scheduled `pg_dump`, tested restore                                                  |
| Secrets management | A real secret store rather than `.env`                                               |
| Horizontal scaling | Server is stateless apart from the database; ingest processing would move to a queue |
| Partition archival | Detach and archive partitions older than 24 months `[03 §11]`                        |

```yaml
document: 12-deployment-and-configuration
version: 1.0
layout:
  {
    docs: docs/,
    design_system: design-system/,
    frontend: web/,
    backend: server/,
  }
server_modules:
  [
    common,
    auth,
    master-data,
    spo,
    plans,
    ingest,
    alias,
    calculation,
    analytics,
    insight,
    audit,
    database,
  ]
module_rule: no_cycles_calculation_never_imports_ingest
compose_services: [db, server, web]
database_image: postgres:16-alpine
migration_order:
  [
    extensions,
    enums,
    master_data,
    spo_plans,
    ingest_facts,
    results_analytics,
    audit_auth,
    indexes,
    seed_reference,
    seed_admin,
    seed_demo_optional,
  ]
seeds:
  { idempotent: true, must_not_invent_data: true, demo_opt_in_env: SEED_DEMO }
required_env:
  [
    DATABASE_URL,
    JWT_ACCESS_SECRET,
    JWT_REFRESH_SECRET,
    CORS_ORIGINS,
    SEED_ADMIN_EMAIL,
    SEED_ADMIN_PASSWORD,
  ]
optional_env:
  [
    ANTHROPIC_API_KEY,
    LLM_MODEL,
    LLM_ENABLED,
    LLM_DAILY_CALL_CAP,
    COVERAGE_FLOOR,
    PRODUCTION_MISMATCH_TOLERANCE,
    ALIAS_AUTO_MAP_THRESHOLD,
    ALIAS_REVIEW_THRESHOLD,
  ]
timezone: Asia/Makassar
shift_defaults: { shift_1_start: "06:00", shift_2_start: "18:00" }
health_endpoints: [/health/live, /health/ready]
demo_data:
  min_days: 90
  min_contractors: 3
  must_have:
    [
      trend,
      seasonality,
      noise,
      planted_alias_cases,
      planted_range_violations,
      missing_shift,
    ]
```
