# Analytics and Forecasting

> **Purpose** — The derived-analytics layer: one forecasting engine, carbon emission, fuel cost, the what-if simulator, the productivity gap-solver, and the fuel-claim report.
> **Read this if** — you are implementing forecasts, emission or cost figures, the simulator, or the solution-options feature.
> **Depends on** — [`06-calculation-engine.md`](./06-calculation-engine.md) for all base figures, [`02-domain-model-and-glossary.md`](./02-domain-model-and-glossary.md) for constants.
> **Defines** — forecasting methods and selection, emission and cost derivation, simulator semantics, gap-solver algorithm and its mandatory transparency payload, claim report.

---

## §1 Structure

```mermaid
flowchart TD
    ENGINE["Calculation Engine · 06<br/>facts · FR actual · FR baseline"] --> FC

    FC["§2 Forecasting engine<br/>over fuel liters"]
    FC --> EM["§3 Emission<br/>liters x factor"]
    FC --> CO["§4 Cost<br/>liters x price"]

    ENGINE --> SIM["§5 What-if simulator<br/>baseline recomputation"]
    ENGINE --> GAP["§6 Gap-solver<br/>inverse model"]
    SIM --> GAP
    ENGINE --> CLAIM["§7 Fuel claim report"]
    CO --> CLAIM

    EM --> API["API · 09"]
    CO --> API
    GAP --> API
    SIM --> API
    CLAIM --> API
```

> **One engine, three units.** Emission and cost are **unit conversions of the fuel forecast**, not independent models `[team]`. Forecasting liters once and converting keeps the three views mutually consistent by construction — an emission forecast can never disagree with a cost forecast.

## §2 Forecasting engine

### §2.1 What it is, and what it is not

This is **classical statistics implemented as ordinary server code** — not trained machine learning `[team]`. Rationale: deterministic, explainable in one sentence to a judge or an auditor, no training infrastructure, and defensible with the small history a hackathon dataset provides. Claiming "AI forecasting" for a moving average would be worse than useless under questioning.

### §2.2 Series definition

| Property | Value |
|---|---|
| Target variable | `fuel_liters` |
| Base grain | Daily (aggregated from `fact_daily`) |
| Scope | Global, per contractor, per activity, or per contractor × activity |
| Minimum history | 14 points; below that the API returns `INSUFFICIENT_HISTORY` rather than a fabricated line |

### §2.3 Methods

| Method | When to use | Parameters |
|---|---|---|
| `moving_average` | Short or noisy history; a conservative default | window (default 7) |
| `linear_regression` | Clear monotonic trend | ordinary least squares on time index |
| `holt_winters` | Trend plus repeating pattern (weekday/weekend, shift rhythm) | α, β, γ; additive seasonality, period 7 |

### §2.4 Selection

```
1. If points < 14                      -> error INSUFFICIENT_HISTORY
2. If points < 28                      -> moving_average
3. Otherwise:
     hold out the last 20% of points
     fit each eligible method on the remainder
     score by MAPE on the hold-out
     select the lowest MAPE
4. Persist method, params, fit window and quality metrics on the forecast [03 §7.3]
```

The chosen method and its MAPE **MUST** be returned with every forecast. A forecast presented without its method and error is not acceptable output.

### §2.5 Uncertainty

Every forecast point carries `{t, yhat, lower, upper}`. The interval is the ±1.96 σ band of the hold-out residuals. The UI **MUST** render it as a band, never as a bare line `[10]` — a forecast drawn as a confident single line misrepresents its own reliability.

### §2.6 Rules

- **FC1** — Forecasts are computed over **fuel liters** only. Emission and cost are derived (§3, §4).
- **FC2** — A forecast is cached in `forecasts` and regenerated when its scope receives new facts.
- **FC3** — Forecast values are **never** written into `fr_results` or mixed with actuals in the same series field; they are a separate, labelled series `[10 §5]`.
- **FC4** — Demo data must contain genuine trend and seasonality, otherwise every method degenerates to a flat line `[12 §6]`.

## §3 Carbon emission

```
emission_kg_co2e = fuel_liters × EMISSION_FACTOR_DIESEL
```

| Aspect | Rule |
|---|---|
| Factor | `EMISSION_FACTOR_DIESEL` = 2.68 kg CO₂e/L default `[02 §5.4]` |
| Configurability | Stored in `app_settings`, effect-dated, admin-editable |
| Citation | The factor's source **MUST** be stored in `source_note` and displayed alongside the figure. An uncited emission number is not publishable |
| Historical integrity | Changing the factor does **not** rewrite past figures; the effect-dated value that applied at the time is used |
| Derived metrics | Emission intensity = `emission_kg / production_bcm` (kg CO₂e/BCM) — the ESG analogue of Fuel Ratio |
| Forecast | Apply the factor to the fuel forecast, including its interval bounds |

## §4 Fuel cost

```
cost_idr = fuel_liters × price_idr_per_liter(contractor, date)
```

### §4.1 Price resolution

```
1. Price effective for (contractor, date)          -- contract price
2. else global price effective for (date)
3. else -> null cost, warning PRICE_MISSING
```

- **CO1** — No external price API `[team]`. Contract price is the source of truth for claims, and in mining it is a negotiated formula, not a market spot price.
- **CO2** — Prices are effect-dated per period so historical cost stays accurate as prices change `[03 §5.4]`.
- **CO3** — A missing price yields a **null** cost, never a zero. Zero cost is a silent lie `[02 §6 I4]`.
- **CO4** — Cost forecast = fuel forecast × the latest effective price, with the price and its effective date stated in the response.

## §5 What-if simulator

Recomputes the **baseline** under hypothetical parameters. It never touches actuals or stored results.

| Adjustable input | Effect path |
|---|---|
| Haul distance (km) | `haulerProductivity(d)` `[06 §5]` → hauling baseline |
| Unit population per type | `q_plan` → all four baselines |
| Annual production target | Family B denominator → supporting and dewatering baselines |
| SPO fuel rate per type | `f_spo` → all baselines |
| PA / UA | `EWH` → supporting and dewatering baselines |

### §5.1 Rules

- **SIM1** — Stateless. Inputs in, computed baseline out; nothing is persisted.
- **SIM2** — Uses the **same code path** as `06 §6`. A simulator that reimplements the formula will drift from the engine and is forbidden.
- **SIM3** — Responses include the delta against the current real baseline so the user sees the effect, not just the level.
- **SIM4** — Results are labelled **simulated** wherever displayed.

## §6 Productivity gap-solver

The feature originally framed as "give options to reach the productivity target". A free-form recommender would be unverifiable, so it is implemented as the **inverse of the deterministic model** `[team]`.

### §6.1 Algorithm

```mermaid
flowchart TD
    A["1 · Measure position<br/>actual production to date · elapsed time"] --> B
    B["2 · Compute gap<br/>gap = target - actual_to_date"] --> C
    C["3 · Required rate<br/>required = gap / remaining_hours"] --> D
    D["4 · Current rate<br/>current = actual_to_date / elapsed_hours"] --> E
    E{"required <= current ?"}
    E -->|yes| OK["On track — report headroom, no options"]
    E -->|no| F["5 · Enumerate levers"]
    F --> L1["Lever A · add haul units<br/>solve for N"]
    F --> L2["Lever B · reduce haul distance<br/>solve for delta-d"]
    F --> L3["Lever C · raise utilisation UA<br/>solve for delta-UA"]
    F --> L4["Lever D · restore outlier fuel rates<br/>bounded by SPO Mid"]
    L1 --> G["6 · Compute impact per option<br/>production gain · FR effect · cost · emission"]
    L2 --> G
    L3 --> G
    L4 --> G
    G --> H["7 · Feasibility filter<br/>drop physically impossible options"]
    H --> I["8 · Rank and emit<br/>with full transparency payload §6.3"]
```

### §6.2 Lever mathematics

| Lever | Solve | Note |
|---|---|---|
| **A — Add haul units** | `N = ceil(gap / (p(d) × remaining_hours × UA_eff))` | Raises Supporting/Dewatering FR too — population pressure is real and MUST be reported as a side effect |
| **B — Reduce haul distance** | Find `d′` such that `p(d′) × units × remaining_hours × UA_eff ≥ gap` | Invert `haulerProductivity` numerically over the distance domain |
| **C — Raise utilisation** | `UA′ = UA × required / current`, capped at a configurable ceiling (default 0.85) | Reflects reducing idle time |
| **D — Restore outlier fuel rates** | For units with implied L/hr above `high_l_per_hr`, bound to `mid_l_per_hr` | Affects FR and cost, **not** production — MUST be labelled as an FR/cost lever, not a production lever |

### §6.3 Mandatory transparency payload

> **MUST:** every proposed option carries, in the API response and in the UI, all five fields below. An option without them **MUST NOT** be displayed. `[team]`

| Field | Content |
|---|---|
| `formula` | The literal expression evaluated |
| `inputs` | Every input value with its unit and its source (fact, SPO row, plan) |
| `assumptions` | Explicit list, e.g. "remaining hours assume 2 shifts/day at current PA" |
| `impact` | Computed effect: Δproduction (BCM), ΔFR (L/BCM), Δcost (IDR), Δemission (kg CO₂e) |
| `confidence` | `high` when every input is measured; `medium` when a plan value substitutes; `low` when a value is assumed |

Worked example of the shape:

```json
{
  "lever": "reduce_haul_distance",
  "summary": "Cut one-way haul distance from 4.6 km to 4.1 km",
  "formula": "p(d) = 42 / (0.055 + (0.02 + (d-0.4)/25 + 0.02) + 0.008333 + (0.02 + (d-0.4)/35 + 0.02))",
  "inputs": {
    "current_distance_km": { "value": 4.6, "source": "monthly_plans.haul_distance_km" },
    "haul_units": { "value": 415, "source": "monthly_plan_units" },
    "remaining_hours": { "value": 288, "source": "derived from period" },
    "ua_effective": { "value": 0.53, "source": "spo_availability" }
  },
  "assumptions": [
    "Fleet size unchanged",
    "Cycle-time constants per SPO",
    "Remaining hours assume 2 shifts per day"
  ],
  "impact": {
    "production_bcm": 214500,
    "fr_l_per_bcm": -0.081,
    "cost_idr": -1450000000,
    "emission_kg_co2e": -466320
  },
  "confidence": "medium"
}
```

### §6.4 Constraints

- **GS1** — Options are **computed**, never generated by a language model. The LLM may narrate them `[08]`, nothing more.
- **GS2** — Physically impossible options are dropped, not shown with a caveat: UA above the ceiling, negative distance, populations exceeding a configured fleet cap.
- **GS3** — Ship **2–3 levers**, not an exhaustive catalogue. Minimum viable version is lever B alone `[01 §5.1]`.
- **GS4** — Every option reports its **side effects**, especially the FR cost of adding units. An option that improves production while worsening Fuel Ratio must say so — otherwise the tool would recommend exactly the behaviour the system exists to prevent.

## §7 Fuel claim report

Per contractor per period, the commercial output of the whole system.

| Line | Definition |
|---|---|
| Production (actual) | `PRODUCTION_TOTAL` `[06 §3.3]` |
| Fuel claimed | Σ `fuel_liters` from accepted facts |
| Fuel at baseline | `FR_baseline × PRODUCTION_TOTAL` — what standard parameters imply for the production actually achieved |
| Variance (L) | claimed − baseline |
| Variance (%) | variance ÷ baseline |
| Variance (IDR) | variance × effective price |
| Attribution | The three-lever split of the FR deviation `[06 §7]` |
| Data quality | Batch coverage, open exceptions, count of `FC_ABOVE_HIGH` warnings |

### §7.1 Rules

- **CL1** — The report **MUST** disclose its data-quality footer. A claim variance computed over 60% batch coverage is not comparable to one over 100%, and hiding that would be indefensible in a dispute.
- **CL2** — The report states the SPO version, plan, and price effective dates it used.
- **CL3** — Variance is presented as **a finding requiring investigation**, never as an accusation. Field-truth validation belongs to another division `[expert #2]`, `[01 §3.2]`.
- **CL4** — Export is client-side and WYSIWYG over what is displayed `[10 §7]`.

```yaml
document: 07-analytics-and-forecasting
version: 1.0
forecasting:
  target_variable: fuel_liters
  base_grain: daily
  methods: [moving_average, linear_regression, holt_winters]
  selection: holdout_20pct_lowest_mape
  min_history_points: 14
  interval: residual_1_96_sigma
  is_trained_ml: false
emission:
  formula: "fuel_liters * emission_factor"
  factor_default_kg_per_l: 2.68
  citation_required: true
cost:
  formula: "fuel_liters * price_idr_per_liter"
  price_resolution: [contractor_effective, global_effective, null_with_warning]
  external_api: false
simulator:
  stateless: true
  reuses_engine_code_path: true
  adjustable: [haul_distance_km, unit_population, annual_target, spo_fuel_rate, pa, ua]
gap_solver:
  levers: [add_haul_units, reduce_haul_distance, raise_utilisation, restore_outlier_fuel_rates]
  mandatory_fields: [formula, inputs, assumptions, impact, confidence]
  generated_by_llm: false
  must_report_side_effects: true
  minimum_version: reduce_haul_distance_only
claim_report:
  baseline_fuel: "fr_baseline * production_total"
  must_disclose: [batch_coverage, open_exceptions, spo_version, plan, price_effective_date]
```

## §8 Implementation status

The backend analytics module implements the deterministic forecast cache, emission and cost derivation, stateless simulator, productivity gap-solver, dashboard summary, and fuel-claim report. All responses carry Calculation Engine provenance. LLM insight generation remains outside this phase.

An opt-in `method=ml` forecast delegates only fuel-liter inference to the internal FastAPI service. The service loads a versioned Random Forest artifact, returns artifact provenance, and never computes Fuel Ratio. Classic TypeScript forecasting remains the default. ML cache keys include the method, model version, and artifact hash; an unavailable inference service is returned as an error rather than silently falling back to classic. Artifacts marked `synthetic_demo` carry the `SYNTHETIC_DEMO_ARTIFACT` finding.
