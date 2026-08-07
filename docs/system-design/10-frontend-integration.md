# Frontend Integration

> **Purpose** — How the features map onto the **existing** `web/` application: which components are reused as-is, what must be built, which routes are added, and which design-system rules constrain all of it.
> **Read this if** — you are building any screen, adding a route, or extending the component layer.
> **Depends on** — [`09-api-contract.md`](./09-api-contract.md) for data, [`../../design-system/DESIGN.md`](../../design-system/DESIGN.md) for visual rules, [`../DESIGN_SYSTEM_PROVENANCE.md`](../DESIGN_SYSTEM_PROVENANCE.md) for reuse boundaries.
> **Defines** — route and navigation additions, role gating, component reuse map, the build-list of missing components, state and data-fetching conventions, i18n and export rules.

---

## §1 Starting point

`web/` already exists and is **kept, not replaced** `[team]`. Its state today:

| Layer | Status |
|---|---|
| Shell — sidebar, topbar, theme, i18n, command palette, role switch | **Built and working** |
| Domain component layer — `components/mine/*` | **Built**, 20 presentational components carried over with organizer permission |
| shadcn primitives — `components/ui/*` | **Built**, ~30 components |
| Design tokens | **Built**, `design-system/styles/tokens.css` is the single source of truth |
| Feature pages — `pages/*.tsx` | **Built** for dashboard, contractor, activity, SPO, reference, ingest, review, analytics, and settings |
| Data layer, API client, feature logic | **Built** with typed Zod adapters, mock/live transports, query hooks, mutation endpoints, and contract fixtures |

Per [`../DESIGN_SYSTEM_PROVENANCE.md`](../DESIGN_SYSTEM_PROVENANCE.md), the reuse permission covers **presentational code only**. All feature logic, data models, calculations, and pages **MUST** be written fresh — 23 domain-bound components from the original prototype were deliberately left behind. Any component that encodes fuel-ratio meaning is new work by design.

## §2 Routes and navigation

Existing view keys `web/src/state/views.ts`: `dashboard`, `kontraktor`, `aktivitas`, `spo`, `referensi`, `pengaturan`, `styleguide`.

### §2.1 Mapping and additions

| View key | Status | Purpose | Capability |
|---|---|---|---|
| `dashboard` | exists | Multi-contractor FR overview, ranking, trend, headline emission and cost | — |
| `kontraktor` | exists | Per-contractor detail, drill-down, claim report | — |
| `aktivitas` | exists | Activity breakdown (Loading/Hauling/Supporting/Dewatering), unit-type drill-down | — |
| `spo` | exists | Baseline vs actual, lever attribution, what-if simulator, gap-solver | — |
| `referensi` | exists | Unit master data, aliases, SPO tables, monthly plans, prices | `manage_reference_data` |
| `pengaturan` | exists | Settings, users, API tokens, emission factor | `manage_system` |
| **`ingest`** | **new** | Excel upload, batch list and detail, manual entry form | — |
| **`review`** | **new** | Alias review queue and exception centre | `manage_reference_data` for decisions |
| **`analitik`** | **new** | Forecasts (fuel, emission, cost), gap-solver options | — |
| `styleguide` | exists | Living design documentation | `manage_system` |

Additions go in `web/src/state/views.ts` (`VIEW_KEYS`) and `web/src/data/nav.ts` (`NAV`), reusing the existing `NavGroup` taxonomy: `ingest` → `monitoring`, `review` → `monitoring`, `analitik` → `analysis`.

### §2.2 Role gating

`web/src/lib/roles.ts` defines roles `admin | user` and capabilities `manage_reference_data`, `manage_system`.

| Design role `[02 §1]` | Frontend role value | Capabilities |
|---|---|---|
| Admin | `admin` | both |
| Operator/Analis | `user` | none of the two — full read access, ingest, corrections |

> **MUST NOT** rename the frontend role values. `user` is the Operator/Analis role. The existing `can(role, capability)` helper stays the single gate; **new capabilities are added to `MATRIX`, not checked ad hoc in components.**

Recommended additions: `resolve_review_items` (admin), `manage_plans` (admin), `import_data` (both).

> Frontend gating is a usability affordance only. Authorisation is enforced server-side `[11 §3]`.

## §3 Component reuse map

Every component below **exists** at `web/src/components/mine/`. Verified against the tree.

| Feature area | Reused components |
|---|---|
| **FR dashboard** | `MineMetricCard` (KPI tiles, with `MiniSparkline` in its `spark` slot), `SegmentBar` (four-activity split), `MineProgressBar` (attainment vs plan), `ProductionTrendChart` (actual/target/forecast — its `ProductionPoint` type **already has a `forecast` series**), `MineStatusBadge`, `tone.ts` threshold mappers |
| **Contractor comparison** | `MineTable`, `MineFilterBar` (tabs with counts, search, period, sort), `MineStatusBadge` |
| **Activity breakdown** | `SegmentBar`, `MineMetricCard`, `MineTable`, `MineCardHeader` (with `count`) |
| **Alias review queue** | `MineTable`, `MineFilterBar` (pending/resolved/dismissed with counts), `ConfidenceLabel` (match score), `EntityChips` (spelling variants), `QuickActions` + `ActionConfirmDialog` (its `affectedCodes` prop is exactly "units affected by this merge"), `EmptyState` |
| **Exception centre** | `MineFilterBar` (severity tabs), `MineTable`, `MineStatusBadge`, `IconTile`, `InfoBlock`/`FactGrid` in a detail panel, `NotificationCenter` (topbar surface) |
| **Ingest batches** | `MineTable`, `MineCardHeader`, `MineStatusBadge` (via the mapping in §3.1), `SegmentBar` (accepted/rejected/quarantined split), `MinePageHeader` |
| **LLM insight** | `InfoBlock` (title + prose), `ConfidenceLabel`, `FactGrid`, `MineCardHeader` |
| **Gap-solver** | `InfoBlock` (per-option transparency), `FactGrid` (inputs with units and sources), `MineMetricCard` (impact figures), `ActionConfirmDialog` |
| **All pages** | `MinePageHeader`, `RouteFallback`, `EmptyState`, `ui/*` primitives |

The styleguide sections are useful reference implementations: `DomainScoresSection.tsx` is already written with fuel-ratio copy, and `DomainContentSection.tsx`'s example text is literally an alias-merge recommendation.

### §3.1 Status vocabulary mapping

`MineStatusBadge` accepts exactly five values — `active`, `normal`, `watch`, `critical`, `draft` — while the domain has several richer status sets. The mapping is **not** one-to-one and **MUST** be centralised in a single helper rather than re-derived per screen.

| Domain value | Source | Badge status |
|---|---|---|
| `uploaded`, `parsing`, `validating` | `batch_status_enum` `[03 §4]` | `draft` |
| `needs_review` | `batch_status_enum` | `watch` |
| `accepted` | `batch_status_enum` | `normal` |
| `rejected` | `batch_status_enum` | `critical` |
| `superseded` | `batch_status_enum` | `draft` |
| `pending` | `review_status_enum` | `watch` |
| `resolved` | `review_status_enum` | `normal` |
| `dismissed` | `review_status_enum` | `draft` |
| `info` | `severity_enum` | `normal` |
| `warning` | `severity_enum` | `watch` |
| `critical` | `severity_enum` | `critical` |
| FR within baseline tolerance | computed | `normal` |
| FR above baseline, below alert threshold | computed | `watch` |
| FR above alert threshold | computed | `critical` |

> Because the badge collapses distinct domain states onto shared visuals — `uploaded` and `superseded` both render as `draft` — the **label text MUST carry the precise domain term**. The colour is a summary, never the whole message; this is the same reasoning as the design rule that charts must not rely on colour alone `[§5]`.

## §4 Components to build

The original gap list is historical. The following components are now implemented; the remaining
acceptance work is tracked in `docs/04_IMPLEMENTATION_AUDIT.md` rather than being treated as an
unverified design TODO.

| # | Component | Needed by | Notes |
|---|---|---|---|
| 1 | **File dropzone / upload** | Ingest | No upload component exists anywhere in the app |
| 2 | **Job progress + toasts** | Ingest, replay | Nothing models "batch 40% processed, 3 errors"; no toast system exists |
| 3 | **Table sorting, pagination, row selection, bulk actions** | Review queue, exception centre | `MineTable` has none; `ui/pagination` exists but is unused. Bulk accept/reject is required `[05 §5.3]` |
| 4 | **Detail sheet wrapper** | Every feature | `ui/sheet` and `ui/dialog` exist, but no `Mine`-level row→detail convention |
| 5 | **Provenance / data-state badge** | Everything | Must distinguish measured · derived · baseline · forecast · simulated · LLM-generated. Required by `[09 §1.3]` and by the design rule that charts must not rely on colour alone |
| 6 | **Forecast uncertainty band** | Forecasts | `ProductionTrendChart` draws a dashed forecast line but has no interval band and no `ReferenceLine` for plan thresholds `[07 §2.5]` |
| 7 | **Comparison charts** | Contractor ranking, unit outliers | Only area charts exist. Need bar/column, stacked bar, and scatter (fuel vs distance) |
| 8 | **Filter depth** | Exception centre, facts | `MineFilterBar` has one period select and one sort; needs date range, multi-select facets, active-filter chips |
| 9 | **Diff / side-by-side compare** | Alias review | `EntityChips` lists entities but does not pair raw against canonical |
| 10 | **Command registry** | Command palette | `CommandPalette` hard-codes commands from `NAV`; feature commands need registration |
| 11 | **Notification store** | Alerts | `NotificationCenter` takes `items` as a prop with no store, no read/unread mutation, no polling |
| 12 | **Number/unit formatter** | Everything | Central `L/BCM`, `BCM`, `L`, `IDR`, `kg CO₂e` formatting with `tabular-nums` and the rounding rules of `[06 §9]` |

> **Build order:** 12, 5, 4, 1, 2, 3 first — they are prerequisites for most screens. Items 6–11 follow their features.

## §5 Design-system rules that bind this work

From [`../../design-system/DESIGN.md`](../../design-system/DESIGN.md). Violating these breaks the visual contract.

| Rule | Requirement |
|---|---|
| Tokens only | Use token-backed Tailwind utilities. **Never** raw colour values. `design-system/styles/tokens.css` is the sole source of values |
| `--signal` red | Kideco red is **directional** — CTAs, alerts, important-data highlights. **Never** wash surfaces, table rows, or large blocks in red |
| `--primary` graphite | Active state, sidebar, brand panel — not the accent |
| State colours | `success`/`warning`/`info`/`destructive` stay distinct from brand red. Do not signal every state in red |
| Typography floor | Minimum 11px via `text-2xs`. Arbitrary `text-[10px]`/`text-[11px]` is banned |
| Technical values | **Fragment Mono** for IDs, timestamps, sensor values, and operational numbers; `tabular-nums` for figures |
| Heading ladder | Page title via `MinePageHeader` (24px), section 16–20px, body 14px, caption 11–12px. Visibly stepped, no fluid scaling |
| Charts | **Never rely on colour alone** — always label. Directly relevant given forecast, baseline, and simulated series |
| Elevation | Border + muted background preferred; reserve shadows for modals, popovers, drawers, dropdowns |
| Cards | Avoid nesting card-in-card without clear need |
| Dark mode | Contrast must hold in both themes |

### §5.1 Series encoding convention

Because the app now shows four kinds of number in one chart, encoding **MUST** be consistent everywhere:

| Series | Encoding |
|---|---|
| Actual (measured) | Solid line with gradient fill |
| Baseline / SPO | Dotted line |
| Plan / target | Dashed reference line |
| Forecast | Dashed line **plus** shaded interval band |
| Simulated | Dashed line with a visible "simulated" label |

Every one of these also carries the provenance badge (§4 item 5), so the distinction never rests on line style alone.

## §6 Data and state

Live responses follow the API contract exactly: list data is an array and pagination is retained in
`meta.page`; adapters do not manufacture `[]` or `0` for missing mandatory server fields. A missing
domain value remains `null` and is rendered as `—` with its reason. Forecast history is supplied by
the server's measured-series calculation, and batch detail may include the public `postProcess`
status object. Large list clients pass `page`, `pageSize`, filters, and endpoint-allowlisted `sort`
values to the server instead of slicing an unbounded response in the browser.

The dashboard export path implements CSV, native XLSX, and browser print/PDF with the provenance
header above. Each export records a server-side `export.generate` audit event before the download.

| Concern | Convention |
|---|---|
| API client | One typed client generated from or hand-mirrored against the OpenAPI spec `[09 §5]`, in `web/src/lib/api/` |
| Server state | React Query (or equivalent) — keyed by scope + period; the envelope's `meta.provenance` is retained, not discarded |
| Session | Extend the existing `state/session-store.tsx` with tokens and the real user; keep the existing role-switch behaviour for demos |
| Period | **Two distinct concepts — do not conflate them.** `lib/period.ts` defines a UI *quick filter* over a recent time window (`all`, `shift`, `today`, `7d`); the API's `periodType` is an *aggregation level* (`hour`, `shift`, `day`, `month`, `year`) `[09 §1.2]`. The word `shift` appears in both with different meanings. Extend the UI filter with `month` and a custom date range, and translate filter → (`periodType`, `from`, `to`) in one place in the API client |
| Error surfacing | The envelope's `error.code` maps to a translated message; `requestId` is shown in the detail view |
| Null handling | A `null` figure renders as `—` with its warning reason in a tooltip. It **MUST NOT** render as `0` `[02 §6 I4]` |
| Provisional data | When `meta.provenance.provisional` is true, the screen shows a coverage banner `[06 §8.2]` |

## §7 Export

Client-side and WYSIWYG: the export reproduces **exactly what is displayed**, honouring the active filters, scope, and period `[team]`.

- **E1** — No server-side report builder.
- **E2** — Table exports go to CSV/XLSX; report views go to PDF via print styling.
- **E3** — Every export embeds a provenance header: scope, period, SPO version, denominator, coverage, generation timestamp `[09 §1.3]`.
- **E4** — Exports of provisional data carry the provisional label in the file itself.

## §8 Internationalisation

`web/src/i18n/translations.ts` currently covers `app`, `nav`, `common`, `filter`, `actions`, `notif`, `cmd`, `page`, `login`, `role`, `account`, `confidence`.

- **I18N1** — Every new string is added to **both** `id` and `en`. UI default is Indonesian `[team]`.
- **I18N2** — New key namespaces: `fr`, `ingest`, `review`, `exception`, `forecast`, `insight`, `gap`, `claim`, `spo`, `plan`.
- **I18N3** — Technical terms stay untranslated in both locales: *Fuel Ratio*, *BCM*, *baseline*, *shift*, *SPO*, *PA*, *UA*.
- **I18N4** — Units are not translated: `L/BCM`, `L/hr`, `BCM/hr`, `kg CO₂e`.
- **I18N5** — LLM insight text arrives already in Indonesian from the server `[08 §5.1]` and is **not** run through i18n.

## §9 Screen inventory

| Screen | Route | Key content |
|---|---|---|
| Dashboard | `/dashboard` | Total FR vs baseline, four-activity segment bar, contractor ranking, trend with forecast, emission and cost tiles, open-exception count |
| Contractors | `/kontraktor` | Contractor list with FR and deviation; detail with drill-down, claim report, insight panel |
| Activities | `/aktivitas` | Per-activity FR, unit-type table with implied L/hr against SPO range, outlier highlighting |
| SPO alignment | `/spo` | Baseline vs actual, lever attribution, what-if simulator, gap-solver options |
| Ingest | `/ingest` | Upload dropzone, batch list with status, batch detail with per-row outcome, manual entry form, missing-shift indicator |
| Review | `/review` | Alias queue with ranked candidates and bulk actions; exception centre with severity filters |
| Analytics | `/analitik` | Fuel/emission/cost forecasts with intervals and method labels |
| Reference | `/referensi` | Unit types, aliases, profiles, SPO tables (conflicted values flagged), monthly plans, prices |
| Settings | `/pengaturan` | Users, API tokens, emission factor with citation, thresholds, shift boundaries |

```yaml
document: 10-frontend-integration
version: 1.0
existing_app_kept: true
new_view_keys: [ingest, review, analitik]
frontend_roles: { admin: admin, operator_analis: user }
role_gate_helper: "can(role, capability) in web/src/lib/roles.ts"
reusable_components:
  - MineMetricCard
  - MineTable
  - MineStatusBadge
  - MineProgressBar
  - SegmentBar
  - MiniSparkline
  - ProductionTrendChart
  - MineFilterBar
  - MinePageHeader
  - MineCardHeader
  - ConfidenceLabel
  - IconTile
  - EmptyState
  - QuickActions
  - ActionConfirmDialog
  - NotificationCenter
  - InfoBlock
  - FactGrid
  - EntityChips
  - RouteFallback
components_to_build:
  - file_dropzone
  - job_progress_and_toasts
  - table_sort_paginate_select_bulk
  - detail_sheet_wrapper
  - provenance_data_state_badge
  - forecast_uncertainty_band
  - comparison_charts
  - filter_depth_daterange_facets
  - diff_side_by_side
  - command_registry
  - notification_store
  - number_unit_formatter
build_order_first: [number_unit_formatter, provenance_badge, detail_sheet, dropzone, toasts, table_capabilities]
series_encoding:
  actual: solid_with_gradient
  baseline: dotted
  plan: dashed_reference_line
  forecast: dashed_plus_interval_band
  simulated: dashed_with_label
export: client_side_wysiwyg_with_provenance_header
i18n_locales: [id, en]
ui_default_language: id
```
