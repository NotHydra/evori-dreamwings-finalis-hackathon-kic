# Ingest Pipeline

> **Purpose** — How operational data enters the system: the three entry doors, the single shared processing pipeline, batch lifecycle, the Excel template contract, and the error taxonomy.
> **Read this if** — you are implementing file import, the manual entry form, the FMS API endpoint, or any validation rule.
> **Depends on** — [`02-domain-model-and-glossary.md`](./02-domain-model-and-glossary.md), [`03-data-model.md`](./03-data-model.md).
> **Defines** — ingest doors and their hierarchy, pipeline stages, batch identity and duplicate handling, Excel column contract, validation rules, error taxonomy, quarantine semantics.

---

## §1 How data actually arrives

Established with the domain experts `[expert #2]` and confirmed by the team:

1. Contractors record operations hourly. Large contractors run a **Fleet Management System** (GPS, sensors, hour meters) that shows, per hour, whether a unit met its expected productivity and why not.
2. At the **end of each shift** the contractor collects the shift's data — *"si kontraktor yang FMS-nya tadi collect di akhir shift, baru dikirimkan ke Kideco"* — and sends it to Kideco **together with the reasons for any shortfall** (*"plus alasannya kenapa nggak achieve"*).
3. A **Kideco operator imports that Excel file**. With two ~12-hour shifts per day, this happens **twice a day** `[team]`.

The system therefore ingests **hourly rows, delivered as a per-shift batch, twice daily**.

## §2 The three doors

```mermaid
flowchart LR
    subgraph doors["Entry doors"]
        EXCEL["A. Excel import<br/><b>PRIMARY</b><br/>operator uploads contractor file<br/>2x per day"]
        FORM["B. Manual form<br/><b>FALLBACK</b><br/>single row or small grid"]
        API["C. FMS API<br/><b>INTEGRATION</b><br/>contractor system pushes<br/>token authenticated"]
    end

    PIPE["Shared ingest pipeline<br/>(§3)"]

    EXCEL --> PIPE
    FORM --> PIPE
    API --> PIPE

    PIPE --> FACTS[("hourly_facts")]
    PIPE --> EXC[("ingest_exceptions")]
    PIPE --> AUDIT[("audit_events")]
```

| Door | Role | Who uses it | When |
|---|---|---|---|
| **A — Excel import** | Primary | Operator/Analis | End of every shift, twice a day |
| **B — Manual form** | Fallback | Operator/Analis | Correcting rejected rows; contractors without FMS; patching late or missing hours |
| **C — FMS API** | Integration | Contractor FMS, via `api_tokens` | Continuously or per shift, contractor-driven |

### §2.1 Rules

- **R1 — One pipeline.** All doors converge on the same stages. The API door **MUST NOT** bypass normalization, alias resolution, or validation `[01 §6.3]`.
- **R2 — Source is recorded.** Every batch and every fact stores `source` ∈ {`excel_import`, `manual`, `api_fms`} `[02 §6 I5]`.
- **R3 — Manual entry is not a back door.** A manual row goes through identical validation and produces identical exceptions.
- **R4 — Fallback is auditable.** Manual corrections record the actor and the exception they resolve.

## §3 Pipeline stages

```mermaid
flowchart TD
    START([Payload received]) --> S1["1 · Accept<br/>create batch, store file hash"]
    S1 --> DUP{"Batch key<br/>already exists?"}
    DUP -->|"yes, same file hash"| REJECT_DUP["Reject: duplicate import"]
    DUP -->|"yes, different content"| SUPERSEDE["Require explicit replace decision"]
    DUP -->|no| S2

    S2["2 · Parse<br/>rows to raw_ingest_rows (verbatim)"] --> S3
    S3["3 · Normalize<br/>trim, case, unit conversion, hour bucketing"] --> S4
    S4["4 · Resolve unit<br/>alias lookup, see 05"] --> RES{Resolved?}
    RES -->|"exact or auto"| S5
    RES -->|"ambiguous"| EXC1["Exception: UNIT_AMBIGUOUS<br/>→ review queue"]
    RES -->|"unknown"| EXC2["Exception: UNIT_UNKNOWN<br/>→ review queue"]

    S5["5 · Validate<br/>structural, referential, range, consistency"] --> VAL{All checks?}
    VAL -->|pass| S6
    VAL -->|"warning only"| S6
    VAL -->|"hard fail"| EXC3["Exception: row quarantined"]

    S6["6 · Persist<br/>write hourly_facts"] --> S7
    S7["7 · Post-process<br/>update roll-ups, recompute FR,<br/>rule flags, batch insight, notifications"] --> DONE([Batch accepted])

    EXC1 --> HOLD["Batch status: needs_review"]
    EXC2 --> HOLD
    EXC3 --> HOLD
    HOLD --> DONE2([Batch partially accepted])
```

### §3.1 Stage detail

| Stage | Responsibility | Failure behaviour |
|---|---|---|
| **1 Accept** | Create `ingest_batches` row; compute `file_sha256`; bind actor or API token | Duplicate key → §5 |
| **2 Parse** | Read Excel/CSV/JSON into `raw_ingest_rows` **verbatim**, one row per source row | Unparseable file → batch `rejected`, whole file retained |
| **3 Normalize** | Trim strings, uppercase codes, coerce numerics, resolve locale decimal separators, bucket timestamps to the hour, derive `business_date` + `shift` | Uncoercible value → `FIELD_TYPE_INVALID` |
| **4 Resolve unit** | Map the raw unit name to a canonical `unit_type` via [`05`](./05-unit-alias-resolution.md) | Ambiguous/unknown → exception + review item |
| **5 Validate** | Apply §6 rule set | Hard fail → quarantine row; warning → persist with flag |
| **6 Persist** | Insert `hourly_facts` inside one transaction per batch | Any DB error → batch `rejected`, nothing partially written |
| **7 Post-process** | Incremental roll-up, FR recompute, rule-engine flags, batch-level insight, notifications | Failure here never invalidates the batch; it is retried |

### §3.2 Transactionality

Stages 1–6 for one batch run in a **single database transaction**. Either all accepted rows land or none do. Quarantined rows are not a partial failure — they are a recorded outcome.

Stage 7 runs **after commit** and is idempotent, keyed by batch id.

## §4 Batch lifecycle

```mermaid
stateDiagram-v2
    [*] --> uploaded : file received / API payload accepted
    uploaded --> parsing : begin parse
    parsing --> rejected : file unreadable
    parsing --> validating : rows extracted
    validating --> needs_review : one or more exceptions raised
    validating --> accepted : all rows clean
    needs_review --> accepted : all exceptions resolved
    needs_review --> rejected : operator abandons batch
    accepted --> superseded : replaced by a corrected re-import
    rejected --> [*]
    superseded --> [*]
    accepted --> [*]
```

| Status | Meaning | Facts visible in dashboards? |
|---|---|---|
| `uploaded` | Received, not yet processed | No |
| `parsing` / `validating` | In flight | No |
| `needs_review` | Processed with open exceptions | **Yes**, the accepted rows only, with a visible warning on the batch |
| `accepted` | Fully processed, no open exceptions | Yes |
| `rejected` | Not usable | No |
| `superseded` | Replaced by a later batch for the same key | No — the superseding batch's facts are used |

## §5 Batch identity and duplicate handling

**Batch key** = (`contractor_id`, `business_date`, `shift`, `source`) `[03 §6.1]`, unique by constraint `[02 §6 I11]`.

| Situation | Behaviour |
|---|---|
| Same key, **identical** `file_sha256` | Reject with `BATCH_DUPLICATE`. No data written. This is the accidental double-click case. |
| Same key, **different** content | Requires an explicit **replace** decision by the operator. On confirmation the new batch is created and the old one moves to `superseded`, linked via `supersedes_id`. Both are retained. |
| Missing shift | No batch exists for a (contractor, date, shift). Surfaced as a **missing-batch** indicator on the dashboard — a gap is itself a finding. |
| Late arrival | Accepted at any time; roll-ups and FR results for the affected period are recomputed and versioned. |

**Rationale:** the ingest cadence is fixed and known (two batches per contractor per day), so absence is detectable and meaningful. Silent gaps would understate fuel and distort FR.

## §6 Validation rules

Validation runs after unit resolution so that rules can reference the unit type's SPO data.

### §6.1 Structural

| Code | Rule | Severity |
|---|---|---|
| `FIELD_REQUIRED` | Required column present and non-empty | critical |
| `FIELD_TYPE_INVALID` | Numeric fields parse as numbers; timestamp parses | critical |
| `HOUR_OUT_OF_SHIFT` | The row's hour belongs to the declared shift | warning |
| `ROW_DUPLICATE_IN_BATCH` | (unit, hour) appears more than once in the same batch | critical |

### §6.2 Referential

| Code | Rule | Severity |
|---|---|---|
| `UNIT_UNKNOWN` | Raw unit name resolves to no canonical type | critical → review queue |
| `UNIT_AMBIGUOUS` | Multiple canonical candidates above threshold | critical → review queue |
| `CONTRACTOR_UNKNOWN` | Contractor code not registered | critical |
| `SPO_MISSING` | No effective fuel range for the unit type | warning — the row is kept, but baseline comparison is unavailable |
| `PLAN_MISSING` | No monthly plan for (contractor, month) | warning — actual FR still computes; baseline does not |

### §6.3 Range and plausibility

| Code | Rule | Severity |
|---|---|---|
| `FC_ABOVE_HIGH` | Implied L/hr exceeds the unit type's `high_l_per_hr` | warning — **this is the primary business signal**, not an error `[02 §6 I8]` |
| `FC_BELOW_LOW` | Implied L/hr below `low_l_per_hr` | warning — possible under-reporting or idle misclassification |
| `QTY_SPIKE` | `qty_units` deviates more than *n*% from the trailing 7-day median for that (contractor, unit type) | warning |
| `HOURS_IMPLAUSIBLE` | `operating_hours` > `qty_units × 1 hour` for an hourly row | critical |
| `NEGATIVE_VALUE` | Any quantity < 0 | critical |
| `PRODUCTION_ON_NONPRODUCER` | `production_bcm` > 0 for a supporting or dewatering unit | warning — value ignored in FR, retained in raw |
| `RIT_MISSING` | Hauling row without `rit_count` | warning |

**Implied fuel consumption** used by `FC_ABOVE_HIGH` / `FC_BELOW_LOW`:

```
implied_l_per_hr = fuel_liters / operating_hours        (operating_hours > 0)
```

### §6.4 Cross-row consistency

| Code | Rule | Severity |
|---|---|---|
| `SHIFT_HOURS_INCOMPLETE` | Fewer than the expected number of hourly rows for a unit present in the shift | warning |
| `SHORTFALL_REASON_MISSING` | Production is materially below the SPO baseline for the hour but `shortfall_reason` is empty | warning — the expert states the reason always accompanies the data `[expert #2]` |

## §7 Error taxonomy and quarantine

### §7.1 Severity semantics

| Severity | Effect on the row | Effect on the batch |
|---|---|---|
| `critical` | Row is **quarantined**: not written to `hourly_facts`, retained in `raw_ingest_rows`, exception raised | Batch → `needs_review` |
| `warning` | Row **is** written and counted, with the exception attached for visibility | Batch → `needs_review` |
| `info` | Row written; informational note only | Batch may still reach `accepted` |

### §7.2 The no-silent-failure rule

> **MUST:** a row that is not counted **MUST** produce a visible exception. A row that is counted but suspicious **MUST** produce a visible warning. Under no circumstances may a row silently contribute zero. `[02 §6 I4]`

This rule exists because the source workbook did exactly the opposite: a `SUMIF` on a mismatched name (`D85ESS-2` vs `D85ESS2`) silently returned quantity 0, and a truncated `SUMPRODUCT` range silently omitted six equipment rows — together understating Supporting FR by roughly 42% `[FR-model §9]`.

### §7.3 Resolution paths

| Exception | Resolution |
|---|---|
| `UNIT_UNKNOWN` / `UNIT_AMBIGUOUS` | Admin decides in the review queue → alias created → quarantined rows are **replayed** automatically `[05 §7]` |
| `FIELD_*`, `NEGATIVE_VALUE`, `HOURS_IMPLAUSIBLE` | Operator corrects via the manual form (door B) or re-imports a corrected file |
| `FC_*`, `QTY_SPIKE` | Acknowledged, not corrected — these are findings, routed to the exception centre and the insight layer |
| `SPO_MISSING`, `PLAN_MISSING` | Admin supplies the missing reference data; affected FR results are recomputed |

## §8 Excel template contract

The file a contractor supplies for one shift. Column order is not significant; header names are matched case-insensitively after normalization. Additional columns are preserved in the raw payload and ignored by the parser.

| Column | Required | Type | Unit | Notes |
|---|---|---|---|---|
| `contractor_code` | Yes¹ | text | — | May instead be supplied once at upload time |
| `date` | Yes | date | — | Business date of the shift |
| `shift` | Yes | `1`/`2` | — | |
| `hour` | Yes | integer or time | 0–23 | The hour the row describes |
| `unit_type` | Yes | text | — | Raw contractor spelling; alias resolution applies |
| `asset_id` | No | text | — | Populated only by FMS exports; the `[02 §4.3]` hook |
| `activity` | No | text | — | If absent, derived from the resolved unit type |
| `qty_units` | Yes | integer | units | Units of this type operating in this hour |
| `operating_hours` | Yes | decimal | hr | Total unit-hours; from HM readings |
| `fuel_liters` | Yes | decimal | L | Fuel consumed in the hour |
| `production_bcm` | Conditional² | decimal | BCM | Required for loading and hauling |
| `rit_count` | Conditional³ | integer | trips | Hauling rows |
| `shortfall_reason` | Conditional⁴ | text | — | Why the target was not achieved `[expert #2]` |
| `notes` | No | text | — | Free text, retained |

¹ Required unless the contractor is chosen in the upload dialog.
² Required when the resolved activity is `loading` or `hauling`.
³ Required when the resolved activity is `hauling` (else `RIT_MISSING` warning).
⁴ Required when production is materially below baseline (else `SHORTFALL_REASON_MISSING` warning).

### §8.1 Derived fields

| Field | Derivation |
|---|---|
| `ts_hour` | `date` + `hour`, converted to UTC |
| `business_date`, `shift` | Taken from the file; a night shift crossing midnight keeps the **starting** business date |
| `activity` | From the resolved unit type when the column is absent |
| Productivity | Not a column. Derived as `production_bcm / operating_hours` `[06 §4]` |

> **Note on productivity semantics.** The expert describes contractors recording accumulated volume across the shift and deriving productivity as `total volume ÷ rit` `[expert #2]`. The template accepts the hourly decomposition of that record; the engine derives BCM/hr from production and operating hours. Both views reconcile because `Σ hourly production = shift total`.

## §9 API door payload

The FMS door accepts the same logical row set as JSON. Full schema in [`09 §6`](./09-api-contract.md).

```json
{
  "contractor_code": "KTR-A",
  "business_date": "2026-08-05",
  "shift": "1",
  "rows": [
    {
      "hour": 7,
      "unit_type": "HD785-7",
      "asset_id": "HD-014",
      "qty_units": 12,
      "operating_hours": 11.4,
      "fuel_liters": 878.0,
      "production_bcm": 1249.6,
      "rit_count": 30,
      "shortfall_reason": null
    }
  ]
}
```

Idempotency: the API door **MUST** accept an `Idempotency-Key` header. A repeated key with an identical body returns the original batch result rather than creating a second batch.

## §10 Post-processing

After a batch commits, in order:

1. **Roll-up update** — incrementally update `fact_daily`, then `fact_monthly` for touched keys `[03 §7.1]`.
2. **FR recomputation** — recompute `fr_results` for the affected contractor and periods; a changed `inputs_hash` creates a new version `[03 §7.2]`.
3. **Rule flags** — the deterministic rule engine tags anomalies (layer 1 of the insight system) `[08 §3.1]`.
4. **Batch insight** — one LLM call summarising the batch, if enabled `[08 §3.2]`.
5. **Notifications** — threshold breaches and new exceptions raise notifications `[03 §7.3]`.

Each step is idempotent and retryable; a failure in post-processing leaves the batch accepted and schedules a retry.

```yaml
document: 04-ingest-pipeline
version: 1.0
doors:
  primary: excel_import
  fallback: manual_form
  integration: api_fms
cadence: batch_per_shift_twice_daily
batch_key: [contractor_id, business_date, shift, source]
pipeline_stages: [accept, parse, normalize, resolve_unit, validate, persist, post_process]
transaction_scope: stages_1_to_6_single_transaction
batch_statuses: [uploaded, parsing, validating, needs_review, accepted, rejected, superseded]
severity_effects:
  critical: row_quarantined_not_persisted
  warning: row_persisted_flagged
  info: row_persisted_note_only
no_silent_failure: true
duplicate_policy:
  same_key_same_hash: reject
  same_key_different_content: explicit_replace_then_supersede
required_columns: [date, shift, hour, unit_type, qty_units, operating_hours, fuel_liters]
conditional_columns: [production_bcm, rit_count, shortfall_reason, contractor_code]
idempotency: header_idempotency_key_on_api_door
```
