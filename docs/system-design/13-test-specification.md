# Test Specification

> **Purpose** — The server-side test catalogue: what must be proven, with concrete fixtures drawn from the real case data and golden values from the verified model.
> **Read this if** — you are writing tests, reviewing coverage, or verifying that a change has not broken the calculation.
> **Depends on** — [`02-domain-model-and-glossary.md`](./02-domain-model-and-glossary.md) (§5 constants, §6 invariants), [`04`](./04-ingest-pipeline.md), [`05`](./05-unit-alias-resolution.md), [`06`](./06-calculation-engine.md), [`11`](./11-security-and-audit.md).
> **Defines** — test levels and tooling, four test groups (A–D) with individual cases, fixtures, and the CI gate.

---

## §1 Principles

| # | Principle |
|---|---|
| T1 | **Every trap in the source data is a test case.** The organizers planted them deliberately `[expert #1]`; passing them is the proof that the system solves the stated problem |
| T2 | **Every golden value is asserted**, not assumed `[02 §5.5]` |
| T3 | **Regressions of the workbook's own defects are tested explicitly** — the system must be provably better, not accidentally different |
| T4 | Tests assert **behaviour and figures**, not implementation details |
| T5 | Fixtures are **realistic**: real unit codes, real fuel rates, real spellings |

## §2 Levels and tooling

| Level | Tool | Scope | Speed |
|---|---|---|---|
| Unit | Jest | Pure functions: normalization, scoring, cycle-time, formulas, attribution | ms |
| Integration | Jest + testcontainers or a dedicated test schema | Repositories, pipeline stages, transactions | seconds |
| E2E | Jest + Supertest against the NestJS app | HTTP contract, auth, RBAC, full ingest | seconds |

Conventions:

- Each test run gets a **clean schema**, migrated and seeded with the reference fixture set (§7).
- Time is **injected**, never read from the system clock in assertions.
- Floating-point comparisons use a **relative tolerance of 1e-6** `[06 §9]`.
- Test names state the behaviour, e.g. `rejects a batch whose file hash matches an existing import`.

## §3 Group A — Alias resolution

The current harness runs unit and integration suites serially from `server/package.json`. The
revalidated gate on 8 August 2026 passed 120 server unit tests, 67 integration tests across the
migration/seed/auth/ingest/master-data/calculation suites, and 4 HTTP e2e tests. Catalogue ranges
are attached to executable test names; combined ranges still require independent fixture assertions
before they can be treated as final acceptance evidence.

Covers [`05-unit-alias-resolution.md`](./05-unit-alias-resolution.md). Fixtures use the exact spellings found in the case data.

| ID | Given | When | Then |
|---|---|---|---|
| **A1** | Alias `RF-85MW` → `RF85MW` is registered | A row names `RF-85MW` | Resolves to `RF85MW`; no exception |
| **A2** | Unit type `FM9` exists | A row names `"FM9 "` (trailing space) | Normalizes to `FM9`, auto-resolves |
| **A3** | Unit type `D85ESS2` exists | A row names `d85ess2` | Case-insensitive auto-resolve |
| **A4** | Unit types `D155A6R`, `D85ESS2` exist | Rows name `D155A-6R` and `D85ESS-2` | Both auto-resolve; **this is the workbook's silent-zero bug, now caught** `[FR-model §9 D4]` |
| **A5** | Unit type `DREDGER 12/10` exists | A row names `DREDGER 12/1` | **MUST NOT** auto-resolve. Creates a review item with `DREDGER 12/10` as top candidate, score in the review band |
| **A6** | No matching unit type | A row names `HD7857OTD` | Review item created with no confident candidate; row quarantined; **not** silently zero |
| **A7** | Candidates `MF420EX`, `MF-420E`, `MF420EXHV` all exist | A row names `MF420E` | Ambiguous → review item listing all candidates ranked |
| **A8** | Review item from A5 is pending | Admin resolves it as `merge` | Alias persisted; a later row with the same spelling auto-resolves without a queue entry |
| **A9** | Two `KSB` populations with different PA/UA/flow | Admin resolves as `split` | Two `unit_profiles` created under one `unit_types` row; **no** duplicate unit type |
| **A10** | Alias `MF420E` resolved and rows replayed | Replay runs | Quarantined rows become facts; exceptions marked resolved; `fr_results` gains a new version; batch reaches `accepted` |
| **A11** | Replay from A10 already ran | Replay runs again | Idempotent — no duplicate facts |
| **A12** | A dewatering pump name scores 0.97 against a hauling unit type | Resolution runs | **MUST NOT** auto-map — cross-activity auto-mapping is forbidden `[05 §4.3 F1]` |
| **A13** | `MFV290C` and `MF420EXHV` both exist | A row names `MFV290` | Resolves to (or proposes) `MFV290C`, never `MF420EXHV` — the digit-sequence term dominates |
| **A14** | Alias table contains `RF-85MW` → `RF85MW` | An admin tries to map `RF-85MW` → a different unit type | Rejected with `ALIAS_CONFLICT` — one normalized name, one canonical type `[05 §3.2 N2]` |
| **A15** | An auto-map occurs | Any auto-map | An `alias.auto_map` audit event exists with `auto: true` and is reversible |

## §4 Group B — Ingest validation

Covers [`04-ingest-pipeline.md`](./04-ingest-pipeline.md).

### §4.1 Structure and batching

| ID | Given | When | Then |
|---|---|---|---|
| **B1** | Valid shift file | Imported | Batch `accepted`; row counts match; facts persisted with `source = excel_import` |
| **B2** | A batch exists for (contractor, date, shift) | The identical file is imported again | `409 BATCH_DUPLICATE`; no data written |
| **B3** | Same batch key, different content | Imported without `replaceExisting` | `409 BATCH_CONFLICT` |
| **B4** | Same as B3 | Imported with `replaceExisting: true` | New batch created; original becomes `superseded`; both retained; `supersedes_id` set |
| **B5** | Shift 2 of a date is absent | Missing-batch query runs | The gap is reported as a finding, not silently ignored `[04 §5]` |
| **B6** | A file fails to parse | Imported | Batch `rejected`; file retained; no partial facts |
| **B7** | A batch contains one row that violates a database constraint | Imported | Whole batch rolls back — no partial persistence `[04 §3.2]` |
| **B8** | An FMS payload with an `Idempotency-Key` | Submitted twice | Second call returns the original result; one batch only |
| **B9** | An API token for contractor A | Submits a payload naming contractor B | `403 FORBIDDEN` `[11 §2.2]` |

### §4.2 Field and range validation

| ID | Given | When | Then |
|---|---|---|---|
| **B10** | Row missing `fuel_liters` | Imported | `FIELD_REQUIRED`, critical, row quarantined |
| **B11** | Row with `qty_units = -3` | Imported | `NEGATIVE_VALUE`, critical, quarantined |
| **B12** | HD785 with SPO range 58/77/93 L/hr; a row implies 120 L/hr | Imported | `FC_ABOVE_HIGH` **warning**; row **is** persisted and counted `[02 §6 I8]` |
| **B13** | Same unit; a row implies 30 L/hr | Imported | `FC_BELOW_LOW` warning; row persisted |
| **B14** | `qty_units` 3× the trailing 7-day median | Imported | `QTY_SPIKE` warning |
| **B15** | A hauling row without `rit_count` | Imported | `RIT_MISSING` warning; row persisted |
| **B16** | A supporting row with `production_bcm = 500` | Imported | `PRODUCTION_ON_NONPRODUCER` warning; the value is ignored by the engine but retained in raw |
| **B17** | An hourly row with `operating_hours` exceeding `qty_units × 1` | Imported | `HOURS_IMPLAUSIBLE`, critical |
| **B18** | Production materially below baseline, `shortfall_reason` empty | Imported | `SHORTFALL_REASON_MISSING` warning `[expert #2]` |
| **B19** | A unit type with no effective fuel range | Imported | `SPO_MISSING` warning; actual FR still computes, baseline unavailable |
| **B20** | No monthly plan for the period | FR requested | `PLAN_MISSING`; `frBaseline` is **`null`**, never `0` `[09 §1]` |

### §4.3 The no-silent-failure guarantee

| ID | Given | When | Then |
|---|---|---|---|
| **B21** | A batch of 100 rows, 7 of which quarantine | Imported | `rowCountAccepted = 93`, `rowCountRejected = 7`, **7 exceptions exist**, batch is `needs_review` |
| **B22** | Any quarantined row | Aggregates computed | The row contributes to no total **and** appears in the exception list — never one without the other `[02 §6 I4]` |
| **B23** | Manual-form submission | Submitted | Passes the identical validation set; `source = manual`; the actor is recorded `[04 §2.1 R3]` |

## §5 Group C — Calculation golden tests

Covers [`06-calculation-engine.md`](./06-calculation-engine.md). **These are the highest-value tests in the suite** — they prove the model is right.

### §5.1 Cycle-time and productivity

| ID | Input | Expected |
|---|---|---|
| **C1** | `haulerProductivity(3.9)` | **109.565217** BCM/hr `[02 §5.5]` |
| **C2** | `haulerProductivity(0.5)` | 279.64 BCM/hr (±0.01) |
| **C3** | `haulerProductivity(10.0)` | 52.39 BCM/hr (±0.01) |
| **C4** | `haulerProductivity(0.3)` | Throws or returns an error — below the 0.4 km model floor `[06 §5.1]` |
| **C5** | Distance increased by 1 km | Productivity falls; the curve is strictly monotonic decreasing over 0.5–10.4 km |

### §5.2 Golden Fuel Ratio values

Reference fleet from [`../02_FUEL_RATIO_CALCULATION.md`](../02_FUEL_RATIO_CALCULATION.md), denominator **86,930,000 BCM**.

| ID | Quantity | Expected (L/BCM) |
|---|---|---|
| **C6** | Loading FR | **0.169304** |
| **C7** | Hauling FR | **0.702778** |
| **C8** | Supporting FR | **0.382450** |
| **C9** | Dewatering FR | **0.422150** |
| **C10** | Total FR | **1.676682** |
| **C11** | Total equals the sum of the four components | Exact within 1e-6 `[02 §6 I1]`. Use a fixture where loading BCM and hauling BCM **differ** (within the 5% tolerance) — the assertion then fails if an implementation regresses to per-activity denominators `[06 §3.1]` |

Supporting evidence assertions:

| ID | Given | Then |
|---|---|---|
| **C12** | Supporting fleet at SPO rates | Annual fuel = 33,246,366 L (±1 L) before division |
| **C13** | Dewatering fleet at SPO rates | Annual fuel = 36,697,510 L (±1 L) |
| **C14** | EWH computation | Supporting `4121.28`, dewatering `4898.88` hr/yr `[02 §5.2]` |

### §5.3 Defect regressions

These prove the corrections are deliberate. Each maps to a defect in `[FR-model §9]`.

| ID | Defect | Test |
|---|---|---|
| **C15** | D11 — the `×1.05` multiplier | The engine's denominator is exactly 86,930,000. A test asserts **no** multiplier is applied anywhere `[02 §5.1]` |
| **C16** | D11 legacy mode | Run in legacy mode with denominator 91,276,500 → Supporting = **0.219933**, reproducing the workbook exactly |
| **C17** | D2 — misaligned fuel lookup | With correct alignment, Loading = 0.169304; with the workbook's misalignment, 0.154965. Both reproducible, the corrected one is the default |
| **C18** | D1 — truncated summation range | Supporting FR sums **all 14** listed rows. A fixture with 14 rows must not produce the 8-row figure |
| **C19** | D4 — name mismatch | `D85ESS2` (3 units) contributes to Supporting; its contribution is non-zero |
| **C20** | D5 — spelling variants | `D155A6R` + `D155A-6R` aggregate to 45 units, not 36 |
| **C21** | D3 — broken dewatering branch | Dewatering FR computes to a finite number; it can never be null when its inputs are present |

### §5.4 Roll-up and attribution

| ID | Given | When | Then |
|---|---|---|---|
| **C22** | Hour A: 100 L / 200 BCM (FR 0.5). Hour B: 300 L / 100 BCM (FR 3.0). Production is deliberately asymmetric so that the correct method and the wrong one give different answers | Day FR computed | **1.333** = 400 L / 300 BCM. The test **MUST** fail if the implementation returns 1.75, the mean of 0.5 and 3.0 `[06 §8.1]` |
| **C23** | Hour → shift → day → month chain | Rolled up | Each level equals `Σfuel / Σproduction` at that level |
| **C24** | Known actual and baseline | Attribution computed | `ΔL1 + ΔL2 + ΔL3` equals `FR_actual − FR_baseline` exactly `[06 §7.1]` |
| **C25** | Single unit type, Family A, population doubled, rates unchanged | Attribution computed | Population contribution ≈ 0 — `q` cancels in Family A `[06 §7.2]` |
| **C26** | Family B, population doubled | Attribution computed | FR doubles; population contribution is the whole delta |
| **C27** | Period with 60% batch coverage | FR requested | Result marked `provisional`; coverage reported `[06 §8.2]` |
| **C28** | Loading total and hauling total differ by 12% | FR computed | `PRODUCTION_MISMATCH` finding raised; `PRODUCTION_TOTAL` still uses hauling `[06 §3.3]` |

### §5.5 Determinism

| ID | Given | When | Then |
|---|---|---|---|
| **C29** | Unchanged facts and reference data | Recomputed | Identical result; `inputs_hash` unchanged; **no new version written** `[02 §6 I6]` |
| **C30** | An SPO fuel range is updated | Recomputed | New `fr_results` version; the prior version still readable `[02 §6 I7]` |
| **C31** | The engine version string changes | Recomputed | `inputs_hash` changes → new version, so a formula change can never silently rewrite history |

### §5.6 Analytics

| ID | Given | When | Then |
|---|---|---|---|
| **C32** | 10 daily points | Forecast requested | `422 INSUFFICIENT_HISTORY`; no fabricated series `[07 §2.2]` |
| **C33** | 60 points with a linear trend | Forecast requested | A method is selected, MAPE reported, and every point carries `lower`/`upper` |
| **C34** | Fuel forecast exists | Emission forecast requested | Equals the fuel forecast × factor, bounds included — the two never disagree `[07 §1]` |
| **C35** | No effective price | Cost requested | `cost = null` with `PRICE_MISSING`, never `0` `[07 §4.1 CO3]` |
| **C36** | Emission factor changed today | Historical emission requested | Uses the factor effective at that time, not the new one `[07 §3]` |
| **C37** | Simulator called with distance 4.6 km | Baseline recomputed | Matches the engine's own baseline path for that distance — no drift `[07 §5.1 SIM2]` |
| **C38** | Gap-solver produces options | Response inspected | **Every** option has `formula`, `inputs`, `assumptions`, `impact`, `confidence`; an option lacking any is not emitted `[07 §6.3]` |
| **C39** | Gap-solver proposes adding haul units | Response inspected | Side effect on Supporting/Dewatering FR is reported `[07 §6.4 GS4]` |

## §6 Group D — Audit and security

Covers [`11-security-and-audit.md`](./11-security-and-audit.md).

| ID | Given | When | Then |
|---|---|---|---|
| **D1** | Any batch import | Completed | `raw_ingest_rows` holds the payload **verbatim**, byte-comparable to the source |
| **D2** | Any alias decision | Applied | `audit_events` records actor, before, after, timestamp |
| **D3** | An SPO value update | Applied | Audited **and** effect-dated; the previous record is retained with `effective_to` set |
| **D4** | Any audit event | An `UPDATE` or `DELETE` is attempted with the application role | Rejected — the trail is append-only `[11 §4.1 A1]` |
| **D5** | A displayed figure | Reconstruction attempted | Raw rows, SPO versions, plan, denominator, and mapping decisions are all recoverable `[11 §4.3]` |
| **D6** | Operator/Analis role | Calls `POST /review-items/{id}/resolve` | `403 FORBIDDEN` |
| **D7** | Operator/Analis role | Calls `PUT /spo/fuel-ranges` | `403 FORBIDDEN` |
| **D8** | Operator/Analis role | Calls `POST /ingest/excel` | `202` — operators may ingest but not change reference data `[11 §3.2 AZ4]` |
| **D9** | An API token | Calls any endpoint other than `POST /ingest/fms` | `403 FORBIDDEN` |
| **D10** | An expired access token | Any request | `401 UNAUTHENTICATED` |
| **D11** | A revoked refresh token | Refresh attempted | `401`; no new tokens issued |
| **D12** | A revoked API token | FMS submission | `401`; no batch created |
| **D13** | Insight generated | Output validated | Every numeric token in the response exists in the input payload; otherwise `INSIGHT_NUMERIC_VIOLATION` and the deterministic fallback is served `[08 §2]` |
| **D14** | The LLM provider is unreachable | Insight requested | Layer-1 deterministic summary returned; the request does not fail `[08 §7.3 G1]` |
| **D15** | Any error response | Inspected | Contains `requestId`, and no stack trace or internal identifier `[11 §7]` |

## §7 Fixtures

| Fixture | Content |
|---|---|
| `reference.seed` | Canonical unit types, aliases, SPO ranges, availability, productivity, 2026 target of 86,930,000 BCM |
| `golden-fleet.fixture` | The exact populations, fuel rates, and productivities that reproduce §5.2 |
| `messy-batch.xlsx` | One shift containing every planted hazard: `RF-85MW`, `D85ESS-2`, `DREDGER 12/1`, `HD7857OTD`, `FM9␠`, an over-range fuel row, a missing `rit_count` |
| `clean-batch.xlsx` | A fully valid shift for happy-path tests |
| `duplicate-batch.xlsx` | Byte-identical to `clean-batch.xlsx`, for B2 |
| `timeseries-90d.fixture` | 90 days of hourly data with trend and seasonality, for forecast tests |
| `users.seed` | One admin, one operator |

> Fixtures **MUST** use real unit codes and real fuel rates from the verified model. A test that passes on invented data proves nothing about this system.

## §8 CI gate

```mermaid
flowchart LR
    PUSH([Push / PR]) --> LINT["Lint + typecheck"]
    LINT --> UNIT["Unit tests"]
    UNIT --> INT["Integration tests<br/>(ephemeral Postgres)"]
    INT --> E2E["E2E tests"]
    E2E --> GOLD{"Group C<br/>golden values pass?"}
    GOLD -->|no| FAIL([Block merge])
    GOLD -->|yes| COV{"Coverage thresholds met?"}
    COV -->|no| FAIL
    COV -->|yes| PASS([Merge allowed])
```

| Gate | Requirement |
|---|---|
| Group C | **100% pass, no exceptions.** A failing golden value means the system is computing the wrong number and MUST block the merge |
| Groups A, B, D | 100% pass |
| Coverage — `calculation/`, `alias/`, `ingest/` | ≥ 90% lines |
| Coverage — overall | ≥ 75% lines |

```yaml
document: 13-test-specification
version: 1.0
levels: { unit: jest, integration: jest_plus_ephemeral_postgres, e2e: jest_supertest }
float_tolerance_relative: 1e-6
groups:
  A: { name: alias_resolution, cases: 15 }
  B: { name: ingest_validation, cases: 23 }
  C: { name: calculation_golden, cases: 39 }
  D: { name: audit_and_security, cases: 15 }
golden_values:
  hauler_productivity_3_9km_bcm_per_hr: 109.565217
  loading_l_per_bcm: 0.169304
  hauling_l_per_bcm: 0.702778
  supporting_l_per_bcm: 0.382450
  dewatering_l_per_bcm: 0.422150
  total_l_per_bcm: 1.676682
  denominator_bcm: 86930000
legacy_mode_regression:
  denominator_bcm: 91276500
  supporting_l_per_bcm: 0.219933
  loading_l_per_bcm: 0.154965
critical_behaviours_tested:
  - no_silent_zero_contribution
  - ratio_rollup_never_mean_of_ratios
  - no_hidden_multiplier_on_denominator
  - lever_attribution_sums_exactly
  - llm_numbers_validated_against_payload
  - audit_trail_append_only
  - cross_activity_auto_map_forbidden
ci_gate:
  group_c_must_pass: true
  coverage_core_modules_min: 0.90
  coverage_overall_min: 0.75
```
