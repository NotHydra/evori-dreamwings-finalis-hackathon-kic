# Overview and Architecture

> **Purpose** — Establishes why this system exists, exactly what it does and does not do, its capability map, and its runtime architecture.
> **Read this if** — you need the big picture before touching any component, or you need to check whether something is in scope.
> **Depends on** — [`00-README.md`](./00-README.md).
> **Defines** — goals, scope boundary, capability map (16 feature blocks), context/container architecture, tech stack and its rationale.

---

## §1 Problem statement

From [`../00_CASE_STUDY.md`](../00_CASE_STUDY.md) `[case study]`:

> Based on the 2026 contractor equipment population working at PT. X, the forecast operational Fuel Ratio is **17% over the annual plan**. The implication is that contractors may claim excess fuel consumption from PT. X.
>
> PT. X's initial analysis attributes this to **low load on production equipment** — actual unit productivity below plan — and a **high population of support and dewatering units** driving fuel consumption up.

Two structural weaknesses make this hard to control today:

1. **The calculation lives in a spreadsheet.** The audit of the organizers' workbook found 11 defects, three of which materially change the result — including a summation range that silently omitted 6 of 14 equipment rows and a broken branch that made the total uncomputable `[FR-model §9]`. Errors of this kind are invisible and unversioned.
2. **Input data is messy by nature.** Contractor-supplied unit names arrive with inconsistent spellings, and the same name can carry different operating parameters. The organizers planted these cases deliberately as part of the challenge `[expert #1]`.

## §2 System goals

| # | Goal | Success condition |
|---|---|---|
| G1 | Monitor Fuel Ratio across multiple contractors | FR per contractor per period is computed, comparable, and drillable |
| G2 | Monitor fuel consumption based on production activity | FR decomposes into Loading, Hauling, Supporting, Dewatering with volume/BCM/hour bases |
| G3 | Align FR and fuel usage with SPO and production targets | Every actual figure has a computed SPO baseline beside it, with deviations attributed to a named cause |
| G4 | Eliminate silent data errors | Every unresolved or out-of-range input surfaces as a visible exception; nothing contributes zero silently |
| G5 | Make every number auditable | Raw input, mapping decisions, and recomputations are all traceable to an actor and a timestamp |

G1–G3 are the three hackathon targets stated in the case study. G4 and G5 are derived from the workbook audit and the claim-dispute context.

## §3 Scope

### §3.1 In scope

- Ingesting hourly operational data per contractor and unit type, delivered per shift.
- Canonical unit master data, alias resolution, and a human review queue.
- SPO and monthly-plan parameters; computing actual and baseline Fuel Ratio.
- Dashboards, exception centre, claim reporting, what-if simulation.
- Carbon emission and fuel cost monitoring with forecasting.
- Productivity gap analysis with transparent, formula-backed solution options.
- LLM-generated narrative insight over engine-computed figures.
- Audit trail, RBAC, admin configuration.

### §3.2 Explicitly out of scope

Each exclusion is a recorded decision, not an oversight.

| Excluded | Reason |
|---|---|
| Contractor login accounts | The system is used by Kideco staff; contractors only supply data `[expert #2]` `[team]` |
| Field-truth validation of contractor reports | A separate Kideco division performs that validation; this system's remit is calculation and reasonableness analysis `[expert #2]` |
| Coal production tracking, coal FR, stripping ratio | Team decision; the FR model is defined over overburden BCM only `[team]` |
| External fuel-price API | Contract price is the source of truth for claims; prices are entered by an admin `[team]` |
| Automatic LLM insight on every record | Cost/benefit; replaced by a three-layer hybrid `[team]`, see [`08-llm-insight.md`](./08-llm-insight.md) |
| Individual physical asset tracking as the primary grain | No asset IDs exist in any source data; Kideco receives type-level aggregates `[team]`, see [`02 §4.3`](./02-domain-model-and-glossary.md) |
| Real-time streaming ingest | Data arrives per shift, twice a day; a streaming path would be unused `[expert #2]` |

## §4 Users

| Role | Who | Does |
|---|---|---|
| **Admin** | Kideco engineer/supervisor owning reference data | Manages canonical units, aliases, SPO parameters, monthly plans, fuel prices, emission factor, users; resolves the alias review queue |
| **Operator/Analis** | Kideco operator and analyst | Imports contractor Excel files at the end of each shift, corrects rejected rows, reviews dashboards, generates claim reports, requests insights |

Contractors are **data entities**, not users. They supply Excel exports (or, for FMS-equipped contractors, push via API) `[expert #2]`.

## §5 Capability map

Sixteen feature blocks, locked during design. The "Doc" column points to where each is specified.

| # | Capability | Doc |
|---|---|---|
| F1 | Authentication and role-based access (Admin, Operator/Analis) | [11](./11-security-and-audit.md) |
| F2 | Ingest: Excel import (primary), manual form (fallback), FMS API | [04](./04-ingest-pipeline.md) |
| F3 | Master data and SPO: canonical units, aliases, FC ranges, PA/UA, cycle-time curve, monthly plan, annual target | [02](./02-domain-model-and-glossary.md), [03](./03-data-model.md) |
| F4 | Monitoring dashboards: multi-contractor FR, activity breakdown, drill-down, period roll-up | [06](./06-calculation-engine.md), [10](./10-frontend-integration.md) |
| F5 | SPO alignment: baseline vs actual, deviation attribution to three levers, exception centre | [06](./06-calculation-engine.md) |
| F6 | What-if simulator: distance, population, target sliders → baseline FR | [07](./07-analytics-and-forecasting.md) |
| F7 | Fuel claim report: SPO-fair fuel vs claimed fuel, per contractor per period | [07](./07-analytics-and-forecasting.md) |
| F8 | Notifications and alerts: threshold breaches, new exceptions | [09](./09-api-contract.md), [10](./10-frontend-integration.md) |
| F9 | User management | [11](./11-security-and-audit.md) |
| F10 | Export: client-side, WYSIWYG over displayed data | [10](./10-frontend-integration.md) |
| F11 | Audit trail: raw payloads, mapping decisions, versioned recomputation | [11](./11-security-and-audit.md) |
| F12 | LLM insight, three-layer hybrid | [08](./08-llm-insight.md) |
| F13 | Carbon emission monitoring and forecast | [07](./07-analytics-and-forecasting.md) |
| F14 | Productivity gap-solver with transparency | [07](./07-analytics-and-forecasting.md) |
| F15 | Fuel cost monitoring and forecast | [07](./07-analytics-and-forecasting.md) |
| F16 | Unified forecasting engine (classic statistics) | [07](./07-analytics-and-forecasting.md) |

### §5.1 Build priority

If time runs short, build in this order `[team]`:

1. **Tier 1 (core, must ship):** F1, F2, F3, F4, F5, F11
2. **Tier 2 (near-free, high narrative value):** F15, F13, F16, F7, F10
3. **Tier 3:** F12, F8, F9, F6
4. **Tier 4 (highest effort, ship last):** F14 — minimum viable version is the haul-distance lever alone

## §6 Architecture

### §6.1 Context

```mermaid
flowchart LR
    subgraph external["External to the system"]
        CONTRACTOR["Contractor<br/>(data entity, not a user)"]
        FMS["Contractor FMS<br/>GPS · sensors · hour meter"]
        CLAUDE["Claude API<br/>narrative insight"]
    end

    subgraph kideco["Kideco staff (users)"]
        ADMIN["Admin"]
        OPERATOR["Operator / Analis"]
    end

    SYSTEM["Fuel Ratio Monitoring System"]

    CONTRACTOR -->|"Excel export, end of each shift"| OPERATOR
    OPERATOR -->|"imports file, corrects rows"| SYSTEM
    FMS -.->|"optional API push, token auth"| SYSTEM
    ADMIN -->|"manages master data, SPO, plans, aliases"| SYSTEM
    SYSTEM -->|"dashboards, exceptions, reports"| OPERATOR
    SYSTEM -->|"engine-computed facts"| CLAUDE
    CLAUDE -->|"narrative only, never numbers"| SYSTEM
```

### §6.2 Containers

```mermaid
flowchart TB
    subgraph browser["Browser"]
        WEB["web/<br/>React 19 · Vite · TypeScript<br/>Tailwind v4 · shadcn/ui<br/>existing shell, new feature pages"]
    end

    subgraph server["server/ — NestJS + TypeScript"]
        API["REST API layer<br/>/api/v1 · JWT · RBAC"]
        INGEST["Ingest module<br/>parse · normalize · validate"]
        ALIAS["Alias resolution module<br/>normalize · fuzzy · review queue"]
        CALC["Calculation engine<br/>FR · baseline · roll-up"]
        ANALYTICS["Analytics module<br/>forecast · emission · cost · gap-solver"]
        INSIGHT["Insight module<br/>rule flags · LLM orchestration · cache"]
        AUDIT["Audit module"]
    end

    subgraph data["Data"]
        PG[("PostgreSQL<br/>master data · hourly facts<br/>aggregates · audit log")]
    end

    CLAUDE["Claude API"]

    WEB -->|"HTTPS JSON"| API
    API --> INGEST
    API --> ALIAS
    API --> CALC
    API --> ANALYTICS
    API --> INSIGHT
    INGEST --> ALIAS
    INGEST --> AUDIT
    ALIAS --> AUDIT
    CALC --> AUDIT
    ANALYTICS --> CALC
    INSIGHT --> CALC
    INSIGHT --> ANALYTICS
    INSIGHT -->|"engine facts only"| CLAUDE
    INGEST --> PG
    ALIAS --> PG
    CALC --> PG
    ANALYTICS --> PG
    INSIGHT --> PG
    AUDIT --> PG
```

### §6.3 Architectural rules

1. **The calculation engine is the single source of numeric truth.** No other module — and never the LLM — may produce a figure that reaches the user. `[team]`
2. **All ingest paths converge on one pipeline.** The API door MUST NOT bypass normalization, alias resolution, or validation. `[team]`
3. **Nothing fails silently.** Any row that cannot be resolved or validated becomes a visible exception attached to its batch. `[team]`
4. **Raw input is immutable.** Corrections create new records; the original payload is retained verbatim for audit. See [`11 §4`](./11-security-and-audit.md).
5. **Reference data is versioned in effect-dated form.** Changing an SPO parameter MUST NOT silently rewrite history; see [`03 §6`](./03-data-model.md).

## §7 Technology stack

| Layer | Choice | Rationale |
|---|---|---|
| Server | **NestJS + TypeScript** | Module/DI structure suits a system with clearly separated engines; first-class testing story for the test catalogue in [13](./13-test-specification.md); same language as the frontend `[team]` |
| Database | **PostgreSQL** | Time-series-friendly aggregation and materialized views for the hourly fact table; `JSONB` for verbatim raw payloads in the audit trail `[team]` |
| Frontend | **Existing `web/`** — React + Vite + TypeScript + Tailwind v4 + shadcn/ui | Already built as a shell with a real domain component layer; reused rather than rebuilt `[team]`. See [10](./10-frontend-integration.md) |
| Auth | **JWT** access + refresh | Stateless, simple to demo `[team]` |
| LLM | **Claude API**, model `claude-sonnet-5` | Narrative insight only; key supplied by environment variable `[team]` |
| API style | **REST + OpenAPI 3.1** | Contract-first; `/api/v1`; envelope `{data, meta, error}` `[team]` |
| Packaging | **docker-compose** (Postgres + server + web) | Demo runs locally without cloud dependency `[team]` |

### §7.1 Repository layout

```
2026-lomba-kideco-hackathon-finalis/
├── docs/                     # this design + verified FR model + transcripts
│   └── system-design/
├── design-system/            # tokens, design contract (source of truth for styling)
├── web/                      # existing frontend (extended, not replaced)
└── server/                   # NEW — NestJS application
```

## §8 Key design decisions

Decisions that shape everything downstream. Each is expanded where indicated.

| ID | Decision | Where specified |
|---|---|---|
| D1 | Production denominator is **86,930,000 BCM**, a plain configurable input; the workbook's `×1.05` is a confirmed error `[expert #1]` | [`02 §5`](./02-domain-model-and-glossary.md) |
| D2 | Fact grain is **contractor × unit type × hour**, with a nullable `asset_id` FMS hook | [`02 §4.3`](./02-domain-model-and-glossary.md), [`03 §3`](./03-data-model.md) |
| D3 | Haul distance is a **monthly plan parameter**, not a constant; the cycle-time curve computes productivity for any distance | [`06 §5`](./06-calculation-engine.md) |
| D4 | Duplicate/variant unit names are handled by a **three-layer alias system** with human review | [05](./05-unit-alias-resolution.md) |
| D5 | The **LLM never computes**; it narrates engine output | [`08 §2`](./08-llm-insight.md) |
| D6 | One **forecasting engine** over fuel liters; emission and cost are unit conversions of it | [`07 §2`](./07-analytics-and-forecasting.md) |
| D7 | Gap-solver options MUST ship with formula, inputs, assumptions, and computed impact | [`07 §5`](./07-analytics-and-forecasting.md) |

```yaml
document: 01-overview-and-architecture
version: 1.0
goals: [G1_multi_contractor_fr, G2_activity_based, G3_spo_alignment, G4_no_silent_errors, G5_auditable]
roles: [admin, operator_analis]
contractor_is_user: false
features_total: 16
build_tiers:
  tier_1: [F1, F2, F3, F4, F5, F11]
  tier_2: [F15, F13, F16, F7, F10]
  tier_3: [F12, F8, F9, F6]
  tier_4: [F14]
stack:
  server: nestjs_typescript
  database: postgresql
  frontend: existing_web_react_vite_ts_shadcn
  auth: jwt_access_refresh
  llm: claude_api_claude-sonnet-5
  api: rest_openapi_3.1
  packaging: docker_compose
out_of_scope:
  - contractor_login
  - field_truth_validation
  - coal_tracking
  - external_price_api
  - automatic_per_record_llm
  - physical_asset_primary_grain
  - realtime_streaming_ingest
```
