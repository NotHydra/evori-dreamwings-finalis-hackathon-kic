# Calculation Engine

> **Purpose** — The single source of numeric truth: how actual and baseline Fuel Ratio are computed, how productivity is derived from haul distance, how periods roll up, and how deviation is attributed to the three management levers.
> **Read this if** — you are implementing any calculation, or verifying a number the system displays.
> **Depends on** — [`02-domain-model-and-glossary.md`](./02-domain-model-and-glossary.md) (formulas §2, constants §5, invariants §6), [`03-data-model.md`](./03-data-model.md).
> **Defines** — actual vs baseline FR, the cycle-time model, roll-up rules, lever attribution, precision rules, golden-value obligations.

---

## §1 Position of this module

```mermaid
flowchart LR
    FACTS[("hourly_facts<br/>fact_daily · fact_monthly")] --> ENGINE
    SPO[("SPO reference<br/>fuel ranges · PA/UA · productivity")] --> ENGINE
    PLAN[("monthly_plans<br/>+ planned populations")] --> ENGINE
    TARGET[("production_targets<br/>86,930,000 BCM")] --> ENGINE

    ENGINE["Calculation Engine"] --> RESULTS[("fr_results")]
    ENGINE --> ANALYTICS["Analytics · 07"]
    ENGINE --> INSIGHT["Insight · 08"]
    ENGINE --> API["API · 09"]
```

> **MUST:** every figure shown to a user originates here. No other module — and never the LLM — may originate a number `[01 §6.3]`, `[02 §6 I10]`.

## §2 Two figures for every scope

For each scope (contractor × activity × period) the engine produces **two** Fuel Ratios plus their difference:

| Figure | Built from | Answers |
|---|---|---|
| **FR actual** | `hourly_facts` — measured liters and measured BCM | What did it really cost? |
| **FR baseline** | SPO rates + monthly plan | What *should* it have cost under standard parameters? |
| **Deviation** | actual − baseline, attributed to levers §7 | Why is it different? |

This pairing is hackathon target G3 — aligning Fuel Ratio with SPO and production targets `[01 §2]`.

## §3 Actual Fuel Ratio

### §3.1 One denominator for all four activities

> **MUST:** every activity component divides by the **same** `PRODUCTION_TOTAL`.

```
FR_actual(activity, scope, period) = Σ fuel_liters(activity) / PRODUCTION_TOTAL(scope, period)
```

**Why the same denominator, including for loading and hauling.** The four components are added together `[02 §2]`, so the sum is only meaningful if they share a denominator. Physically they do: **one** batch of overburden is loaded, then hauled, while support and dewatering equipment keeps that work possible. Loading BCM and hauling BCM are not two different quantities — they are two *measurements of the same material*. Dividing loading fuel by "loading BCM" and hauling fuel by "hauling BCM" would silently sum two different bases.

Each component therefore reads as *"liters burned by this activity per BCM of overburden moved"*, which is exactly the decomposition the case study asks for.

### §3.2 Supporting and dewatering

These produce no BCM `[02 §1.5]`, so `production_bcm` on their facts is 0 and only the shared denominator applies — the same formula as §3.1 with no special case.

### §3.3 `PRODUCTION_TOTAL` — one canonical production figure

Because the same material is measured twice, the engine must pick one measurement as canonical rather than adding them.

| Rule | Definition |
|---|---|
| **PT1** | `PRODUCTION_TOTAL` = Σ `production_bcm` over **hauling** facts — material actually delivered to disposal, the figure Kideco accounts against `[expert #2]`. |
| **PT2** | If no hauling facts exist for the scope and period, fall back to loading facts and mark the result `production_source = loading`. |
| **PT3** | Loading total and hauling total **MUST** be compared. A divergence beyond a configurable tolerance (default 5%) raises a `PRODUCTION_MISMATCH` finding. The two measure the same material, so a gap means a data problem — it is **never** resolved by averaging them or by letting each activity use its own figure. |

### §3.4 Total actual FR

```
FR_total_actual = FR_loading + FR_hauling + FR_supporting + FR_dewatering
                = Σ all fuel_liters / PRODUCTION_TOTAL
```

The two expressions are **identical by construction** once §3.1 is applied, so invariant I1 `[02 §6]` holds arithmetically rather than by luck. The engine SHOULD still assert the equality in tests (C11 in [`13`](./13-test-specification.md)) as a guard against a regression that reintroduces per-activity denominators.

## §4 Derived operational metrics

| Metric | Formula | Unit |
|---|---|---|
| Productivity | `production_bcm / operating_hours` | BCM/hr |
| Implied fuel consumption | `fuel_liters / operating_hours` | L/hr |
| Productivity per rit | `production_bcm / rit_count` | BCM/trip |
| Actual utilisation | `operating_hours / (qty_units × elapsed_hours)` | — |

The last one lets the system compute an **observed UA** and compare it with the SPO value — the expert notes SPO availability is a reference, not a lock, because performance drifts as units age `[expert #2]`.

## §5 Hauler productivity from haul distance

Baseline hauling productivity is **not** a stored constant. It is computed from the cycle-time model at the distance locked in the month's plan `[expert #2]`, `[02 §5.3]`.

### §5.1 Model

One cycle = load → haul (loaded) → dump → return (empty). The first and last 200 m of each leg are traversed at 10 km/h to represent manoeuvring congestion at the front and the disposal.

```
function haulerProductivity(distanceKm):
    require distanceKm > ENDZONE_TOTAL_KM              # 0.4 km, else the model is undefined

    midKm       = distanceKm - ENDZONE_TOTAL_KM        # 0.4 = 0.2 + 0.2

    haulHr      = ENDZONE_KM/ENDZONE_SPEED             # 0.2 / 10
                + midKm/HAUL_SPEED                     # / 25
                + ENDZONE_KM/ENDZONE_SPEED

    returnHr    = ENDZONE_KM/ENDZONE_SPEED
                + midKm/RETURN_SPEED                   # / 35
                + ENDZONE_KM/ENDZONE_SPEED

    cycleHr     = LOAD_MIN/60 + haulHr + DUMP_MIN/60 + returnHr

    return PAYLOAD_CAPACITY / cycleHr                  # BCM/hr
```

All constants from [`02 §5.3`](./02-domain-model-and-glossary.md).

### §5.2 Reference values

| Distance (km, one-way) | Productivity (BCM/hr) |
|---:|---:|
| 0.5 | 279.64 |
| 1.0 | 227.67 |
| 2.0 | 165.98 |
| 3.0 | 130.59 |
| **3.9** | **109.565217** |
| 5.0 | 91.55 |
| 7.0 | 70.48 |
| 10.0 | 52.39 |

`haulerProductivity(3.9) = 109.565217 BCM/hr` is a **golden value** `[02 §5.5]`; test C3 asserts it `[13]`.

### §5.3 Why this matters

Hauling is ~42% of total FR and productivity falls hyperbolically with distance, while fuel burn per hour stays flat. A 1 km increase in haul distance therefore raises Hauling FR materially with no change in contractor behaviour — which is precisely lever **L2, infrastructure** `[02 §3]`. Distance is a plan parameter, so the system can separate "the haul got longer" from "the contractor got worse".

## §6 Baseline Fuel Ratio

Baseline answers: *given standard parameters and the month's plan, what should FR be?*

### §6.1 Inputs

| Input | Source |
|---|---|
| Planned population `q_plan` per unit type | `monthly_plan_units` `[03 §5.4]` |
| Standard fuel rate `f_spo` | `spo_fuel_ranges.mid_l_per_hr`, effective for the period |
| Standard productivity `p_spo` | Loaders: `spo_productivity`. Haulers: `haulerProductivity(plan.haul_distance_km)` |
| PA / UA | `spo_availability`, or a `unit_profiles` override |
| Annual denominator | `production_targets.target_bcm` = 86,930,000 BCM `[02 §5.1]` |

### §6.2 Loading and hauling baseline — Family A

```
FR_baseline = Σᵢ (q_planᵢ × f_spoᵢ) / Σᵢ (q_planᵢ × p_spoᵢ)
```

### §6.3 Supporting and dewatering baseline — Family B

```
EWH        = PA × UA × 24 × 360
FR_baseline = Σᵢ (q_planᵢ × EWHᵢ × f_spoᵢ) / ANNUAL_PRODUCTION_TARGET
```

> **MUST NOT** apply any multiplier to `ANNUAL_PRODUCTION_TARGET`. The workbook's `×1.05` is a confirmed writing error, dismissed by the expert as *"abaikan aja"* `[expert #1]`, `[02 §5.1]`, `[FR-model §9 D11]`.

### §6.4 Sub-annual baseline

Family B is annual by construction. For a shorter period the engine pro-rates **both** sides consistently:

```
fraction   = period_hours / (24 × 360)
FR_baseline(period) = Σᵢ (q_planᵢ × EWHᵢ × fraction × f_spoᵢ) / (ANNUAL_PRODUCTION_TARGET × fraction)
```

The fraction cancels, so **the Family B baseline is period-independent** — a useful property: the supporting/dewatering baseline is a structural constant for a given fleet, and any movement in the actual figure is real.

### §6.5 Missing inputs

| Missing | Behaviour |
|---|---|
| Monthly plan | Baseline is `null`; actual still computes. Warning `PLAN_MISSING` `[04 §6.2]` |
| SPO fuel range for a type | That type is excluded from the baseline and listed in `fr_results.lever_attribution.excluded`; warning `SPO_MISSING` |
| Planned population | Fall back to the observed population, flagged `baseline_population_source = observed` |

A missing input **MUST NOT** silently produce a zero baseline `[02 §6 I4]`.

## §7 Deviation attribution to the three levers

Fuel Ratio is a function of three factors — population `q`, fuel rate `f`, productivity `p`. The engine decomposes `ΔFR = FR_actual − FR_baseline` into three additive contributions.

### §7.1 Chain decomposition

Substitute one factor at a time, in a fixed order, so the parts sum exactly to the whole:

```
FR₀ = FR(q_plan, f_spo, p_spo)      # = baseline
FR₁ = FR(q_act , f_spo, p_spo)
FR₂ = FR(q_act , f_act, p_spo)
FR₃ = FR(q_act , f_act, p_act)      # = actual

ΔL2_population   = FR₁ − FR₀        # infrastructure
ΔL3_fuel_rate    = FR₂ − FR₁        # equipment condition and age
ΔL1_productivity = FR₃ − FR₂        # contractor performance

ΔL1 + ΔL2 + ΔL3 = FR_actual − FR_baseline      (exact)
```

Rules:

- **A1** — The substitution order is **fixed** (`q → f → p`) and **MUST** be documented in the API response, because chain decomposition is order-dependent.
- **A2** — Reports **MAY** additionally present an order-independent Shapley average over all 3! orderings; when they do, the method **MUST** be labelled.
- **A3** — Every attribution carries the lever's business meaning `[02 §3]`, not just a number.

### §7.2 A structural asymmetry worth knowing

For **Family A** with a single unit type, `FR = (q·f)/(q·p) = f/p` — population **cancels**. Population affects loading and hauling FR only through *mix* (a shift in the blend of unit types).

For **Family B**, `FR = q·EWH·f / TARGET` — population scales FR **directly and linearly**.

Consequence: the case study's complaint about "high support and dewatering population" is structurally correct — population pressure lands almost entirely on Supporting and Dewatering, which together are ~48% of total FR `[02 §5.5]`. The engine's attribution output will show this, and it should be surfaced rather than buried.

## §8 Period roll-up

| From | To | Rule |
|---|---|---|
| hour | shift | Sum liters, BCM, operating hours, rit |
| shift | day | Sum |
| day | month | Sum |
| month | year | Sum |

### §8.1 The ratio rule

> **MUST:** Fuel Ratio for a period is computed as `Σ fuel / Σ production` for that period. It **MUST NOT** be the mean of shorter-period Fuel Ratios.

Averaging ratios weights every hour equally regardless of how much was produced in it, and is wrong whenever production varies — which is always. This is a mandatory test case (`C-ROLLUP-1` in [`13`](./13-test-specification.md)).

### §8.2 Partial periods

A period with missing batches is computed over what exists and marked with `coverage`: expected batches, present batches, and the ratio. A period below a configurable coverage floor (default 80%) **MUST** be labelled provisional in API responses and in the UI.

## §9 Precision and rounding

| Rule | Value |
|---|---|
| Internal arithmetic | IEEE 754 double, or exact decimal where available; never round intermediates |
| Storage — FR | `numeric(12,6)` — 6 decimal places (L/BCM) |
| Storage — liters, BCM | `numeric` with 3 decimals |
| Display — FR | 3 decimals (e.g. `1.677 L/BCM`); tooltips MAY show 6 |
| Display — percentages | 1 decimal |
| Comparison tolerance in tests | `1e-6` relative |

Rounding happens **only at the presentation boundary**. Stored values keep full working precision so that recomputation is bit-stable `[02 §6 I6]`.

## §10 Determinism and versioning

```mermaid
sequenceDiagram
    participant B as Batch accepted
    participant E as Calculation engine
    participant H as Hash service
    participant DB as fr_results

    B->>E: recompute(scope, period)
    E->>E: gather facts, SPO versions, plan, target
    E->>H: hash(fact ids + spo ids + plan id + target id + engine version)
    H-->>E: inputs_hash
    E->>DB: SELECT latest version for scope/period
    alt inputs_hash unchanged
        E->>DB: no write (result already current)
    else inputs_hash changed
        E->>DB: INSERT version = latest + 1
        E->>DB: audit_events (fr.recomputed, before/after)
    end
```

- **D1** — `inputs_hash` covers every input **and the engine version string**. A formula change therefore forces a new version rather than silently altering history.
- **D2** — Prior versions are never deleted `[02 §6 I7]`.
- **D3** — Recomputation with an unchanged hash is a no-op `[02 §6 I6]`.

## §11 Golden-value obligation

The engine **MUST** reproduce these when fed the reference dataset from [`../02_FUEL_RATIO_CALCULATION.md`](../02_FUEL_RATIO_CALCULATION.md), with `ANNUAL_PRODUCTION_TARGET` = 86,930,000 BCM:

| Quantity | Required value (L/BCM unless noted) |
|---|---|
| Hauler productivity @ 3.9 km | 109.565217 BCM/hr |
| Loading FR | 0.169304 |
| Hauling FR | 0.702778 |
| Supporting FR | 0.382450 |
| Dewatering FR | 0.422150 |
| **Total FR** | **1.676682** |

Additionally, for regression protection against the original workbook's defects, the engine **MUST** be able to reproduce the "as published" figures when explicitly run in legacy mode with denominator 91,276,500 — Supporting 0.219933 and Loading 0.154965 — so that tests can prove the corrections are deliberate rather than accidental `[13 §C]`.

```yaml
document: 06-calculation-engine
version: 1.0
actual_fr:
  all_activities: "sum(fuel_liters per activity) / PRODUCTION_TOTAL"
  shared_denominator: true
  rationale: "the four components are summed, so they must share one base; loading BCM and hauling BCM measure the same material"
  total: "sum of four components == sum(all fuel_liters) / PRODUCTION_TOTAL, identical by construction"
  production_total_rule: "hauling production_bcm; fallback loading; mismatch > 5% raises PRODUCTION_MISMATCH finding, never averaged"
baseline_fr:
  family_a: "sum(q_plan*f_spo) / sum(q_plan*p_spo)"
  family_b: "sum(q_plan*EWH*f_spo) / ANNUAL_PRODUCTION_TARGET"
  hauler_productivity: "haulerProductivity(monthly_plan.haul_distance_km)"
  multiplier_forbidden: true
lever_attribution:
  method: chain_decomposition
  order: [population_q, fuel_rate_f, productivity_p]
  exact_sum: true
  optional: shapley_average_must_be_labelled
rollup:
  ratio_rule: "sum(fuel)/sum(production) per period; never mean of ratios"
  coverage_floor_default: 0.80
precision:
  storage_fr: numeric_12_6
  display_fr_decimals: 3
  test_tolerance_relative: 1e-6
determinism:
  inputs_hash_includes: [fact_ids, spo_version_ids, plan_id, target_id, engine_version]
  unchanged_hash: no_write
  changed_hash: new_version
golden_values:
  hauler_productivity_3_9km_bcm_per_hr: 109.565217
  loading: 0.169304
  hauling: 0.702778
  supporting: 0.382450
  dewatering: 0.422150
  total: 1.676682
legacy_mode_values:
  denominator_bcm: 91276500
  supporting: 0.219933
  loading: 0.154965
```
