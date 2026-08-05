# HANDOFF — Context Summary for a New Agent

**Status as of 2026-08-05.** This is a point-in-time snapshot of *where the project stands and what to do next*. The specification documents in [`docs/system-design/`](docs/system-design/) stay authoritative and current; this file can go stale. When they disagree, **the design documents win**.

---

## 1. Start here

You are picking up a project where **all planning is finished and the backend implementation is underway**. Continue the specified phases; do not redesign the architecture.

Read in this order — about 15 minutes total:

| # | Read | Why |
|---|---|---|
| 1 | [`AGENTS.md`](AGENTS.md) | The rules. Note **§0: never run any git or GitHub command.** Non-negotiable |
| 2 | **This file** | What was decided, what state things are in, what to build next |
| 3 | [`server/AGENTS.md`](server/AGENTS.md) | The backend contract |
| 4 | [`docs/system-design/00-README.md`](docs/system-design/00-README.md) | Index of the 14 specs, with a reading order per task |

Then start at [§6 Your next task](#6-your-next-task-build-server); the current next phase is Phase 5.

> **Do not read all 14 design documents up front.** They total ~5,400 lines. Document `00-README.md §4` tells you exactly which two or three to read for the task in front of you.

---

## 2. The project in one page

**Sistem Monitoring Fuel Ratio** — an internal web system for **Kideco**, an Indonesian open-pit coal mining company, built for the Kideco Innovation Challenge (KIC) 2026 hackathon final by team **Evori Dreamwings**.

### The business problem

Kideco's 2026 forecast puts operational **Fuel Ratio 17% over the annual plan**. Mining contractors bill Kideco for the diesel their equipment burns, so an inflated ratio means inflated claims. Kideco's own analysis blames two things: production equipment running below planned productivity, and an oversized population of support and dewatering equipment.

Today the calculation lives in a spreadsheet that is **provably wrong** — an audit found 11 defects, three of them material, including a summation range that silently omitted 6 of 14 equipment rows. This system replaces that with something automated and auditable.

### The metric

**Fuel Ratio (FR) = liters of diesel per bank cubic meter of overburden moved (`L/BCM`).** It decomposes by activity:

```
Total FR = Loading FR + Hauling FR + Supporting FR + Dewatering FR
```

| Activity | Equipment | Produces BCM? |
|---|---|---|
| **Loading** | Excavators | Yes |
| **Hauling** | Dump trucks (HD785) | Yes |
| **Supporting** | Dozers, graders, water and fuel trucks | No |
| **Dewatering** | Pumps, dredgers, gensets | No |

Loading and Hauling use a production-weighted formula; Supporting and Dewatering spread their annual fuel over total mine production. Roughly **48% of total FR comes from equipment that produces no BCM at all** — which is exactly the case study's complaint, quantified.

### Who uses it

Two roles, **both internal Kideco staff**:

- **Admin** — master data, SPO reference values, monthly plans, alias review queue, users.
- **Operator/Analis** — imports contractor data, corrects rejected rows, reads dashboards, generates reports.

**Contractors are not users.** They hand over Excel files; a Kideco operator imports them.

---

## 3. Where things stand

| Part | State | Notes |
|---|---|---|
| `docs/02_FUEL_RATIO_CALCULATION.md` | ✅ Complete | Audited model, 11 defects catalogued, golden values verified. **The numeric authority** |
| `docs/03_REFERENCE_FUEL_CONSUMPTION.md` | ✅ Complete | 524 source lookup entries deduplicated from 1,154 rows; 131 flagged as conflicted and four invalid range orderings retained for review |
| `docs/transcript/` | ✅ Complete | Two domain-expert discussions; the manual transcript of the second is authoritative |
| `docs/system-design/` | ✅ Complete | 14 documents, cross-verified: golden values recomputed, OpenAPI parsed, all links and section refs resolve |
| `design-system/` | ✅ Complete | `design-system/styles/tokens.css` is the single source of truth for every style value |
| `AGENTS.md`, `server/AGENTS.md` | ✅ Complete | Conventions and the backend contract |
| `web/` | 🟡 Shell only | App shell, 20 reusable domain components, routing, i18n, theming all work. **Every feature page is an empty stub rendering `PlaceholderPage`** |
| **`server/`** | 🟢 **Phases 0–4 complete** | Scaffold, schema/seeds, auth/RBAC/API tokens, canonical unit registry, alias resolution, review queue, replay boundary, and the three-door transactional ingest pipeline are implemented. Phase 5 is next. |

### Deliberately not built

Not oversights — recorded decisions. See [§4](#4-decisions-already-made--do-not-re-open).

- Contractor login accounts
- Field-truth validation of contractor reports (a different Kideco division does this)
- Coal production tracking
- External fuel-price API integration
- Automatic LLM insight on every record

---

## 4. Decisions already made — do not re-open

These cost real time, several came from consulting the domain experts directly, and re-litigating them will waste yours. Each has a source.

| # | Decision | Why | Source |
|---|---|---|---|
| D1 | Production denominator is **86,930,000 BCM**. **Never apply a `1.05` multiplier** | The workbook's `=1.05*86930000` is a writing mistake. The expert's exact words: *"abaikan aja"* (just ignore it) | Expert #1; `docs/system-design/02 §5.1` |
| D2 | Fact grain is **contractor × unit type × hour** | No asset IDs exist in any source data; the expert says *"cuman kita ambil yang rata-rata"* — averages per unit type are what Kideco uses. `asset_id` exists as a **nullable FMS hook only** | Expert #2; `02 §4.3` |
| D3 | Both roles are **internal Kideco**; contractors are data entities | *"Yang menggunakan sistemnya bukan kontraktor... datanya diinput oleh operator Kideco"* | Expert #2 |
| D4 | Hourly rows arrive **batched per shift**, imported **twice a day** | Contractor FMS collects at end of shift and sends to Kideco with shortfall reasons | Expert #2; `04 §1` |
| D5 | Haul distance is a **monthly plan parameter**, **one-way**, front → disposal | Locked per month in Kideco's plan; can rise or fall as the pit evolves. Only the 3.9 km row of the productivity table is the official reference | Expert #2; `02 §5.3` |
| D6 | **Coal is not tracked** | Team scoping decision; FR is defined over overburden only | Team |
| D7 | **No external fuel-price API** | Contract price is the source of truth for claims, and in mining it is a negotiated formula, not a spot price. Admin enters effect-dated prices | Team; `07 §4` |
| D8 | **The LLM never computes.** Three-layer hybrid: rule flags on every record (free), one call per batch, on-demand per record | ~19,200 records/day makes automatic per-record LLM calls wasteful, and a hallucinated number destroys trust in provably-correct figures | Team; `08 §2` |
| D9 | **One forecasting engine** over fuel liters; emission and cost are unit conversions of it | Guarantees the three views can never disagree. Classic statistics, not trained ML — deterministic and explainable | Team; `07 §1` |
| D10 | Alias handling is a **first-class feature**, not a cleanup script | The organizers planted the naming chaos deliberately: *"ada case kemungkinan unit type-nya sama datanya beda, atau sebaliknya"* | Expert #1; `05 §1` |
| D11 | `web/` is **kept and extended**, never rebuilt | A working shell and 20 reusable components already exist | Team; `10 §1` |
| D12 | Stack: **NestJS + TypeScript + PostgreSQL**, JWT, REST + OpenAPI 3.1, docker-compose | Team | `01 §7` |

---

## 5. Non-obvious domain facts

The things that took a conversation to learn. Getting any of these wrong produces plausible, confidently wrong numbers.

| Fact | Consequence |
|---|---|
| Haul distance is **one-way**. The return leg is separate and already inside the cycle-time formula | Do not double the distance before computing productivity |
| **Fuel Ratio never averages.** A period's FR is `Σ fuel / Σ production` for that period, never the mean of shorter-period ratios | Averaging weights every hour equally regardless of output — wrong whenever production varies, which is always |
| **All four activity components divide by the same `PRODUCTION_TOTAL`** | One batch of overburden is loaded then hauled; loading BCM and hauling BCM are two *measurements of the same material*, not two quantities. Summing components over different bases is meaningless |
| `PRODUCTION_TOTAL` is **hauling BCM** (material actually delivered to disposal), with loading as fallback | If the two diverge more than 5%, that is a data-quality finding — never resolved by averaging them |
| For Loading and Hauling, **population cancels out** of the formula; for Supporting and Dewatering it scales FR linearly | This is why the case study's "too many support units" complaint is structurally correct, and why the system must show it |
| **Fuel ratio naturally rises as equipment ages** | The expert refuses to lock to manufacturer handbook values: *"kita kuncinya by aktual yang dilaporkan sama si kontraktor"*. SPO baselines must be revisable |
| The monthly plan is the **anti-manipulation anchor** | Kideco sets it already knowing each contractor's population and unit condition, so actuals are cross-locked against it |
| Productivity is derived, not reported: total volume ÷ rit (trips), accumulated over a 12-hour shift | The Excel template accepts the hourly decomposition; the engine derives BCM/hr |

---

## 6. Your next task: continue `server/` (Phase 5)

`server/` has completed Phases 0–4. Everything below is fully specified — implement the next phase, do not invent.

> **Before writing code:** read [`server/AGENTS.md`](server/AGENTS.md) in full. It carries the module layout, the no-import-cycle rule, and the hard rules.
>
> **Scaffolding warning:** do **not** run `git init`, and pass `--skip-git` (or the equivalent) to any generator that creates an initial commit. See `AGENTS.md §0`.

### Phased plan

```mermaid
flowchart LR
    P0["Phase 0<br/>Scaffold"] --> P1["Phase 1<br/>Database"]
    P1 --> P2["Phase 2<br/>Auth + RBAC"]
    P1 --> P3["Phase 3<br/>Master data<br/>+ Alias"]
    P3 --> P4["Phase 4<br/>Ingest pipeline"]
    P4 --> P5["Phase 5<br/>Calculation engine"]
    P5 --> P6["Phase 6<br/>Analytics"]
    P5 --> P7["Phase 7<br/>Insight"]
    P6 --> P8["Phase 8<br/>Remaining API<br/>+ demo data"]
    P7 --> P8

    P5 -.->|"demo-ready<br/>milestone"| M(["Ingest → Calculate<br/>→ Dashboard figures"])
```

| Phase | Build | Read | Done when |
|---|---|---|---|
| **0** | NestJS scaffold, `common/` envelope interceptor + exception filter + validation pipe, config module, `docker-compose.yml`, `.env.example` | `01`, `12` | `npm run check` passes; `GET /health/live` and `/health/ready` respond; compose brings up Postgres + server |
| **1** | Entities, migrations (28 logical tables, enums, indexes, monthly partition on `hourly_facts`), seeds from `docs/03_REFERENCE_FUEL_CONSUMPTION.md` and the equipment list | `02`, `03` | Migrations run clean on an empty database; seeds are idempotent; all 524 source entries are preserved; operational unit types come from the equipment list; only deterministic mappings produce SPO; 131 source conflicts and four invalid range orderings remain visible for review |
| **2** | JWT access + refresh, password hashing, guards, RBAC matrix, contractor API tokens | `11`, `09 §2` | Admin-only endpoints reject an operator with `403`; an API token can call only `POST /ingest/fms`, and only for its own contractor |
| **3** | Canonical unit registry, normalization, fuzzy matching, review queue, decision persistence, replay | `05`, `03 §5.2` | Test group A passes — including that `DREDGER 12/1` goes to review rather than auto-mapping, and that cross-activity auto-mapping is refused |
| **4** | Three ingest doors into one pipeline; batch lifecycle; Excel parser; validation rules; exception taxonomy | `04`, `03 §6` | Test group B passes; a batch with 7 bad rows of 100 yields 93 facts **and** 7 visible exceptions |
| **5** | **Calculation engine** — cycle-time model, actual FR, baseline FR, roll-ups, lever attribution, versioning by `inputs_hash` | `06`, `docs/02_FUEL_RATIO_CALCULATION.md` | **Test group C passes 100%** — the six golden values in [§7](#7-numbers-you-must-reproduce) reproduce exactly |
| **6** | Forecasting engine, emission, cost, what-if simulator, gap-solver | `07` | Forecasts return method + MAPE + interval; every gap-solver option carries formula, inputs, assumptions, impact, confidence |
| **7** | Rule-flag layer, batch summary, on-demand insight, output validation, caching, fallback | `08` | A response containing a number absent from its payload is rejected and the deterministic fallback is served |
| **8** | Remaining endpoints, notifications, audit queries, **demo data generator** | `09`, `12 §6` | OpenAPI surface complete; generator produces ≥90 days of hourly data with trend, seasonality, and the planted traps |

### Recommended first milestone

Aim for a demonstrable vertical slice before breadth: **Phases 0 → 1 → 4 → 5**, skipping auth initially behind a development bypass. That gives *import a contractor Excel file → see a correct Fuel Ratio*, which is the entire product thesis in one flow. Add auth (Phase 2) before anything leaves your machine.

---

## 7. Numbers you must reproduce

From [`docs/02_FUEL_RATIO_CALCULATION.md`](docs/02_FUEL_RATIO_CALCULATION.md), denominator **86,930,000 BCM**. Full constant table: `docs/system-design/02-domain-model-and-glossary.md §5`.

| Quantity | Value |
|---|---|
| Hauler productivity @ 3.9 km | `109.565217` BCM/hr |
| Loading FR | `0.169304` L/BCM |
| Hauling FR | `0.702778` L/BCM |
| Supporting FR | `0.382450` L/BCM |
| Dewatering FR | `0.422150` L/BCM |
| **Total FR** | **`1.676682`** L/BCM |

A **legacy mode** must also reproduce the workbook's own figures — denominator `91,276,500`, Supporting `0.219933`, Loading `0.154965` — so tests can prove the corrections are deliberate rather than accidental.

Supporting constants: `EWH_SUPPORTING` = `4,121.28` hr/yr, `EWH_DEWATERING` = `4,898.88` hr/yr, hauler payload `42` BCM/trip.

> **Test group C in [`docs/system-design/13-test-specification.md`](docs/system-design/13-test-specification.md) must pass 100%.** A failing golden value means the system computes the wrong number. There is no acceptable reason to merge past it.

---

## 8. Traps that are in the data on purpose

The organizers planted these. Handling them is scored, not incidental — and the demo's strongest moment is showing the old spreadsheet silently counting `D85ESS-2` as zero while this system catches it.

### Naming traps

| Raw value | What it is | Required behaviour |
|---|---|---|
| `RF-85MW` vs `RF85MW` | Same unit, two spellings | Auto-merge after normalization |
| `MF-420E` vs `MF420E`, `D155A-6R` vs `D155A6R` | Same | Auto-merge |
| `FM9␠` (trailing space) | Whitespace variant | Auto-merge |
| `D85ESS-2` vs `D85ESS2` | Hyphenation mismatch | Auto-merge. In the workbook this silently counted 3 units as **0** |
| `DREDGER 12/1` vs `DREDGER 12/10` | **Truncation** | **MUST NOT auto-map** — route to human review. A truncation could legitimately be a different pump |
| `HD7857OTD` | Exists in no equipment list | Exception + review item; never a silent zero |
| Two `KSB` pumps, different PA/UA/flow | Same name, different parameters | **Split** into profiles (`KSB-1`, `KSB-2`), not merged |

### Reference-value conflicts

**131 of 524** fuel-reference source entries carry more than one fuel-consumption value — `KSB LCC-H200` appears as 20, 25 and 40 L/hr. Four more entries violate `Low ≤ Avg ≤ High`. Preserve every source entry, generate an SPO only after deterministic canonical mapping, record conflicts in `source_note`, and route invalid or unresolved entries to review.

### Workbook defects you must not reproduce

| Defect | What went wrong | Correct behaviour |
|---|---|---|
| Truncated summation | `SUMPRODUCT` covered 8 of 14 supporting rows | Sum all rows |
| Misaligned lookup | PC3400 (940 BCM/hr) was given a small excavator's 12 L/hr | Match fuel rate to the right unit |
| Broken branch | Every dewatering lookup was `#REF!`, making Total FR uncomputable | Reconstructed; must compute |
| Hidden multiplier | `=1.05*86930000` in the denominator | No multiplier, ever |

---

## 9. Known gaps and open items

Stated honestly so you do not assume they exist.

| Gap | Status |
|---|---|
| **No Excel template file exists.** Only its column contract, in `docs/system-design/04-ingest-pipeline.md §8` | You will likely need to create one for testing |
| **No test fixtures exist.** `13-test-specification.md §7` names them and describes their contents | Build alongside Phase 4–5 |
| **No demo data generator.** Requirements in `12 §6` | Phase 8, but needed earlier if you want realistic forecasts |
| `web/` feature pages are stubs | A teammate is expected to build these. [`docs/system-design/10-frontend-integration.md`](docs/system-design/10-frontend-integration.md) maps every feature onto existing components and lists 12 components still to build |
| `web/AGENTS.md` — **does not exist yet** | A teammate will write it. Do not create it |
| `docs/` tracking | The root `.gitignore` (`docs/**` + `!docs/*.md`) means `docs/system-design/` and `docs/transcript/` are **not tracked by git**. This is known; the team will commit the whole tree at the end. **Do not "fix" it, and do not run git** |
| 131 conflicted SPO fuel values | Seeded first-match, flagged. An admin resolves them in the UI later |
| Loading FR for `PC3400EX11` | No dedicated reference entry exists; the model uses the PC3400 class value as a **flagged estimate** |

---

## 10. How to verify your work

| Check | How |
|---|---|
| Style and types | `cd server && npm run check` — Prettier, ESLint, `tsc -b` |
| **Correctness** | Test group C. If a golden value moves, stop and find out why |
| Cross-document consistency | The design docs were verified by scripting: recompute every number from constants, parse every YAML/JSON block, resolve every link and section reference, check table column counts. Apply the same rigour to anything you add |
| Nothing silently dropped | For any batch: `accepted + rejected == total`, and rejected rows have exceptions |
| Determinism | Recomputing an unchanged period produces an identical result and writes no new version |

When you finish a change, leave it **on disk, uncommitted**. A human commits. See `AGENTS.md §0`.

---

## 11. Document index

| Document | Open it when |
|---|---|
| [`AGENTS.md`](AGENTS.md) | Always first. Rules, conventions, commands, the git prohibition |
| [`server/AGENTS.md`](server/AGENTS.md) | Any backend work |
| [`docs/00_CASE_STUDY.md`](docs/00_CASE_STUDY.md) | You need the original business framing |
| [`docs/02_FUEL_RATIO_CALCULATION.md`](docs/02_FUEL_RATIO_CALCULATION.md) | **Any question about a number or formula.** The numeric authority |
| [`docs/03_REFERENCE_FUEL_CONSUMPTION.md`](docs/03_REFERENCE_FUEL_CONSUMPTION.md) | Seeding fuel ranges; checking a unit type |
| [`docs/DESIGN_SYSTEM_PROVENANCE.md`](docs/DESIGN_SYSTEM_PROVENANCE.md) | Before reusing any UI code — competition integrity boundary |
| [`docs/transcript/`](docs/transcript/) | You need to know how the mine really operates |
| [`docs/system-design/00-README.md`](docs/system-design/00-README.md) | Choosing which specs to read for your task |
| `docs/system-design/01` … `13` | Per the reading order in `00-README.md §4` |
| [`design-system/DESIGN.md`](design-system/DESIGN.md) | Any UI work |

### The 14 design documents at a glance

`00` index · `01` overview and architecture · `02` **domain model, glossary, all constants** · `03` data model and DDL · `04` ingest pipeline · `05` alias resolution · `06` **calculation engine** · `07` analytics and forecasting · `08` LLM insight · `09` **API contract with full OpenAPI 3.1** · `10` frontend integration · `11` security and audit · `12` deployment and configuration · `13` **test specification with golden values**

---

## 12. If you remember only five things

1. **Never run git or GitHub commands.** The commit history is competition evidence. `AGENTS.md §0`.
2. **The denominator is 86,930,000 BCM. No `1.05` multiplier, anywhere.**
3. **The calculation engine is the only source of numbers.** The LLM narrates; it never computes.
4. **Nothing fails silently.** An unresolvable row becomes a visible exception, never a quiet zero.
5. **The specs are finished.** Implement `docs/system-design/`; do not redesign it.
