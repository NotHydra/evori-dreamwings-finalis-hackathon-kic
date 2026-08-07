# Kideco Fuel Ratio Monitoring System — Revalidated Implementation Audit

> Date: 8 August 2026  
> Authority: `docs/02_FUEL_RATIO_CALCULATION.md` → `docs/transcript/` → `docs/system-design/` → `design-system/` → implementation  
> Rule: an earlier `PASS` is not evidence unless a current command or test proves it.

## Current evidence

| Area | Command/evidence | Result |
|---|---|---|
| Server formatting, lint, types, build, tests, and coverage | `cd server && TEST_DATABASE_ADMIN_URL=... npm run verify` | **PASS** — latest full verify passed formatting, lint, typecheck, build, all 34 suites, and configured coverage thresholds; the named suites report 120 unit, 10 migration, 3 seed, 12 auth, 26 ingest, 6 master-data, 9 calculation, 2 insight, and 4 e2e tests |
| Server unit tests | included in `npm run verify` | **PASS** — 27 suites, 120 tests |
| Fresh and second-run migrations | included in `npm run verify` | **PASS** — 10 migration assertions, including B7 whole-batch rollback and separately authenticated application-role audit immutability |
| Deterministic reference/demo seed | `npm run test:seed` | **PASS** — 3 tests; demo is 90 days, 3 contractors, one missing shift, one pending review, one insight cache; second run is idempotent |
| Auth integration | `npm run test:auth` | **PASS** — 12 tests |
| Ingest integration | `npm run test:ingest` | **PASS** — 26 tests, including independent B2–B4, B8–B9, B10–B23 assertions |
| Master-data/read-model integration | `npm run test:master-data` | **PASS** — 6 tests; canonical array pagination, enriched `review-items`, primitive settings, and operator denial exercised |
| Calculation integration | `npm run test:calculation` | **PASS** — 9 tests, including explicit B20 `PLAN_MISSING`/null-baseline and gap-solver engine simulation impacts |
| Insight integration | `npm run test:insight` | **PASS** — 2 tests; HTTP provider failure falls back deterministically, audits the generation, and sends threshold notifications to the requester/admin recipient set |
| HTTP e2e | `npm run test:e2e` | **PASS** — 4 tests |
| Coverage | `npm run test:cov -- --runInBand` | **PASS** — 86.07% lines overall on the latest full run; configured thresholds: overall ≥75%, calculation ≥90%, alias/master-data resolution ≥90%, ingest pipeline/parser ≥90%; `src/read-model/**` and the maintenance CLI are explicitly excluded and therefore are not claimed covered |
| Web quality gate | `cd web && npm run check && npm run build` | **PASS** — 75 tests; live adapters reject missing mandatory arrays, the 69-operation fixture registry is complete and checked against the OpenAPI method/path inventory, server pagination is wired for large tables, native XLSX/CSV provenance exports are covered, and analytical charts no longer synthesize missing values as zero |
| Fresh application-stack smoke | disposable Docker stack | **PASS (verified scope)** — image build, empty migration, reference/demo seed twice, 3 contractors, both role logins, clean/hazardous CSV ingest, visible quarantine, operator denial, dashboard, fuel claim, forecast, corrected export audit, and cleanup; a malformed hazardous row correctly remained `needs_review` after the attempted resolution |
| Disposable PostgreSQL cleanup | `docker compose down -v` after smoke | **PASS** — containers, network, and disposable named volume removed |
| Git/GitHub mutation | no command run | **NOT RUN**, by repository policy |

## Status by phase

### Fase 0 — Build, quality gate, and harness: PASS

`ignoreDeprecations` was removed without changing the module system. The server scripts now include `test:integration`, `test:all`, `coverage`, and `verify`. Integration tests use one migration list and fail clearly when `TEST_DATABASE_ADMIN_URL` is absent; they do not silently skip PostgreSQL-dependent tests.

### Fase 1 — Ingest, replay, raw data, and Stage 7: PASS (verified scope)

The forward-only ingest-integrity migration stores original file bytes and hashes, raw rows, normalized payloads, replay keys, post-process jobs, and required indexes. Excel parsing preserves extra columns. Ingest and replay use the same normalization/validation path, WITA conversion is explicit, invalid fields remain visible exceptions, replacements retain superseded evidence, and replay is idempotent through `source_raw_row_id`.

Stage 7 has durable jobs, unique enqueue, retry/stale-lock fields, visible post-process status, and a fresh Docker smoke. The smoke found and fixed a TypeORM criteria bug in job status updates; after the fix there were no worker errors and 539 accepted demo jobs completed. The deliberately pending-review batch is not post-processed until resolution. A full worker fault-injection matrix remains **NOT VERIFIED**.

### Fase 2 — Calculation and provenance: PASS (verified scope)

Facts and roll-ups filter `accepted`/`needs_review` and exclude superseded batches. Coverage uses expected two-shift cadence, missing shifts are returned by `GET /batches?missingOnly=true`, canonical snapshots are stable-hashed, same inputs are a no-op, and changed plan/SPO values create new versions. Actual rows are keyed by `(activity, unitTypeId)`, shared production denominator rules are preserved, and activity attribution sums to the total delta.

The golden total remains `1.676682 L/BCM`. Executable test names now carry all catalogue ranges A1–A15, B1–B23, C1–C39, and D1–D15, including the added B7 rollback test; independent fixture-level proof for every combined range remains **PARTIAL**.

### Fase 3 — API, admin mutations, audit, and security: PARTIAL

Implemented and verified in source or focused integration tests:

- contractor, SPO, plan, target, price, settings, users, exception, batch replacement, export audit, audit-event, and read-model routes;
- canonical list response shape: `data: []` and `meta.page`;
- bulk review body with nested `decision`;
- batch `postProcess` status without internal stack traces;
- shared `AuditService` for auth, tokens, calculation, ingest/replay, alias/review, admin, insight, and notification mutations;
- actor user/token, before/after state, request context, and automatic-action context;
- durable rate-limit counters, upload signature/size validation, refresh rotation, database role grants, and allowlisted `sort` handling across list read models; the migration suite proves the application role cannot update or delete `audit_events`.

Remaining **PARTIAL/NOT VERIFIED** items are exhaustive synchronization of all operations across DTOs, mock transport, Zod schemas, and OpenAPI examples; and the full role/token denial matrix. Core D6/D7 operator denials, a broad operator admin-mutation matrix, and D9 valid-token restriction now pass in integration coverage. The client now uses typed schemas for batch rows, settings mutations, audit events, and a concrete fixture registry covering all 69 current operation IDs. A read-only count of `docs/system-design/09-api-contract.md` finds 52 paths and 69 operations (the earlier “62 operations” label was stale and omitted current admin/export operations); the web parity test now compares those method/path pairs directly. A clean disposable-stack capture exercised all 69 operations with canonical envelopes; `forecast` correctly returned typed `422` for insufficient history, and logout passed with the required access token. The separately authenticated application-role test and `export.generate` audit path now pass in integration coverage.

### Fase 4 — Analytics and insight: PASS (verified scope)

Analytics reads engine-owned measured series. Dashboard responses now include total, four activities, ranking, trend, emission, cost, open exceptions, pending review, and missing batches. Forecast history is returned by the server and is no longer fabricated by the frontend. Gap-solver options now rerun through `CalculationService.previewBaseline` and effect-dated price/emission factors; options are omitted when any required impact is unavailable, and the integration test asserts formula, inputs, assumptions, side effects, confidence, and numeric impacts. Insight force-refresh remains rate-limited and deterministic fallback remains the safety path.

The Claude adapter/provider error and deterministic fallback primitives have unit coverage. The insight integration suite now proves the full HTTP provider-failure path returns deterministic fallback, records `insight.generate`, and delivers threshold notifications to the requester/admin recipient set. Terminal post-process retry/backoff and critical notification behavior now have focused unit coverage. CSV, native XLSX, and browser print/PDF helpers carry export provenance and call the server-side `export.generate` audit path, which passes calculation integration coverage.

### Fase 5 — Frontend live mode: PARTIAL

Typed adapters now preserve `null`, reject missing mandatory arrays with `ContractError`, consume canonical list responses, pass pagination filters, support refresh single-flight retry, and keep role/capability checks at route level. Token styling remains bound to `design-system/styles/tokens.css`; new API-derived forecast history and batch post-process fields are typed.

The visual matrix is now **PASS (verified scope)**: 32 combinations (mock/live × admin/operator × Indonesian/English × light/dark × desktop/mobile) reached `/dashboard`; direct operator access to the admin settings route produced the forbidden state in both transports. Representative live and mock dashboard/account-menu screenshots were inspected. Remaining acceptance work is secondary mutation/export flows not covered by browser acceptance. The client fixture registry covers every operation ID and its method/path inventory matches OpenAPI, but exhaustive DTO/Zod/mock/live-response synchronization remains partial. Principal admin mutation forms are now present for contractor, unit/profile/alias, SPO, plan/target/price/settings, users/tokens, exception acknowledgement, and batch replacement. Server-side pagination is wired for the principal large tables. The dashboard/activity UI omits rows that lack required numeric inputs instead of converting them to zero, while empty analytical values remain `null` at the adapter boundary.

## Regression evidence retained

The current suites cover the critical regressions for superseded facts, invalid replay values, duplicate replay, raw Excel bytes and extra columns, WITA-to-UTC storage, plan/SPO hash changes, attribution totals, missing-shift coverage, bulk-review body, audit creation, upload spoof/oversize rejection, and role/API-token authorization. Catalogue ranges are attached to executable test names; fixture-by-fixture independence for all 92 cases remains **PARTIAL**.

## Remaining acceptance gates

1. Split the combined catalogue ranges into independently asserted A1–A15, B1–B23, C1–C39, and D1–D15 tests where a single test currently covers several cases.
2. Complete OpenAPI/DTO/Zod/mock/contract-fixture synchronization for all 69 operations in the current contract, including `sort`, batch rows, replacement, post-process, export audit, and effect-dated mutation responses.
3. Complete live-mode mutation/export browser acceptance for the secondary flows.
4. Add independently asserted catalogue fixtures and complete the full role/token denial matrix; the fresh-stack clean/hazardous ingest, dashboard/claim/forecast/export smoke, capability checks, visual matrix, and gap-solver engine regression now pass in their verified scopes.

Until those gates pass, this audit records the implementation as **substantially remediated but not final-acceptance complete**.
