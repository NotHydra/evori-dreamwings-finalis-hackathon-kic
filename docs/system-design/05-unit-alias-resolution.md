# Unit Alias Resolution

> **Purpose** — How messy contractor-supplied unit names become canonical unit types: normalization, matching, the human review queue, and profile splitting.
> **Read this if** — you are implementing unit lookup, the review queue UI or API, or seeding master data.
> **Depends on** — [`02-domain-model-and-glossary.md`](./02-domain-model-and-glossary.md) (§7 data hazards), [`03-data-model.md`](./03-data-model.md) (§5.2 tables), [`04-ingest-pipeline.md`](./04-ingest-pipeline.md) (stage 4).
> **Defines** — the three-layer resolution model, normalization algorithm, scoring and thresholds, review-queue workflow, profile splitting, replay semantics.

---

## §1 Why this exists

The organizers planted naming chaos in the case data **deliberately** `[expert #1]`:

> _"Ada case kemungkinan unit type-nya sama datanya beda. Atau sebaliknya datanya beda namanya sama."_
> — there will be cases where the unit type is the same but the data differs, and the reverse: the data differs but the name is the same.

The expert's own guidance was that merging or splitting is a design choice — _"sekreatif kaliannya aja"_ — and that for dewatering pumps the meaningful identity is **capacity/flow**, not the type name.

In the source workbook this went unhandled, with measurable damage `[FR-model §9]`:

| Case                                             | Consequence in the workbook   |
| ------------------------------------------------ | ----------------------------- |
| `D85ESS-2` looked up against `D85ESS2`           | 3 units silently counted as 0 |
| `DREDGER 12/10` looked up against `DREDGER 12/1` | 2 units silently counted as 0 |
| `RF85MW` and `RF-85MW` treated as different      | Fleet split, 5 units missing  |
| `KSB LCC-H200` present with 20, 25 and 40 L/hr   | Arbitrary first match wins    |

Handling this correctly is therefore both a functional requirement and a demonstrable differentiator.

## §2 The three-layer model

```mermaid
flowchart TD
    IN["Raw unit name from contractor data"] --> L1

    subgraph L1["Layer 1 · Canonical master data"]
        UT["unit_types<br/>canonical code, activity, class,<br/>payload / flow attributes"]
    end

    L1 --> L2

    subgraph L2["Layer 2 · Alias table + automatic matching"]
        NORM["Normalize (§3)"] --> EXACT{"Exact alias hit?"}
        EXACT -->|yes| RESOLVED
        EXACT -->|no| CANON{"Normalized == canonical code?"}
        CANON -->|yes| AUTOALIAS["Create alias automatically"]
        CANON -->|no| FUZZY["Fuzzy score (§4)"]
        FUZZY --> THRESH{"Score band?"}
        THRESH -->|">= 0.95 single candidate"| AUTOALIAS
        THRESH -->|"0.70 - 0.95, or ties"| QUEUE
        THRESH -->|"< 0.70"| QUEUE
    end

    AUTOALIAS --> RESOLVED["Resolved to unit_type"]

    QUEUE --> L3

    subgraph L3["Layer 3 · Human review queue"]
        RI["review_items<br/>ranked candidates + occurrence count"] --> DECIDE["Admin decision:<br/>merge · create · split · dismiss"]
    end

    DECIDE --> PERSIST["Persist alias / new type / profile"]
    PERSIST --> REPLAY["Replay quarantined rows (§7)"]
    REPLAY --> RESOLVED
```

| Layer                          | Nature                                          | Cost                              |
| ------------------------------ | ----------------------------------------------- | --------------------------------- |
| 1 — Canonical master data      | Admin-curated `unit_types`                      | One-time setup                    |
| 2 — Alias + automatic matching | Deterministic normalization, then fuzzy scoring | Free, runs on the ingest hot path |
| 3 — Human review               | `review_items` queue with ranked candidates     | Admin time, once per new spelling |

The system **learns**: every layer-3 decision becomes a layer-2 alias, so the same spelling never reaches a human twice.

## §3 Normalization algorithm

Deterministic, order-dependent, applied to both sides of every comparison.

```
normalize(s):
  1. NFKC unicode normalization
  2. trim leading/trailing whitespace          -> fixes "FM9 "
  3. collapse internal whitespace runs to one
  4. uppercase
  5. remove separators: space, hyphen, underscore, dot, slash
  6. strip a leading equipment-class prefix when followed by a code
     (e.g. "PUMP, MULTIFLO, MF420EXHV, CAT C27" -> "MF420EXHV")
  7. collapse repeated separators already removed in 5
  return result
```

### §3.1 Worked examples from the real case data

| Raw input                            | Normalized   | Resolves to                      | Layer                         |
| ------------------------------------ | ------------ | -------------------------------- | ----------------------------- |
| `FM9␠` (trailing space)              | `FM9`        | `FM9`                            | 2 — exact after normalization |
| `RF-85MW`                            | `RF85MW`     | `RF85MW`                         | 2                             |
| `D155A-6R`                           | `D155A6R`    | `D155A6R`                        | 2                             |
| `D85ESS-2`                           | `D85ESS2`    | `D85ESS2`                        | 2                             |
| `MF-420E`                            | `MF420E`     | `MF420E`                         | 2                             |
| `mf420exhv`                          | `MF420EXHV`  | `MF420EXHV`                      | 2                             |
| `PUMP, MULTIFLO, MF420EXHV, CAT C27` | `MF420EXHV`  | `MF420EXHV`                      | 2 (rule 6)                    |
| `DREDGER 12/1`                       | `DREDGER121` | _candidate_ `DREDGER1210` @ 0.91 | **3 — review**                |
| `HD7857OTD`                          | `HD7857OTD`  | no candidate above 0.70          | **3 — review**                |

> **`DREDGER 12/1` MUST NOT auto-resolve.** It is a _truncation_, and truncations are exactly the class of error where a confident guess is dangerous — `12/1` could legitimately be a different pump size. It goes to review, where an admin confirms it once.

### §3.2 Rules

- **N1** — Normalization is **pure and deterministic**; identical input always yields identical output.
- **N2** — `unit_aliases.normalized_name` is globally unique `[03 §5.2]`, so one normalized spelling can never point at two canonical types.
- **N3** — The raw spelling is **always retained** (`unit_aliases.raw_name`, plus the verbatim `raw_ingest_rows.payload`).
- **N4** — Normalization **MUST NOT** be used as the storage key for facts; facts reference `unit_type_id`.

## §4 Fuzzy matching

Applied only when normalization yields no exact hit.

### §4.1 Score

```
score(raw, candidate) =
      0.60 × trigram_similarity(normalized_raw, normalized_candidate)
    + 0.25 × prefix_ratio(normalized_raw, normalized_candidate)
    + 0.15 × digit_sequence_match(raw, candidate)
```

| Component              | Purpose                                                                          | Implementation                                                                          |
| ---------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `trigram_similarity`   | General string closeness                                                         | PostgreSQL `pg_trgm similarity()` `[03 §9]`                                             |
| `prefix_ratio`         | Equipment codes share meaningful prefixes (`PC`, `HD`, `MF`)                     | Longest common prefix ÷ longer length                                                   |
| `digit_sequence_match` | Model numbers matter more than letters — `MF420` vs `MF290` must not be confused | 1.0 if extracted digit sequences are equal, 0.5 if one is a prefix of the other, else 0 |

The digit term is what prevents `MFV290C` from matching `MF420EXHV`, and is what keeps `DREDGER 12/1` from being confidently auto-merged with `DREDGER 12/10`.

### §4.2 Decision bands

| Band         | Condition                                                                                                              | Action                                                                              |
| ------------ | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| **Auto-map** | Top score ≥ 0.95 **and** second-best < top − 0.10 **and** the candidate's activity class matches any declared activity | Create alias, resolve, record `audit_events` entry with `auto=true`                 |
| **Review**   | 0.70 ≤ top score < 0.95, **or** two candidates within 0.10 of each other                                               | Create `review_items` with ranked candidates                                        |
| **Unknown**  | Top score < 0.70                                                                                                       | Create `review_items` with no confident candidate; admin may create a new unit type |

Thresholds are configuration values in `app_settings`, not hard-coded constants, so they can be tuned without redeploying.

### §4.3 Guardrails

- **F1** — Auto-mapping across **different activity classes** is forbidden. A dewatering pump name **MUST NOT** auto-map to a hauling unit regardless of score.
- **F2** — Auto-mapping to an **inactive** unit type is forbidden.
- **F3** — Every auto-map is written to the audit trail and is reversible by an admin.
- **F4** — When a raw name has appeared before and was **dismissed**, it does not re-enter the queue; it increments `occurrence_count` on the dismissed item.

## §5 The review queue

### §5.1 Item content

Each `review_items` row presents: the raw name, its normalized form, ranked candidates with score and reason, the occurrence count, the batches and contractors it appeared in, and — where relevant — the quantity at stake, so the admin can see the impact of the decision.

### §5.2 Decisions

| Decision    | Effect                                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------------------------ |
| **Merge**   | Create `unit_aliases(raw_name, normalized_name) → chosen unit_type`. Quarantined rows replay (§7).                 |
| **Create**  | Create a new `unit_types` row plus the alias. Requires activity class, item class, and — for pumps — flow.         |
| **Split**   | The name is real but carries distinct parameters; create `unit_profiles` (§6) and map the alias to type + profile. |
| **Dismiss** | The name is not equipment (e.g. a stray header). Rows stay quarantined; future occurrences do not re-queue.        |

### §5.3 Bulk handling

The queue **SHOULD** support selecting several items with the same suggested target and applying one decision — the case data alone produces six variant spellings, and a real month produces more.

## §6 Same name, different parameters — profile splitting

The expert's second case: _"kalau misal data PA UA-nya yang beda, terus tapi unit type-nya sama, nah itu dibikin aja misalnya KSB 1, KSB 2"_ `[expert #1]`.

```mermaid
flowchart LR
    RAW1["KSB<br/>PA 0.90 · UA 0.63 · flow 200"] --> UT["unit_type: KSB"]
    RAW2["KSB<br/>PA 0.85 · UA 0.55 · flow 100"] --> UT
    UT --> P1["unit_profile: KSB-1<br/>flow 200"]
    UT --> P2["unit_profile: KSB-2<br/>flow 100"]
```

### §6.1 Rules

- **S1** — Splitting **MUST NOT** create a second `unit_types` row for the same physical model. Identity stays with the type; variation lives in `unit_profiles` `[03 §5.2]`.
- **S2** — A profile MAY override `pa`, `ua`, and `flow_m3_per_hr`. Unset fields inherit from the type and the effective SPO record.
- **S3** — For dewatering, **flow is the discriminator** — the expert's point that a pump's meaningful identity is its capacity, not its label `[expert #1]`.
- **S4** — Facts MAY reference a profile (`hourly_facts.unit_profile_id`). When absent, the type-level parameters apply.
- **S5** — Aggregation rolls profiles up into their parent type unless a query explicitly asks for profile detail.

## §7 Replay semantics

When a review decision creates or changes an alias, previously quarantined rows **MUST** be reprocessed.

```mermaid
sequenceDiagram
    participant A as Admin
    participant API as Review API
    participant AL as Alias service
    participant RP as Replay service
    participant DB as Database

    A->>API: POST /review-items/{id}/resolve {decision: merge, unitTypeId}
    API->>AL: create alias(raw, normalized, unitTypeId)
    AL->>DB: INSERT unit_aliases
    AL->>DB: INSERT audit_events (alias.merge)
    API->>RP: replay(normalized_name)
    RP->>DB: SELECT quarantined raw rows matching normalized_name
    loop each affected batch
        RP->>RP: re-run stages 4-6 for those rows
        RP->>DB: INSERT hourly_facts
        RP->>DB: UPDATE ingest_exceptions SET status = 'resolved'
        RP->>DB: recompute roll-ups and fr_results (new version)
    end
    RP-->>API: {rowsReplayed, batchesTouched, factsCreated}
    API-->>A: summary of impact
```

### §7.1 Rules

- **RP1** — Replay is **scoped to quarantined rows** matching the normalized name. It never rewrites already-accepted facts.
- **RP2** — Affected `fr_results` are recomputed as a **new version**; prior versions are retained `[02 §6 I7]`.
- **RP3** — A batch whose last open exception is resolved transitions `needs_review → accepted` `[04 §4]`.
- **RP4** — The response reports the concrete impact — rows, batches, facts — so the admin sees what their decision changed.
- **RP5** — Replay is idempotent: running it twice creates no duplicate facts.

## §8 Conflicting reference values

Distinct from name conflicts: **131 of 524 source entries** in the fuel reference carry more than one Average value — `KSB LCC-H200` appears as 20, 25 and 40 L/hr `[FR-model §9 D8]`. The workbook's `VLOOKUP` silently took whichever row came first. These source entries remain separate from the canonical operational unit registry.

| Rule   | Behaviour                                                                                                                                                                                                             |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **C1** | Seeding retains every source row in `fuel_reference_entries`. Only a deterministic canonical mapping writes the first-match value into `spo_fuel_ranges`, with **all** conflicting values in `source_note` `[03 §10]` |
| **C2** | A conflicted or unresolved reference is flagged in the UI so an admin can resolve it deliberately                                                                                                                     |
| **C3** | Once an admin sets a value, it becomes a new effect-dated `spo_fuel_ranges` row; history is preserved                                                                                                                 |
| **C4** | The engine **MUST NOT** re-derive a value from the reference at calculation time — it reads the effective SPO row, so results stay reproducible                                                                       |

## §9 Performance

Alias resolution runs on every ingested row — roughly 19,200 rows per day.

| Concern                | Mitigation                                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Repeated lookups       | In-memory LRU cache of `normalized_name → unit_type_id`, invalidated when the alias table changes                                     |
| Fuzzy search cost      | Only reached on a cache and exact-lookup miss; backed by GIN trigram indexes `[03 §9]`                                                |
| Batch-level repetition | A batch typically contains a few dozen distinct unit names across thousands of rows — resolve distinct names once per batch, then map |

```yaml
document: 05-unit-alias-resolution
version: 1.0
layers:
  1: canonical_unit_types
  2: alias_table_plus_automatic_matching
  3: human_review_queue
normalization_steps:
  [
    nfkc,
    trim,
    collapse_whitespace,
    uppercase,
    strip_separators,
    strip_class_prefix,
  ]
score_weights:
  trigram_similarity: 0.60
  prefix_ratio: 0.25
  digit_sequence_match: 0.15
thresholds:
  auto_map_min_score: 0.95
  auto_map_min_margin: 0.10
  review_min_score: 0.70
  configurable_via: app_settings
guardrails:
  - no_auto_map_across_activity_class
  - no_auto_map_to_inactive_type
  - all_auto_maps_audited_and_reversible
review_decisions: [merge, create, split, dismiss]
profile_split_discriminator_for_dewatering: flow_m3_per_hr
replay:
  scope: quarantined_rows_only
  creates_new_fr_version: true
  idempotent: true
reference_conflicts:
  conflicted_types: 131
  total_types: 524
  policy: seed_first_match_record_conflicts_admin_resolves
```
