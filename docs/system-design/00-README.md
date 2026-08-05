# System Design — Index and Reading Guide

> **Purpose** — Entry point for the system design of the Kideco Fuel Ratio Monitoring System. Tells you which document defines what, in which order to read them, and the conventions every document follows.
> **Read this if** — you are an engineer or an AI agent about to implement, extend, or review any part of this system.
> **Depends on** — nothing. This is the root document.
> **Defines** — document map, reading orders, writing conventions, terminology-authority rules.

---

## §1 What this system is

A web application used **internally by Kideco (the mine owner)** to monitor the **Fuel Ratio (FR)** — liters of diesel burned per bank cubic meter (BCM) of overburden moved — across multiple mining contractors, broken down by operational activity, and aligned against Standard Operating Parameters (SPO) and production targets.

The business problem, verbatim from the case study: Kideco's 2026 fuel-ratio forecast runs **17% over the annual plan**, exposing the company to inflated fuel-consumption claims from contractors. Root causes identified by Kideco: production equipment running below planned productivity, and an oversized support/dewatering equipment population.

This system replaces a spreadsheet-based, error-prone manual process with an automated, auditable one.

## §2 Upstream sources of truth

These documents are **inputs** to the design and outrank anything written here if they conflict.

| Source | Path | Authority over |
|---|---|---|
| Case study | [`../00_CASE_STUDY.md`](../00_CASE_STUDY.md) | Business problem, hackathon targets |
| Original workbook | `../01_FUEL_RATIO_CALCULATION.xlsx` | Raw organizer-provided data |
| **Verified FR model** | [`../02_FUEL_RATIO_CALCULATION.md`](../02_FUEL_RATIO_CALCULATION.md) | **All formulas, constants, golden values, and the 11-defect register** |
| Fuel reference | [`../03_REFERENCE_FUEL_CONSUMPTION.md`](../03_REFERENCE_FUEL_CONSUMPTION.md) | Per-unit-type fuel consumption seed data (524 types) |
| Expert transcript #1 | [`../transcript/03-transcript-short-discussion-with-domain-expert.md`](../transcript/03-transcript-short-discussion-with-domain-expert.md) | Alias/duplicate intent, input-format role, denominator |
| Expert transcript #2 | [`../transcript/04-transcript-short-discussion-with-domain-expert-2-manual.md`](../transcript/04-transcript-short-discussion-with-domain-expert-2-manual.md) | Roles, ingest cadence, monthly plan, distance semantics, scope boundary |
| Design system | [`../../design-system/DESIGN.md`](../../design-system/DESIGN.md) | Visual language, token rules |
| Design provenance | [`../DESIGN_SYSTEM_PROVENANCE.md`](../DESIGN_SYSTEM_PROVENANCE.md) | What UI code may be reused vs must be written fresh |

## §3 Document map

| # | Document | Defines |
|---|---|---|
| 00 | **`00-README.md`** (this file) | Index, reading orders, conventions |
| 01 | [`01-overview-and-architecture.md`](./01-overview-and-architecture.md) | Goals, scope/non-scope, capability map, system architecture, tech stack |
| 02 | [`02-domain-model-and-glossary.md`](./02-domain-model-and-glossary.md) | Vocabulary, domain entities, **canonical constants**, business invariants |
| 03 | [`03-data-model.md`](./03-data-model.md) | ERD, PostgreSQL DDL, fact grain, indexing and roll-up strategy |
| 04 | [`04-ingest-pipeline.md`](./04-ingest-pipeline.md) | The three ingest doors, pipeline stages, batch lifecycle, Excel template, error taxonomy |
| 05 | [`05-unit-alias-resolution.md`](./05-unit-alias-resolution.md) | Canonical unit registry, normalization, fuzzy matching, review queue |
| 06 | [`06-calculation-engine.md`](./06-calculation-engine.md) | FR formulas, actual vs baseline, cycle-time model, roll-ups, deviation attribution |
| 07 | [`07-analytics-and-forecasting.md`](./07-analytics-and-forecasting.md) | Forecast engine, emission, cost, productivity gap-solver |
| 08 | [`08-llm-insight.md`](./08-llm-insight.md) | Three-layer insight system, LLM guardrails, prompt and output contracts |
| 09 | [`09-api-contract.md`](./09-api-contract.md) | REST conventions, OpenAPI 3.1 specification, error catalogue |
| 10 | [`10-frontend-integration.md`](./10-frontend-integration.md) | Mapping features onto the existing `web/` app, component reuse and gaps |
| 11 | [`11-security-and-audit.md`](./11-security-and-audit.md) | AuthN/AuthZ, RBAC matrix, audit trail, retention |
| 12 | [`12-deployment-and-configuration.md`](./12-deployment-and-configuration.md) | Repo layout, docker-compose, env vars, seeding, demo data generator |
| 13 | [`13-test-specification.md`](./13-test-specification.md) | Server test catalogue A–D with golden values |

### Dependency graph

```mermaid
flowchart TD
    D00["00 README"] --> D01["01 Overview & Architecture"]
    D01 --> D02["02 Domain Model & Glossary"]
    D02 --> D03["03 Data Model"]
    D02 --> D06["06 Calculation Engine"]
    D03 --> D04["04 Ingest Pipeline"]
    D03 --> D05["05 Alias Resolution"]
    D04 --> D05
    D03 --> D06
    D06 --> D07["07 Analytics & Forecasting"]
    D06 --> D08["08 LLM Insight"]
    D07 --> D08
    D04 --> D09["09 API Contract"]
    D05 --> D09
    D06 --> D09
    D07 --> D09
    D08 --> D09
    D09 --> D10["10 Frontend Integration"]
    D09 --> D11["11 Security & Audit"]
    D03 --> D11
    D09 --> D12["12 Deployment & Config"]
    D04 --> D13["13 Test Specification"]
    D05 --> D13
    D06 --> D13
    D11 --> D13
```

## §4 Reading orders by task

Read only what the task needs. Every path starts at `02` because it holds the vocabulary and constants.

| Your task | Read in this order |
|---|---|
| Understand the whole system | 01 → 02 → 03 → 04 → 06 → 09 |
| Implement a database migration | 02 → 03 |
| Implement an API endpoint | 02 → 03 → 09 → 11 |
| Implement or change a formula | 02 → 06 → [`../02_FUEL_RATIO_CALCULATION.md`](../02_FUEL_RATIO_CALCULATION.md) → 13 |
| Implement Excel/CSV import | 02 → 03 → 04 → 05 |
| Implement the alias review queue | 02 → 05 → 09 → 10 |
| Implement forecasting, emission, or cost | 02 → 06 → 07 |
| Implement LLM insight | 02 → 06 → 07 → 08 |
| Build a UI screen | 02 → 09 → 10 → [`../../design-system/DESIGN.md`](../../design-system/DESIGN.md) |
| Write or fix tests | 02 → 06 → 13 |
| Deploy or run the demo | 12 |

## §5 Conventions used in every document

### §5.1 File header block
Every document opens with **Purpose / Read this if / Depends on / Defines**. Use it to decide in seconds whether the file is relevant.

### §5.2 Normative language
- **MUST** — required; violating it breaks correctness, auditability, or an explicit stakeholder decision.
- **SHOULD** — strong recommendation; deviate only with a recorded reason.
- **MAY** — optional.

### §5.3 Section numbering
Sections are numbered `§n` and are **stable**. Cross-references take the form `[03 §7.1]`, meaning document `03`, section `7.1` — in that case the roll-up strategy in [`03-data-model.md`](./03-data-model.md). Do not renumber sections when editing; append instead.

### §5.4 Traceability tags
Non-obvious rules carry their origin inline:

| Tag | Meaning |
|---|---|
| `[FR-model]` | Derived from [`../02_FUEL_RATIO_CALCULATION.md`](../02_FUEL_RATIO_CALCULATION.md) |
| `[expert #1]` / `[expert #2]` | Stated by the Kideco domain experts in the respective transcript |
| `[case study]` | From [`../00_CASE_STUDY.md`](../00_CASE_STUDY.md) |
| `[team]` | A project-team decision recorded during design |

### §5.5 Units
Every numeric column, field, and constant **MUST** state its unit. The canonical units are: `L` (liters), `L/hr`, `L/BCM`, `BCM`, `BCM/hr`, `hr`, `km`, `kg CO₂e`, `IDR`.

### §5.6 Diagrams
All diagrams **MUST** be Mermaid.js in ```mermaid fences (`flowchart`, `erDiagram`, `sequenceDiagram`, `stateDiagram-v2`). No ASCII art, no external images. Rationale: renders on GitHub/VS Code and stays machine-readable as text.

### §5.7 Constants
Numeric constants are defined **once**, in [`02-domain-model-and-glossary.md §5`](./02-domain-model-and-glossary.md). Any other document **MUST** reference them rather than restate a value. If you find a constant duplicated with a different value, `02` wins and the duplicate is a bug.

### §5.8 Machine-readable blocks
Documents that define constants or contracts close with a ```yaml block containing the same information in structured form, for programmatic consumption.

## §6 Terminology authority

If a term is ambiguous, resolve it in this order:

1. [`02-domain-model-and-glossary.md`](./02-domain-model-and-glossary.md) — the project glossary.
2. The expert transcripts — real Kideco usage.
3. [`../02_FUEL_RATIO_CALCULATION.md`](../02_FUEL_RATIO_CALCULATION.md) — the verified model's naming.

Never invent a synonym for an existing glossary term. In particular: the activity names are exactly **Loading, Hauling, Supporting, Dewatering**; the roles are exactly **Admin** and **Operator/Analis**.

## §7 Status and scope of this design

- Target: a hackathon-grade but production-shaped system. Correctness of the FR model and auditability of data handling take priority over feature breadth.
- The equipment population in the source workbook is explicitly labelled `DUMMY` by the organizers. Quantities are sample data, not Kideco's real 2026 fleet.
- Implementation had not started when this design was written. `web/` exists as a UI shell with a real component layer and empty feature pages; `server/` does not exist yet.

```yaml
document: 00-README
version: 1.0
system: kideco_fuel_ratio_monitoring
documents_total: 14
conventions:
  language: english
  diagrams: mermaid_only
  normative_keywords: [MUST, SHOULD, MAY]
  constants_authority: 02-domain-model-and-glossary.md
  section_refs: "[doc §section]"
upstream_authority_order:
  - ../02_FUEL_RATIO_CALCULATION.md
  - ../transcript/04-transcript-short-discussion-with-domain-expert-2-manual.md
  - ../transcript/03-transcript-short-discussion-with-domain-expert.md
  - ../00_CASE_STUDY.md
```
