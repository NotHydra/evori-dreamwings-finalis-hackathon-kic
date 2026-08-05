# LLM Insight

> **Purpose** — How the system produces narrative insight with a language model without ever letting it touch a number.
> **Read this if** — you are implementing the insight layers, the prompt contract, or the Claude API integration.
> **Depends on** — [`06-calculation-engine.md`](./06-calculation-engine.md) and [`07-analytics-and-forecasting.md`](./07-analytics-and-forecasting.md) — every fact the model sees comes from them.
> **Defines** — the three insight layers, the hard guardrail, input payload and output schemas, prompt contract, caching, cost control, failure behaviour.

---

## §1 Purpose and honest framing

The system already computes what is happening. The insight layer explains **why it matters and what to look at**, in language a supervisor can act on. It is a *narrator and diagnostician*, not a calculator.

## §2 The hard guardrail

> **MUST:** The language model **never computes, estimates, or infers a number.** Every figure in its input payload is produced by the calculation engine, and the model's output **MUST NOT** contain any numeric value that is not present in that payload. `[02 §6 I10]`, `[01 §6.3]`

Rationale: the audience is a mining domain expert who will interrogate figures. One hallucinated number destroys trust in the whole system — including the parts that are provably correct. The guardrail is enforced in three places:

| Enforcement point | Mechanism |
|---|---|
| Input | The payload contains pre-formatted values with units; the model receives no raw series to aggregate |
| Prompt | Explicit instruction that numbers may only be quoted from the payload |
| Output validation | Every numeric token in the response is checked against the payload's value set; a violation drops the insight and logs `INSIGHT_NUMERIC_VIOLATION` (§7.3) |

## §3 Three layers

```mermaid
flowchart TD
    ROW["Every ingested record"] --> L1

    L1["<b>Layer 1 · Rule flags</b><br/>deterministic rule engine<br/>automatic · free · instant"]
    L1 --> FLAGS[("flags on facts and exceptions")]

    BATCH["Every accepted batch"] --> L2
    L2["<b>Layer 2 · Batch summary</b><br/>ONE LLM call per batch<br/>automatic"]
    L2 --> CACHE1[("insights · layer = batch")]

    USER["User clicks 'Explain'"] --> L3
    L3["<b>Layer 3 · On-demand insight</b><br/>ONE LLM call per request<br/>record or period scope"]
    L3 --> CACHE2[("insights · layer = record / period")]

    FLAGS --> L2
    FLAGS --> L3
```

### §3.1 Layer 1 — deterministic rule flags

Runs on **every** record, automatically, with no model involvement and no cost.

| Flag | Condition |
|---|---|
| `FC_ABOVE_HIGH` / `FC_BELOW_LOW` | Implied L/hr outside the SPO range `[04 §6.3]` |
| `PRODUCTIVITY_BELOW_BASELINE` | BCM/hr below the SPO/plan baseline by more than a threshold |
| `QTY_SPIKE` | Population deviates from the trailing median |
| `UNRESOLVED_UNIT` | Row quarantined at alias resolution |
| `SHORTFALL_UNEXPLAINED` | Below-baseline production with no `shortfall_reason` |
| `COVERAGE_GAP` | Expected batch missing for a shift |

These flags are the system's real-time detection mechanism. **Layers 2 and 3 explain flags; they do not detect.**

### §3.2 Layer 2 — batch summary

One call per accepted batch, during post-processing `[04 §10]`. Produces a short narrative: what arrived, what looks wrong, which contractor/unit types dominate the anomalies, what to check first.

Cost profile: with two batches per contractor per day, a handful of contractors means tens of calls per day, not tens of thousands.

### §3.3 Layer 3 — on-demand

Triggered by an explicit user action on a record, a unit type, a contractor period, or a gap-solver result. Receives richer context: the item, its trailing trend, its baseline, and its lever attribution.

### §3.4 Why not automatic per record

Considered and rejected `[team]`. At ~19,200 records per day, automatic per-record generation would mean ~19,200 model calls daily for output that has little analytical value — a single hour lacks the trend context that makes an observation meaningful. Layer 1 already covers every record deterministically; layer 3 gives full depth exactly where a human asks for it.

## §4 Input payload contract

The model receives **only** this structure. No database access, no tools, no raw fact rows.

```json
{
  "schema_version": "1.0",
  "layer": "period",
  "scope": {
    "contractor": "Kontraktor A",
    "activity": "hauling",
    "period": { "type": "month", "start": "2026-07-01", "end": "2026-07-31" }
  },
  "figures": {
    "fr_actual": { "value": 0.812, "unit": "L/BCM" },
    "fr_baseline": { "value": 0.703, "unit": "L/BCM" },
    "deviation_pct": { "value": 15.5, "unit": "%" },
    "fuel_liters": { "value": 4238100, "unit": "L" },
    "production_bcm": { "value": 5219000, "unit": "BCM" },
    "cost_idr": { "value": 55095300000, "unit": "IDR" },
    "emission_kg_co2e": { "value": 11358108, "unit": "kg CO2e" }
  },
  "lever_attribution": {
    "method": "chain_decomposition",
    "order": ["population", "fuel_rate", "productivity"],
    "population": { "value": 0.012, "unit": "L/BCM", "meaning": "infrastructure" },
    "fuel_rate": { "value": 0.021, "unit": "L/BCM", "meaning": "equipment condition and age" },
    "productivity": { "value": 0.076, "unit": "L/BCM", "meaning": "contractor performance" }
  },
  "context": {
    "haul_distance_km": { "value": 4.6, "planned": 3.9 },
    "trend": [
      { "period": "2026-05", "fr_actual": 0.744 },
      { "period": "2026-06", "fr_actual": 0.771 },
      { "period": "2026-07", "fr_actual": 0.812 }
    ],
    "top_flags": [
      { "code": "FC_ABOVE_HIGH", "count": 42, "unit_type": "HD7857" },
      { "code": "PRODUCTIVITY_BELOW_BASELINE", "count": 118, "unit_type": "HD7857" }
    ],
    "shortfall_reasons": ["hujan", "antrian di front", "unit breakdown"],
    "data_quality": { "batch_coverage_pct": 96.8, "open_exceptions": 3 }
  },
  "domain_rules": {
    "levers": {
      "productivity_up": "FR down — reflects contractor performance",
      "population_up": "FR up — reflects infrastructure performance",
      "fuel_consumption_up": "FR up — reflects equipment condition and age"
    }
  }
}
```

### §4.1 Rules

- **P1** — Every figure is pre-computed and carries an explicit unit.
- **P2** — The payload includes `domain_rules` so the model reasons with Kideco's own framework `[02 §3]` rather than generic intuition.
- **P3** — The payload **MUST NOT** include personally identifying data, credentials, or raw file contents.
- **P4** — `payload_hash` over this object is the cache key `[03 §7.3]`.

## §5 Output contract

The model returns structured JSON, not prose:

```json
{
  "headline": "Fuel Ratio hauling Kontraktor A 15.5% di atas baseline",
  "diagnosis": "Deviasi didominasi faktor produktivitas...",
  "primary_lever": "productivity",
  "findings": [
    {
      "observation": "Jarak angkut aktual 4.6 km versus rencana 3.9 km",
      "lever": "population",
      "severity": "warning",
      "cites": ["context.haul_distance_km"]
    }
  ],
  "recommended_checks": [
    "Verifikasi posisi disposal aktif terhadap rencana bulanan",
    "Tinjau 42 record HD7857 dengan konsumsi di atas rentang High"
  ],
  "confidence": "high",
  "caveats": ["Cakupan batch 96.8% — tiga shift belum masuk"]
}
```

| Field | Rule |
|---|---|
| `headline` | ≤ 120 characters; MAY quote a figure from the payload |
| `diagnosis` | 2–4 sentences |
| `primary_lever` | MUST be one of `productivity`, `population`, `fuel_rate`, `data_quality` |
| `findings[].cites` | MUST reference payload paths — this is what makes the output auditable |
| `recommended_checks` | Investigative actions only, never commercial conclusions |
| `confidence` | Derived from data quality in the payload |

### §5.1 Language

Insight text is written in **Indonesian**, matching the UI `[team]`, with English technical terms preserved (Fuel Ratio, BCM, baseline, shift).

### §5.2 Prohibited output

The model **MUST NOT** produce: numbers absent from the payload; accusations of contractor misconduct (field validation is another division's remit `[expert #2]`); commercial or contractual recommendations; or claims about causes for which the payload holds no evidence.

## §6 Prompt contract

| Element | Content |
|---|---|
| System prompt | Role (mining operations analyst), the numeric guardrail, output schema, language, prohibited content |
| User message | The payload from §4 as JSON |
| Model | `claude-sonnet-5` `[team]` |
| Temperature | Omitted for `claude-sonnet-5`; the current Anthropic API deprecates this parameter for the configured model |
| Max tokens | 1,024 |
| Output enforcement | Structured output/tool schema matching §5, then server-side validation |
| `prompt_version` | Stored with every insight `[03 §7.3]` so outputs remain attributable to a prompt revision |

## §7 Operational concerns

### §7.1 Caching

Keyed by (`layer`, `scope_ref`, `payload_hash`) `[03 §7.3]`. Identical inputs never trigger a second call. Because `payload_hash` covers the figures, any recomputation that changes a number naturally invalidates the cached insight.

### §7.2 Cost control

| Control | Value |
|---|---|
| Layer 2 | One call per accepted batch |
| Layer 3 | One call per explicit user request, rate-limited per user |
| Daily cap | Configurable; on breach, layer 2 is suspended and layer 3 continues |
| Token budget | Payload capped (trend ≤ 12 points, flags ≤ 10 entries) |

### §7.3 Failure behaviour

```mermaid
flowchart TD
    REQ["Insight requested"] --> CACHE{"Cache hit?"}
    CACHE -->|yes| SERVE["Serve cached"]
    CACHE -->|no| CALL["Call Claude API"]
    CALL --> OK{"Success?"}
    OK -->|yes| VALIDATE["Validate output §2"]
    OK -->|"error / timeout"| FALL
    VALIDATE --> VOK{"Numbers all from payload?"}
    VOK -->|yes| STORE["Store and serve"]
    VOK -->|no| LOG["Log INSIGHT_NUMERIC_VIOLATION"] --> FALL
    FALL["Degrade gracefully:<br/>serve deterministic rule-flag summary<br/>from layer 1"] --> SERVE
```

- **G1** — Insight is **never** on the critical path. A failure degrades the narrative, never the figures or the ingest.
- **G2** — The deterministic layer-1 summary is always available as a fallback, so the UI never shows an empty panel.
- **G3** — Insights are pre-generated for the demo dataset and stored, so a network failure during a presentation cannot blank the feature `[team]`.
- **G4** — Users always see whether they are reading a cached insight, a fresh one, or the deterministic fallback.

### §7.4 Configuration

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Credential; server-side only, never exposed to the browser |
| `LLM_MODEL` | Default `claude-sonnet-5` |
| `LLM_ENABLED` | Master switch; when false the system runs on layer 1 alone |
| `LLM_DAILY_CALL_CAP` | Cost ceiling |

## §8 Relationship to the gap-solver

The gap-solver `[07 §6]` **computes** options with their formulas and impacts. The insight layer **narrates** them — explaining trade-offs and side effects in plain language.

> **MUST NOT:** the model may not invent an option, alter an impact figure, or reorder options by its own judgement. It receives the computed option list and describes it.

```yaml
document: 08-llm-insight
version: 1.0
provider: anthropic_claude_api
model: claude-sonnet-5
temperature: 0.2
max_tokens: 1024
guardrail:
  llm_computes_numbers: false
  output_numeric_validation: true
  violation_code: INSIGHT_NUMERIC_VIOLATION
layers:
  1: { name: rule_flags, trigger: every_record, cost: none, deterministic: true }
  2: { name: batch_summary, trigger: batch_accepted, calls: 1 }
  3: { name: on_demand, trigger: user_action, calls: 1, rate_limited: true }
automatic_per_record_llm: false
payload_includes: [scope, figures_with_units, lever_attribution, context, domain_rules]
output_fields: [headline, diagnosis, primary_lever, findings, recommended_checks, confidence, caveats]
output_language: indonesian_with_english_technical_terms
cache_key: [layer, scope_ref, payload_hash]
degradation: deterministic_layer_1_summary
prohibited_output: [invented_numbers, misconduct_accusations, commercial_recommendations]
env: [ANTHROPIC_API_KEY, LLM_MODEL, LLM_ENABLED, LLM_DAILY_CALL_CAP]
```
