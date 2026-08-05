# Domain Model and Glossary

> **Purpose** — The semantic anchor of the whole design. Defines every domain term, the conceptual entities, the **canonical numeric constants**, and the business invariants that all other documents cite.
> **Read this if** — you are about to read or write any other design document, or you encounter a term or number you are unsure about.
> **Depends on** — [`01-overview-and-architecture.md`](./01-overview-and-architecture.md).
> **Defines** — glossary, conceptual entity model, fact grain, **canonical constants (§5)**, business invariants, the three management levers.

---

## §1 Mining glossary

Terms as used by Kideco. Where a term appeared in an expert transcript, the Indonesian original is kept in parentheses.

### §1.1 Material and production

| Term | Definition |
|---|---|
| **Overburden (OB)** | The soil and rock layer covering the coal seam. Removing it is the bulk of open-pit mining work. All Fuel Ratio figures in this system are defined over overburden movement. |
| **BCM** — Bank Cubic Meter | One cubic meter of material **in its undisturbed, in-ground state**, before excavation. The canonical production unit. Chosen because excavated material expands (becomes "loose"), so only bank volume is comparable across operations. |
| **Coal** (*batu bara*) | The product being mined. **Not tracked by this system** `[team]`; see [`01 §3.2`](./01-overview-and-architecture.md). |
| **Front** (*front kerja*) | The active digging face where excavators load material `[expert #2]`. |
| **Disposal** | Where hauled overburden is dumped `[expert #2]`. Two kinds: **in-pit dump** — backfilling a mined-out part of the pit, which *shortens* haul distance; **out-pit dump** — outside the pit, which *lengthens* it. |
| **Rit** (ritase) | One complete haul trip (load → haul → dump → return). Productivity is derived as total volume ÷ number of rit `[expert #2]`. |
| **Stripping** | Removing overburden to expose coal. The activity this system measures. |

### §1.2 Equipment

| Term | Definition |
|---|---|
| **Unit** | A piece of heavy equipment. In this system the operational grain is the **unit type**, not the individual machine — see [§4.3](#43-fact-grain). |
| **Unit type** | An equipment model designation, e.g. `PC2000-8`, `HD7857`, `MF420EXHV`. The lookup key throughout the source data and the alias system. |
| **Fleet** | One excavator plus its assigned haul trucks (typically 1 excavator + 5 dump trucks) `[expert #2]`. |
| **Excavator** | Loading equipment (Komatsu PC series, Hitachi EX series). Produces BCM directly. |
| **Dump truck / HD** | Hauling equipment, principally **HD785** (Komatsu, 42 BCM payload) — "the yellow trucks" `[expert #2]`. |
| **Dozer, grader, water truck, fuel truck** | Supporting equipment. Consumes fuel, produces no BCM. |
| **Pump, dredger, genset** | Dewatering equipment. Keeps the pit from flooding; runs near-continuously. |
| **HM** — Hour Meter (*hodometer*) | The equipment's operating-hour odometer, the basis for hours-based fuel accounting; large units report it via sensors `[expert #2]`. |
| **Manual book / handbook** | Manufacturer's reference for equipment fuel consumption. Used as a starting reference only — **not** locked to, because performance degrades and fuel ratio rises as a unit ages `[expert #2]`. |

### §1.3 Availability and time

| Term | Definition |
|---|---|
| **PA** — Physical Availability | Fraction of calendar time the unit is **not** under maintenance or breakdown. Dimensionless, 0–1. |
| **UA** — Utilization of Availability | Fraction of *available* time the unit is **actually working** (the rest being standby, rain, shift change, queueing). Dimensionless, 0–1. |
| **EWH** — Effective Working Hours | Productive hours per unit per year: `EWH = PA × UA × 24 h/day × 360 days/yr`. |
| **Shift** (*sif*) | An operating period of ~12 hours. Two shifts per day; the mine runs 24 hours `[expert #2]`. |
| **Calendar basis** | 360 days/year — a planning convention that leaves a buffer for major holidays and force majeure. |

### §1.4 Performance and control

| Term | Definition |
|---|---|
| **Fuel Ratio (FR)** | **Liters of diesel per BCM of overburden moved (L/BCM)** — the system's central metric. |
| **Productivity** | BCM per hour per unit (BCM/hr). For haulers it is a function of haul distance; see [`06 §5`](./06-calculation-engine.md). |
| **SPO** — Standar Parameter Operasional | Standard Operating Parameters: the reference values (fuel consumption ranges, PA/UA, productivity) against which actuals are compared. |
| **Monthly plan** | Kideco's monthly production plan per contractor: overburden target plus the **locked haul distance** for that month `[expert #2]`. Also the anti-manipulation anchor, since the plan already accounts for the contractor's unit population and condition. |
| **FMS** — Fleet Management System | The contractor-side real-time monitoring system (GPS, sensors, hour meters). Data is collected at end of shift and sent to Kideco with reasons for any shortfall `[expert #2]`. |
| **Claim** | A contractor's request for fuel-cost reimbursement. The business risk this system addresses. |

### §1.5 Activities

The four activity classes. These names are **fixed vocabulary** — do not substitute synonyms.

| Activity | Equipment | Produces BCM? | FR formula family |
|---|---|---|---|
| **Loading** | Excavators | Yes | A — production-weighted |
| **Hauling** | Dump trucks (HD785) | Yes | A — production-weighted |
| **Supporting** | Dozers, graders, water/fuel trucks | No | B — annual fuel over total production |
| **Dewatering** | Pumps, dredgers, gensets | No | B — annual fuel over total production |

## §2 The Fuel Ratio concept

Total Fuel Ratio decomposes by activity:

```
Total FR (L/BCM) = Loading FR + Hauling FR + Supporting FR + Dewatering FR
```

### §2.1 Formula family A — production-weighted (Loading, Hauling)

For equipment that produces BCM directly:

```
FR = Σᵢ (qᵢ × fᵢ) / Σᵢ (qᵢ × pᵢ)

qᵢ = unit quantity            (units)
fᵢ = fuel consumption rate    (L/hr)
pᵢ = productivity             (BCM/hr)
```

Interpretation: the fleet's aggregate burn rate divided by its aggregate production rate. Time cancels out, leaving L/BCM.

### §2.2 Formula family B — annual fuel over annual production (Supporting, Dewatering)

For equipment that supports production but produces no BCM, annual fuel is spread across the mine's total production:

```
FR = Σᵢ (qᵢ × EWHᵢ × fᵢ) / Prod_annual
```

Interpretation: an overhead allocation — how many liters of support fuel attach to each BCM. A structural consequence, and precisely the problem stated in the case study: **FR rises when unit population rises even if production is unchanged**.

Full derivation, worked numbers, and the defect register live in [`../02_FUEL_RATIO_CALCULATION.md`](../02_FUEL_RATIO_CALCULATION.md). Implementation detail is in [`06-calculation-engine.md`](./06-calculation-engine.md).

## §3 The three management levers

From the source workbook's own guidance `[FR-model §10]`, these are the diagnostic axes the system MUST expose. Every deviation the system reports SHOULD be attributed to one of them.

| # | Lever | Direction | Reflects |
|---|---|---|---|
| **L1** | Productivity | Productivity ↑ ⇒ FR ↓ | **Contractor performance** — operators, method, excavator–truck matching |
| **L2** | Unit population | Population ↑ ⇒ FR ↑ | **Infrastructure performance** — poor roads or long distance force more equipment for the same target |
| **L3** | Fuel consumption per hour | FC ↑ ⇒ FR ↑ | **Equipment condition and age** — corroborated by the expert: FR naturally rises as units age `[expert #2]` |

## §4 Conceptual entity model

Physical schema is in [`03-data-model.md`](./03-data-model.md); this section defines *meaning*.

```mermaid
erDiagram
    CONTRACTOR ||--o{ MONTHLY_PLAN : "has plan for"
    CONTRACTOR ||--o{ INGEST_BATCH : "supplies data via"
    CONTRACTOR ||--o{ HOURLY_FACT : "operates"
    UNIT_TYPE ||--o{ UNIT_ALIAS : "known by"
    UNIT_TYPE ||--o{ UNIT_PROFILE : "may split into"
    UNIT_TYPE ||--o{ SPO_FUEL_RANGE : "has reference"
    UNIT_TYPE ||--o{ HOURLY_FACT : "classifies"
    ACTIVITY ||--o{ UNIT_TYPE : "categorises"
    ACTIVITY ||--o{ SPO_AVAILABILITY : "parameterised by"
    INGEST_BATCH ||--o{ HOURLY_FACT : "contains"
    INGEST_BATCH ||--o{ INGEST_EXCEPTION : "raises"
    INGEST_EXCEPTION }o--|| REVIEW_ITEM : "may become"
    REVIEW_ITEM }o--|| UNIT_ALIAS : "resolves into"
    HOURLY_FACT }o--|| FR_RESULT : "aggregates into"
    MONTHLY_PLAN ||--o{ FR_RESULT : "provides baseline for"
```

### §4.1 Core entities

| Entity | Meaning |
|---|---|
| **Contractor** | A mining contractor working for Kideco. A data entity, never a system user. |
| **Activity** | One of Loading, Hauling, Supporting, Dewatering — fixed enumeration. |
| **Unit type** | Canonical equipment model. The identity that aliases resolve to. |
| **Unit alias** | A raw spelling observed in contractor data, mapped to a canonical unit type. Many-to-one. |
| **Unit profile** | A parameter variant of a unit type used when the same name carries different PA/UA/capacity, e.g. `KSB-1` and `KSB-2` `[expert #1]`. |
| **SPO fuel range** | Reference fuel consumption per unit type: Low / Mid (Average) / High, in L/hr. Seeded from [`../03_REFERENCE_FUEL_CONSUMPTION.md`](../03_REFERENCE_FUEL_CONSUMPTION.md). |
| **SPO availability** | PA and UA per activity, effect-dated. |
| **Monthly plan** | Per contractor per month: overburden target (BCM) and locked haul distance (km). |
| **Ingest batch** | One delivery of operational data — normally one contractor-shift. The unit of import, duplicate detection, and audit. |
| **Hourly fact** | The atomic operational record. See §4.3. |
| **Ingest exception** | A row or field that failed resolution or validation, held visibly rather than dropped. |
| **Review item** | An exception requiring an admin decision, typically an ambiguous unit name. |
| **FR result** | A computed Fuel Ratio for a scope (contractor × activity × period), with its baseline and deviation. |

### §4.2 Supporting entities

| Entity | Meaning |
|---|---|
| **Fuel price** | Contract diesel price effective for a period, in IDR/L. Admin-entered `[team]`. |
| **Emission factor** | kg CO₂e per liter of diesel. Configurable with a cited source. |
| **User** | A Kideco staff account with role Admin or Operator/Analis. |
| **Audit event** | An immutable record of who did what, when, to which entity. |
| **Insight** | A cached, LLM-generated narrative attached to a scope, referencing engine-computed facts only. |

### §4.3 Fact grain

**The canonical grain is `contractor × unit type × hour`.** `[team]`

Each hourly fact carries: units operating (qty), operating hours, fuel consumed (L), production (BCM), rit count, and an optional shortfall reason.

Rationale for choosing type-level over individual-asset-level:

1. **Source data has no asset identifiers.** Every sheet in the organizers' workbook — `Equipment Summary`, `Ref_fuel`, `DUMMY DATA` — is type-level with quantities. No unit numbers exist anywhere.
2. **The expert describes type-level practice.** Per-unit productivity does vary (HD-1 at 100, HD-2 at 150 BCM/hr), "*cuman kita ambil yang rata-rata*" — the average per unit type is what is used `[expert #2]`.
3. **Kideco receives aggregates.** Per-asset detail lives in the contractor's FMS; Kideco receives finished per-shift data plus shortfall reasons `[expert #2]`.
4. **Both stated root causes are fleet-level.** Low productivity and oversized support/dewatering population are population and average-rate problems `[case study]`.

Outlier detection is therefore performed across the **time axis** (this shift versus the trailing average) and **across contractors** (same unit type, different contractor), which also serves the multi-contractor goal G1 better than per-asset detail would.

**FMS hook:** the fact table carries a **nullable `asset_id`**. Rows arriving from an FMS API MAY populate it; Excel and manual rows leave it null. It is a forward-compatibility hook, not a feature — no master data, UI, or calculation depends on it in this design.

## §5 Canonical constants

**This section is the single source of truth for every numeric constant in the system.** No other document may restate these with different values `[00 §5.7]`.

### §5.1 Production and denominator

| Constant | Value | Unit | Note |
|---|---|---|---|
| `ANNUAL_PRODUCTION_TARGET` | **86,930,000** | BCM | Annual overburden target. A plain, admin-configurable input `[expert #1]` |
| ~~Uplift factor~~ | ~~1.05~~ | — | **MUST NOT be applied.** The workbook's `=1.05*86930000` is a confirmed writing mistake — the expert's words were "*abaikan aja*" `[expert #1]` |
| `WORKBOOK_DENOMINATOR_LEGACY` | 91,276,500 | BCM | Reference only, for reproducing the workbook's "as published" figures in tests |

### §5.2 Availability and effective hours

| Constant | Value | Unit | Derivation |
|---|---|---|---|
| `HOURS_PER_DAY` | 24 | hr | — |
| `DAYS_PER_YEAR` | 360 | days | Planning convention, leaves a holiday/force-majeure buffer |
| `PA_SUPPORTING`, `PA_DEWATERING` | 0.90 | — | — |
| `UA_SUPPORTING` | 0.53 | — | — |
| `UA_DEWATERING` | 0.63 | — | Higher than supporting: pumps must run more continuously |
| `EWH_SUPPORTING` | **4,121.28** | hr/yr | 0.90 × 0.53 × 24 × 360 |
| `EWH_DEWATERING` | **4,898.88** | hr/yr | 0.90 × 0.63 × 24 × 360 |

### §5.3 Hauler cycle-time model (HD785)

| Constant | Value | Unit |
|---|---|---|
| `PAYLOAD_CAPACITY` | 42 | BCM/trip |
| `LOAD_TIME` | 3.3 | min (= 0.055 hr) |
| `DUMP_TIME` | 0.5 | min (= 0.008333 hr) |
| `HAUL_SPEED` (loaded) | 25 | km/hr |
| `RETURN_SPEED` (empty) | 35 | km/hr |
| `ENDZONE_LENGTH` | 200 | m, at each end of each leg |
| `ENDZONE_SPEED` | 10 | km/hr |
| `DEFAULT_HAUL_DISTANCE` | 3.9 | km, one-way — the reference distance for the case month `[expert #2]` |

**Distance semantics:** the distance is **one-way**, front → disposal. The return leg is a separate 3.9 km and is already accounted for inside the cycle-time formula `[expert #2]`. Distance is a **monthly plan parameter** that may rise or fall month to month.

### §5.4 Analytics constants

| Constant | Value | Unit | Note |
|---|---|---|---|
| `EMISSION_FACTOR_DIESEL` | 2.68 | kg CO₂e/L | Default; admin-configurable, MUST display its cited source |
| `FUEL_PRICE` | — | IDR/L | No default. Effect-dated, admin-entered per period `[team]` |

### §5.5 Golden values

Reference outputs the calculation engine MUST reproduce, using `ANNUAL_PRODUCTION_TARGET` = 86,930,000 BCM `[FR-model §10]`. These drive the test catalogue in [`13-test-specification.md`](./13-test-specification.md).

| Quantity | Value | Unit |
|---|---|---|
| Hauler productivity @ 3.9 km | 109.565217 | BCM/hr |
| Loading FR (corrected) | 0.169304 | L/BCM |
| Hauling FR | 0.702778 | L/BCM |
| Supporting FR (corrected) | 0.382450 | L/BCM |
| Dewatering FR (reconstructed) | 0.422150 | L/BCM |
| **Total FR (corrected)** | **≈ 1.676682** | L/BCM |

Component shares of the corrected total: Hauling ≈42%, Dewatering ≈25%, Supporting ≈23%, Loading ≈10%. Note that **≈48% of total FR comes from equipment that produces no BCM at all** — the quantitative statement of the case study's hypothesis.

## §6 Business invariants

Rules the system MUST enforce. Each is testable.

| ID | Invariant |
|---|---|
| **I1** | Total FR always equals the sum of its four activity components. |
| **I2** | The Supporting/Dewatering denominator is always `ANNUAL_PRODUCTION_TARGET` as configured — never a derived or multiplied value. |
| **I3** | Every hourly fact resolves to exactly one canonical unit type, or it is an exception. A fact MUST NOT be persisted with an unresolved unit reference. |
| **I4** | An unresolved or rejected row contributes **zero to nothing** — it is excluded from aggregates *and* reported as an exception. Silent zero-contribution is forbidden. |
| **I5** | Every persisted fact belongs to exactly one ingest batch, and every batch records its source (`excel_import`, `manual`, `api_fms`) and actor. |
| **I6** | Recomputing FR for an unchanged period with unchanged reference data MUST yield an identical result (determinism). |
| **I7** | Changing SPO or plan parameters MUST NOT mutate historical results; results are recomputed into a new version with the change recorded. |
| **I8** | Fuel consumption outside a unit type's Low–High SPO range is accepted but MUST be flagged. It is a signal, not an error. |
| **I9** | A unit type MUST belong to exactly one activity class. |
| **I10** | Every figure presented to a user is produced by the calculation engine. LLM output MUST NOT introduce numbers not present in its input payload. |
| **I11** | A batch key (`contractor`, `date`, `shift`) is unique. Re-importing the same key requires an explicit replace decision, recorded in the audit trail. |

## §7 Known data hazards

Traps present in the source data. The organizers planted the naming cases deliberately `[expert #1]`. Handling is specified in [`05-unit-alias-resolution.md`](./05-unit-alias-resolution.md); tests in [`13 §A`](./13-test-specification.md).

| Hazard | Example | Effect if unhandled |
|---|---|---|
| Spelling variants of one unit | `RF85MW` vs `RF-85MW`; `MF420E` vs `MF-420E`; `D155A6R` vs `D155A-6R` | Fleet counts split, FR understated |
| Trailing whitespace | `FM9` vs `FM9␠` | Same |
| Truncated names | `DREDGER 12/10` vs `DREDGER 12/1` | Quantity silently becomes 0 |
| Hyphenation mismatch | `D85ESS-2` vs `D85ESS2` | Quantity silently becomes 0 |
| Same name, different parameters | Two `KSB` pumps with different flow/PA/UA | Wrong average; must split into profiles |
| Conflicting reference values | `KSB LCC-H200` appears with 20, 25 and 40 L/hr | Arbitrary first-match wins |
| Unknown unit | `HD7857OTD` exists in no equipment list | Contributes nothing, invisibly |

```yaml
document: 02-domain-model-and-glossary
version: 1.0
constants:
  annual_production_target_bcm: 86930000
  uplift_factor_applied: false
  workbook_denominator_legacy_bcm: 91276500
  hours_per_day: 24
  days_per_year: 360
  pa_supporting: 0.90
  pa_dewatering: 0.90
  ua_supporting: 0.53
  ua_dewatering: 0.63
  ewh_supporting_hr_per_year: 4121.28
  ewh_dewatering_hr_per_year: 4898.88
  hauler:
    payload_bcm_per_trip: 42
    load_min: 3.3
    dump_min: 0.5
    haul_speed_kmh: 25
    return_speed_kmh: 35
    endzone_m: 200
    endzone_speed_kmh: 10
    default_distance_km: 3.9
    distance_is_one_way: true
  emission_factor_kg_co2e_per_liter: 2.68
golden_values_l_per_bcm:
  hauler_productivity_bcm_per_hr_at_3_9km: 109.565217
  loading: 0.169304
  hauling: 0.702778
  supporting: 0.382450
  dewatering: 0.422150
  total: 1.676682
activities: [loading, hauling, supporting, dewatering]
levers:
  L1: productivity_up_fr_down_contractor_performance
  L2: population_up_fr_up_infrastructure
  L3: fuel_consumption_up_fr_up_equipment_condition
fact_grain: contractor_x_unit_type_x_hour
asset_id: nullable_fms_hook
invariants: [I1, I2, I3, I4, I5, I6, I7, I8, I9, I10, I11]
```
