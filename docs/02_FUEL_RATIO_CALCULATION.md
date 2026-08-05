# Fuel Ratio (FR) Calculation Model — Verified Specification

> **Source:** `01_FUEL_RATIO_CALCULATION.xlsx` (sheets: `Summary v1`, `Equipment Summary`, `Ref_Prodty Hauler per 100mtr`, `Ref_fuel`, `DUMMY DATA`), fully extracted and audited on 2026-08-05.
> **Supplementary source:** [`transcript/03-transcript-short-discussion-with-domain-expert.md`](./transcript/03-transcript-short-discussion-with-domain-expert.md) — domain-expert clarifications (incorporated throughout, marked "per expert").
> **Companion file:** [`03_REFERENCE_FUEL_CONSUMPTION.md`](./03_REFERENCE_FUEL_CONSUMPTION.md) — full deduplicated unit fuel-consumption reference (524 unit types).
> **Business context:** see [`00_CASE_STUDY.md`](./00_CASE_STUDY.md) — PT. X forecasts operational Fuel Ratio **17% over** the annual plan; this workbook is the reference model for an activity-based FR monitoring system.

## 1. Purpose and how to read this document

This document is the **authoritative, machine-friendly restatement** of the fuel-ratio logic in the source workbook. The workbook itself contains broken formulas, misaligned lookup rows, duplicate unit codes, and silent range bugs, so every number here is labeled with one of three statuses:

| Status | Meaning |
|---|---|
| **AS PUBLISHED** | Exactly what the workbook computes today. Reproduced bit-for-bit by independent recomputation. |
| **CORRECTED** | Recomputed after fixing a verified defect (wrong lookup row, name mismatch, truncated range). The defect and fix are always stated. |
| **RECONSTRUCTED** | The workbook value is unrecoverable (`#REF!` — a referenced sheet was deleted); the value was rebuilt from the surviving inputs plus the `Ref_fuel` reference table. Treat as an estimate. |

All defects are cataloged in [§9 Data-quality register](#9-data-quality-register). The equipment population is explicitly labeled **"DUMMY"** in the workbook — treat quantities as placeholder/sample data for the hackathon, not as the real 2026 fleet.

A follow-up discussion with the Kideco domain experts (see transcript link above) clarified three things that this revision incorporates: (1) the duplicate/variant unit names are **intentional test cases** planted by the organizers; (2) the `DUMMY DATA` sheet is an example of the **operational input-data format**, while `Summary v1` is the **calculation target**; (3) the ×1.05 factor in the workbook's denominator is a **writing mistake with no business meaning** — the denominator is simply the annual production target input. Team decision (2026-08-05): **use 86,930,000 BCM as the denominator** for all CORRECTED/RECONSTRUCTED figures; AS PUBLISHED figures still reproduce the workbook's behavior (which includes the erroneous ×1.05).

## 2. Core concept

**Fuel Ratio (FR)** = liters of diesel consumed per bank cubic meter (BCM) of overburden production, in **L/BCM**. The model decomposes total FR by operational activity:

```
Total Activity-based FR (L/BCM) = Loading FR + Hauling FR + Supporting FR + Dewatering FR
```

Two formula families are used (both appear as embedded equation images in `Summary v1` and as live formulas):

### Family A — production-weighted (Loading, Hauling)

Used for primary production equipment, where each unit type has its own productivity:

```
FR = Σᵢ (qᵢ × fᵢ) / Σᵢ (qᵢ × pᵢ)

qᵢ = unit quantity (units)
fᵢ = fuel consumption (L/hr)   ← Ref_fuel "Average" column
pᵢ = productivity (BCM/hr)
```

This is the fleet's aggregate fuel burn rate divided by its aggregate production rate — a fleet-weighted L/BCM.

### Family B — annual fuel over annual production (Supporting, Dewatering)

Used for equipment that supports production but produces no BCM itself. Its annual fuel is spread over the mine's **total** annual production:

```
FR = Σᵢ (qᵢ × EWHᵢ × fᵢ) / Prod_annual

EWH  = effective working hours per unit per year
     = PA × UA × 24 h × 360 days
PA   = Physical Availability
UA   = Utilization of Availability
Prod_annual = 86,930,000 BCM   (annual production target — a plain input)
```

The denominator is the **annual production target** — per the domain expert it is an ordinary input value ("berapa ajalah produksinya"), annual scale. The workbook's cell actually computes `=1.05*86930000 = 91,276,500`, but the expert confirmed the ×1.05 factor is a **writing mistake to ignore** ("abaikan aja"). Final decision: CORRECTED/RECONSTRUCTED figures use **86,930,000 BCM**; only AS PUBLISHED figures keep the workbook's 91,276,500 so they remain bit-for-bit reproductions.

## 3. Global parameters

| Parameter | Value | Applies to | Source |
|---|---:|---|---|
| Annual production target (denominator, **final**) | 86,930,000 BCM | Supporting, Dewatering — all CORRECTED figures | `Summary v1!O26`; ×1.05 dropped per expert |
| Workbook's published denominator | 91,276,500 BCM (`=1.05×86,930,000`) | AS PUBLISHED figures only — ×1.05 is a confirmed mistake (D11) | `Summary v1!O26` |
| Calendar basis | 24 h/day × 360 days/yr | EWH | `Summary v1` M/V columns |
| PA (Physical Availability) | 0.90 | Supporting and Dewatering | `Summary v1` K/T columns |
| UA — Supporting | 0.53 | Supporting EWH | `Summary v1` L column |
| UA — Dewatering | 0.63 | Dewatering EWH | `Summary v1` U column |
| EWH — Supporting | 0.9 × 0.53 × 24 × 360 = **4,121.28 hr/yr/unit** | Supporting | derived |
| EWH — Dewatering | 0.9 × 0.63 × 24 × 360 = **4,898.88 hr/yr/unit** | Dewatering | derived |
| Hauling one-way distance | 3,900 m (3.9 km) | Hauler productivity | `Summary v1!B44` |
| Fuel consumption basis | `Ref_fuel` **Average** L/hr per unit type | all activities | VLOOKUP col E |

## 4. Loading FR

**Formula (Family A):** `FR = Σ(qᵢ×fᵢ) / Σ(qᵢ×pᵢ)` over the loading excavator fleet. Quantities and productivities come from `Equipment Summary`; fuel L/hr from `Ref_fuel` (Average).

### Input fleet

| Unit type | Qty | Fuel (L/hr) | Productivity (BCM/hr) | Note |
|---|---:|---:|---:|---|
| EX2600-6 (HITACHI) | 3 | 187 | 920 | ✅ consistent |
| PC1250-11R | 18 | 59 | 310 | ✅ |
| PC1250SP8 | 12 | 64 | 320 | ✅ |
| PC2000-11R | 18 | 100 | 820 | ✅ |
| PC2000-8 | 16 | 100 | 480 | ✅ |
| PC3400 | 2 | ~~12~~ → **195** | 940 | ⚠️ workbook row misaligned: it looks up fuel for **PC 200-8** (12 L/hr, a small support excavator) but pairs it with PC3400's qty/productivity. `Ref_fuel` lists PC3400 = 195 L/hr. |
| PC3400EX11 | 1 | ~~21~~ → **195** | 1,160 | ⚠️ same misalignment: fuel looked up for **PC300-8** (21 L/hr). No dedicated `Ref_fuel` entry for PC3400EX11 exists; **195 L/hr (PC3400 class) is a flagged estimate**. |

### Result

| Status | Calculation | FR |
|---|---|---:|
| AS PUBLISHED | Σ(q×f)=5,836 L/hr ÷ Σ(q×p)=37,660 BCM/hr | **0.154965 L/BCM** |
| CORRECTED | Σ(q×f)=6,376 L/hr ÷ 37,660 BCM/hr | **0.169304 L/BCM** |

The published value **understates** Loading FR by ~9% because two big excavators were assigned small-excavator fuel burns (defect D2 in §9).

## 5. Hauling FR

**Formula (Family A)**, same shape as Loading. The whole hauler fleet is one class (HD785) at a single assumed haul distance of **3.9 km one-way**.

### Input fleet

| Unit type | Qty | Fuel (L/hr) | Productivity (BCM/hr) |
|---|---:|---:|---:|
| HD785-7 | 400 | 77 | 109.565 (from distance table @ 3.9 km) |
| HD785-8 | 15 | 77 | 109.565 (same) |

Because fuel and productivity are identical for both rows, the weighted formula reduces to `77 / 109.565`.

### Result

| Status | Calculation | FR |
|---|---|---:|
| AS PUBLISHED = CORRECTED | 77 ÷ 109.565217 | **0.702778 L/BCM** |

**Caveats:** (a) the row labels in column A of the workbook (`FM9CT`, `FMX440`) are stale leftovers — the actual lookup keys are HD7857/HD7858; (b) a single fixed distance for all 415 trucks is a strong simplification — Hauling FR is *the* dominant component (≈42% of corrected total) and scales almost linearly with haul distance (see §7).

## 6. Supporting FR

**Formula (Family B):** `FR = Σ(qᵢ × EWH × fᵢ) / 86,930,000`, with EWH = **4,121.28 hr/yr** (PA 0.90, UA 0.53). (AS PUBLISHED figures divide by the workbook's erroneous 91,276,500 — see D11.)

### Input fleet (as listed in `Summary v1`)

| # | Unit type | Qty (published) | Qty (corrected) | Fuel (L/hr) | Annual fuel, corrected qty (L) | In published Σ? |
|--:|---|---:|---:|---:|---:|:--:|
| 1 | CAT14M3 (grader) | 3 | 3 | 16 | 197,821 | ✅ |
| 2 | D155-6 (dozer) | 8 | 8 | 29 ⚠️ borrowed from D155A6A | 956,137 | ✅ |
| 3 | D155A6A | 4 | 4 | 29 | 478,068 | ✅ |
| 4 | D155A6R | 36 | **45** (adds `D155A-6R` spelling variant, qty 9) | 29 | 5,378,270 | ✅ |
| 5 | D375-6 | 10 | 10 | 67 ⚠️ borrowed from D375A6R | 2,761,258 | ✅ |
| 6 | D375A6R | 20 | 20 | 67 | 5,522,515 | ✅ |
| 7 | D85ESS-2 | **0** (name mismatch) | **3** (equipment list spells it `D85ESS2`) | 27 | 333,824 | ✅ |
| 8 | GD825A2 (grader) | 49 | 49 | 29 | 5,856,339 | ✅ |
| 9 | FMX440FT (fuel truck) | 20 | 20 | 44 | 3,626,726 | ❌ excluded |
| 10 | FMX440WT (water truck) | 2 | 2 | 23 | 189,579 | ❌ excluded |
| 11 | HD7857OTD | 0 | 0 (no such unit in equipment list) | 77 ⚠️ borrowed from HD7857WT | 0 | ❌ excluded |
| 12 | HD7857WT (water truck) | 22 | 22 | 77 | 6,981,448 | ❌ excluded |
| 13 | P360CB6X6WT | 6 | 6 | 26 | 642,920 | ❌ excluded |
| 14 | P360CB6X6 | 3 | 3 | 26 ⚠️ borrowed from P360CB6X6WT | 321,460 | ❌ excluded |

**Critical range bug (defect D1):** the workbook's `SUMPRODUCT` covers only table rows 1–8 above (spreadsheet rows 26–33). Rows 9–14 are listed in the table but **silently excluded** from the published Supporting FR.

### Result

| Status | Annual fuel (L) | Denominator (BCM) | FR |
|---|---:|---:|---:|
| AS PUBLISHED (rows 1–8 only, mismatched names → 0 qty) | 20,074,755 | 91,276,500 | **0.219933 L/BCM** |
| CORRECTED (all 14 rows + qty fixes + final denominator) | 33,246,366 | 86,930,000 | **0.382450 L/BCM** |

The published value understates Supporting FR by **~42%** (range bug + name mismatches + wrong denominator). Additionally, the table itself covers only part of the Supporting fleet in `Equipment Summary` — coal/mud/support excavators (PC200SC ×9, PC300 ×61, PC400 ×3, PC400DF ×6, PC800SC ×2, PC8508R1 ×1, PC850SP8 ×2) and several fuel trucks (P360CB8X4 ×3, P380CB6X6 ×3, FM9 ×3) — 93 units in total — are omitted entirely (defect D6). The CORRECTED figure fixes the model's internal errors but does **not** extend coverage beyond the units the model chose to include.

## 7. Dewatering FR — RECONSTRUCTED

**Formula (Family B):** `FR = Σ(qᵢ × EWH × fᵢ) / 86,930,000`, with EWH = **4,898.88 hr/yr** (PA 0.90, UA 0.63).

**The workbook's dewatering branch is entirely broken:** every fuel-consumption lookup is `=VLOOKUP(...,#REF!,5,)` — the sheet they pointed to was deleted — so Dewatering FR and Total FR both evaluate to `#REF!`. The unit list, quantities, and EWH survive; fuel values below were **reconstructed** by matching each pump's descriptive lookup label (still present in the workbook's column Q) against `Ref_fuel`.

### Input fleet (all fuel values RECONSTRUCTED)

| # | Unit code | Matched `Ref_fuel` entry | Qty (published) | Qty (corrected) | Fuel (L/hr) | Annual fuel, corrected qty (L) |
|--:|---|---|---:|---:|---:|---:|
| 1 | DNDLSA6X8 | PUMP, KSB, LSA 6X6-25, CAT C27 | 6 | 6 | 40 | 1,175,731 |
| 2 | DREDGER 12/10 | Dredger | **0** (name mismatch) | **2** (equipment list truncates to `DREDGER 12/1`) | 75 | 734,832 |
| 3 | DREDGERPUMP | DREDGERPUMP12/10 (Mud Pump) | 7 | 7 | 64 | 2,194,698 |
| 4 | DRHY85160B | DRHY85/160B (Dragflow) | 9 | 9 | 45 | 1,984,046 |
| 5 | EGS380-6 | GENSET, KOMATSU, EGS380-6 | 3 | 3 | 10 | 146,966 |
| 6 | EWP420 | EWP420 (Warman) | 40 | 40 | 40 | 7,838,208 |
| 7 | KSB | KSB LCC-H200 | 6 | 6 | 25 ⚠️ conflicting refs: 20/25/40 | 734,832 |
| 8 | MEB420EXHV | MEB-420EXHV (Multiflo) | 30 | 30 | 40 | 5,878,656 |
| 9 | MF420E | MF420EX | 12 | **15** (adds `MF-420E` variant, qty 3) | 40 | 2,939,328 |
| 10 | MF420EX | MF420EX | 6 | 6 | 40 | 1,175,731 |
| 11 | MF420EXHV | MF420EXHV | 20 | 20 | 40 ⚠️ long-form entry `PUMP, MULTIFLO, MF420EXHV, CAT C27` says 45 | 3,919,104 |
| 12 | MFV290 | MFV290C | 2 | 2 | 13 | 127,371 |
| 13 | MFV290C | MFV290C | 4 | 4 | 13 | 254,742 |
| 14 | MFV420EXHV | MFV420EXHV | 20 | 20 | 40 | 3,919,104 |
| 15 | RF85MW | RF-85MW (booster) | 10 | **15** (adds `RF-85MW` variant, qty 5) | 50 | 3,674,160 |

### Result

| Status | Fleet size | Annual fuel (L) | FR (÷ 86,930,000) |
|---|---:|---:|---:|
| AS PUBLISHED | — | — | **`#REF!` (broken)** |
| RECONSTRUCTED, published quantities | 175 | 34,150,092 | **0.392846 L/BCM** |
| RECONSTRUCTED + qty fixes | 185 | 36,697,510 | **0.422150 L/BCM** |

## 8. Hauler productivity model (`Ref_Prodty Hauler per 100mtr`)

Cycle-time model for the HD785 hauler; this is where Hauling productivity (BCM/hr) comes from as a function of one-way haul distance.

### Constants

| Parameter | Value |
|---|---:|
| Payload capacity | 42 BCM/trip |
| Load time (fixed) | 3.3 min = 0.055 hr |
| Dump time (fixed) | 0.5 min = 0.008333 hr |
| Haul speed (loaded) | 25 km/h |
| Return speed (empty) | 35 km/h |
| First & last 200 m of each leg | 10 km/h (both directions) |

### Formula

For one-way distance `D` km (with `D ≥ 0.4`; mid-segment `M = D − 0.4`):

```
haul_time   = 0.2/10 + M/25 + 0.2/10          (hr)
return_time = 0.2/10 + M/35 + 0.2/10          (hr)
cycle_time  = 0.055 + haul_time + 0.008333 + return_time
Productivity (BCM/hr) = 42 / cycle_time
```

### Lookup table (condensed; source table runs 0.5–10.4 km in 0.1 km steps)

| One-way distance (km) | Productivity (BCM/hr) |
|---:|---:|
| 0.5 | 279.64 |
| 1.0 | 227.67 |
| 1.5 | 191.99 |
| 2.0 | 165.98 |
| 2.5 | 146.17 |
| 3.0 | 130.59 |
| 3.5 | 118.01 |
| **3.9 (model's assumption)** | **109.57** |
| 4.0 | 107.64 |
| 4.5 | 98.95 |
| 5.0 | 91.55 |
| 6.0 | 79.65 |
| 7.0 | 70.48 |
| 8.0 | 63.21 |
| 9.0 | 57.30 |
| 10.0 | 52.39 |

Intermediate distances can be computed exactly with the formula above (the table is its tabulation, verified to reproduce 109.565217 at 3.9 km).

## 9. Data-quality register

Defects found in the source workbook, verified by independent recomputation. **D1–D3 change results materially.**

| ID | Location | Defect | Impact | Resolution in this document |
|---|---|---|---|---|
| D1 | `Summary v1!P26` | Supporting `SUMPRODUCT` range covers only 8 of the 14 listed rows (rows 26–33; rows 34–39 with the water/fuel trucks excluded). | The range bug alone hides ~37% of listed supporting fuel (20.07 M vs 31.84 M L/yr, before qty fixes). | CORRECTED value sums all 14 rows. |
| D2 | `Summary v1!E31:E32` | Loading fuel lookups keyed on wrong labels: PC3400 gets PC 200-8's 12 L/hr; PC3400EX11 gets PC300-8's 21 L/hr. | Loading FR understated ~9%. | CORRECTED uses PC3400 = 195 L/hr for both (flagged estimate for PC3400EX11). |
| D3 | `Summary v1` cols W (dewatering) | All dewatering fuel lookups reference a deleted sheet → `#REF!`; Dewatering and Total FR uncomputable. | Total FR broken in workbook. | RECONSTRUCTED from `Ref_fuel` (§7). |
| D4 | `Summary v1!I32`, `R27` | Lookup names don't match `Equipment Summary` spellings: `D85ESS-2` vs `D85ESS2` (3 units), `DREDGER 12/10` vs `DREDGER 12/1` (2 units); `HD7857OTD` doesn't exist in the equipment list at all. | Those units silently contribute qty 0. | CORRECTED quantities restore them (HD7857OTD stays 0 — nothing to restore). |
| D5 | `Equipment Summary` | Duplicate unit codes under variant spellings: `RF85MW`/`RF-85MW`, `MF420E`/`MF-420E`, `D155A6R`/`D155A-6R`, `FM9`/`FM9␠` (trailing space). SUMIFs catch only one spelling. | Undercounted fleets in Supporting/Dewatering. | CORRECTED quantities merge variants (45 D155A6R, 15 MF420E, 15 RF85MW). |
| D6 | `Summary v1` Supporting table | Covers only a subset of `Equipment Summary`'s Supporting fleet — omits 93 units (coal/mud/support excavators, 3 fuel-truck types, FM9). | Supporting FR still incomplete even after correction. | Documented; **not** extended (would change model scope). |
| D7 | `Summary v1` N/W columns | Proxy fuel values: D155-6 borrows D155A6A's rate, D375-6 borrows D375A6R's, P360CB6X6 borrows the WT variant's, HD7857OTD borrows HD7857WT's. | Minor; rates are for similar machines. | Kept, flagged ⚠️ in tables. |
| D8 | `Ref_fuel` | 1,154 rows collapse to 524 distinct types; **131 types carry conflicting Average values** (e.g. `KSB LCC-H200`: 20/25/40; generic `Water Pump`: 2–40). VLOOKUP silently returns the first match. | Any lookup against a conflicted type is arbitrary. | First-match value used (matching workbook behavior); every conflict flagged in `03_REFERENCE_FUEL_CONSUMPTION.md`. |
| D9 | `Summary v1!A46:A49` | Stale labels (`FM9CT`, `FMX440`) in the Hauling block's first column. | Cosmetic; actual keys in col C are correct. | Ignored. |
| D10 | `Equipment Summary` vs `DUMMY DATA` | Two mutually inconsistent fleet lists coexist (e.g. 415 vs 233 haul trucks; different loader mix and fuel rates). | Ambiguity about which fleet is "the" input. | **Resolved per expert:** they serve different roles — `DUMMY DATA` is an example of the operational *input* format; `Summary v1`/`Equipment Summary` define the calculation target (§11). |
| D11 | `Summary v1!O26` | Denominator formula `=1.05*86930000` embeds a ×1.05 multiplier. | Inflates the denominator, deflating Supporting/Dewatering FR by ~5%. | **Confirmed a writing mistake by the domain expert ("abaikan aja")** — CORRECTED figures use 86,930,000 BCM; a monitoring system must treat the production target as a plain user input with no hidden multiplier. |

> **Note on intent (per expert):** the name-duplication and aliasing defects (D4, D5, D8) are **intentional test cases** planted by the organizers to mirror real vendor-data messiness — "ada case kemungkinan unit type-nya sama datanya beda, atau sebaliknya datanya beda namanya sama." A solution is expected to handle both directions: merge different names that denote the same unit, and split same-named units whose parameters (PA/UA/flow) differ. For dewatering pumps, the meaningful identity is **capacity/flow**, not the type name.

## 10. Results summary and management interpretation

### Final figures

| Component | AS PUBLISHED (workbook, ÷ 91,276,500) | CORRECTED / RECONSTRUCTED (÷ 86,930,000) | Formula family |
|---|---:|---:|---|
| Loading FR | 0.154965 | 0.169304 | A (production-weighted) |
| Hauling FR | 0.702778 | 0.702778 | A |
| Supporting FR | 0.219933 | 0.382450 | B (annual fuel / annual production) |
| Dewatering FR | `#REF!` | 0.422150 (reconstructed) | B |
| **Total Activity-based FR** | **`#REF!`** (≈1.4518 if dewatering is reconstructed with published quantities and the workbook's own denominator) | **≈ 1.6767 L/BCM** | — |

Hauling is the largest single component (≈42% of the corrected total) and is highly sensitive to haul distance; Supporting + Dewatering together contribute ≈48%, driven by fleet size × EWH, which is exactly the "high support/dewatering population" problem named in the case study.

### Management interpretation rules (from `Summary v1` rows 58–62, verbatim intent)

How the Operational Fuel Ratio helps management analyze:

1. **Productivity ↑ ⇒ FR ↓** — reflects **contractor performance** (more BCM per liter burned).
2. **Unit population ↑ ⇒ FR ↑** — reflects **infrastructure performance** (more idle/support machinery per BCM).
3. **Fuel consumption ↑ ⇒ FR ↑** — reflects **equipment condition/age**.

These are the three monitoring levers the hackathon system should expose: compare actual productivity, population, and per-unit burn rate against the Standard Operating Parameters (SPO) baselines in this document.

## 11. Input-data format example (`DUMMY DATA` sheet)

**Role clarified by the domain expert:** this sheet is an example of the **operational input data** ("data inputan biasanya") that a fuel-ratio monitoring system would ingest — a reference for filling fuel-consumption figures — while `Summary v1` is the calculation **target**. The expected architecture therefore is: *ingest data shaped like this sheet → compute FR shaped like Summary*. The fractional fuel rates suggest telemetry-derived averages (vs `Equipment Summary`'s planning placeholders), and it is intentionally inconsistent with `Equipment Summary` (e.g. 233 haul trucks vs 415; PC2000 at 125 L/hr vs 100). It is not referenced by any workbook formula. Full content:

| Unit | Qty | Activity | Fuel (L/hr) |
|---|---:|---|---:|
| HT 2600 | 1 | LOADING | 190 |
| PC 1250 | 7 | LOADING | 93.33 |
| PC 1250_Mud | 1 | LOADING | 97.58 |
| PC 2000 | 16 | LOADING | 125 |
| PC 2000_Mud | 1 | LOADING | 125 |
| PC 3400 | 1 | LOADING | 195.63 |
| PC200 | 6 | LOADING | 10.85 |
| PC300 | 20 | LOADING | 24.32 |
| HD785-7 | 205 | HAULING | 75 |
| HD785-7MUD | 28 | HAULING | 75 |
| DT OTHER | 18 | HAULING | 22.48 |
| Booster Pump | 7 | DEWATERING | 50 |
| Dragflow | 4 | DEWATERING | 45 |
| Dredger | 17 | DEWATERING | 75 |
| Water Pump | 85 | DEWATERING | 40 |
| Small Pump | 3 | DEWATERING | 12.5 |
| MID DRILLING | 1 | SUPPORT | 54.17 |
| SMALL DRILLING | 4 | SUPPORT | 28.06 |
| Dozer155 | 23 | SUPPORT | 31.67 |
| Dozer375 | 9 | SUPPORT | 65.75 |
| Dozer85ES | 6 | SUPPORT | 29.51 |
| Grader16M | 0 | SUPPORT | 31 |
| Grader535 | 0 | SUPPORT | 14.33 |
| Grader705 | 0 | SUPPORT | 21.63 |
| BUS | 58 | SUPPORT | 6.47 |
| Compactor | 5 | SUPPORT | 13.44 |
| Compressor | 36 | SUPPORT | 11.41 |
| CraneTruck | 10 | SUPPORT | 27.29 |
| Forklift | 10 | SUPPORT | 18.23 |
| FuelTruck | 17 | SUPPORT | 23.25 |
| Genset | 4 | SUPPORT | 8.46 |
| LubeTruck | 15 | SUPPORT | 25.33 |
| LV | 177 | SUPPORT | 1 |
| MMU | 6 | SUPPORT | 11 |
| Otherunit | 2 | SUPPORT | 13.23 |
| Towerlamp | 82 | SUPPORT | 2.54 |
| WTDT | 1 | SUPPORT | 26.70 |
| WTHD | 14 | SUPPORT | 75.99 |

*(Fuel values rounded to 2 decimals; DEWATERING here notably matches the fuel rates used to reconstruct §7 — e.g. Booster 50, Dragflow 45, Dredger 75, Water Pump 40 — which corroborates the reconstruction.)*

## 12. Machine-readable summary

```yaml
model: activity_based_fuel_ratio
units: L_per_BCM
source: 01_FUEL_RATIO_CALCULATION.xlsx
supplementary_source: transcript/03-transcript-short-discussion-with-domain-expert.md
extracted: 2026-08-05
production:
  annual_target_bcm: 86930000        # FINAL denominator (team decision 2026-08-05); plain user input, annual
  workbook_denominator_bcm: 91276500 # =1.05*86930000 — the x1.05 is a confirmed mistake (D11); AS PUBLISHED only
ewh:
  hours_per_day: 24
  days_per_year: 360
  supporting: { pa: 0.90, ua: 0.53, hours_per_year: 4121.28 }
  dewatering: { pa: 0.90, ua: 0.63, hours_per_year: 4898.88 }
hauling:
  truck_class: HD785
  capacity_bcm_per_trip: 42
  load_min: 3.3
  dump_min: 0.5
  haul_speed_kmh: 25
  return_speed_kmh: 35
  endzone_m: 200          # first & last 200 m each leg
  endzone_speed_kmh: 10
  assumed_distance_km: 3.9
  productivity_bcm_per_hr: 109.565217
formulas:
  loading_hauling: "FR = sum(q_i*f_i) / sum(q_i*p_i)"
  supporting_dewatering: "FR = sum(q_i*EWH*f_i) / annual_target_bcm"
results:
  as_published:            # workbook values, defects included (denominator 91,276,500)
    loading: 0.154965
    hauling: 0.702778
    supporting: 0.219933   # range bug D1: only 8 of 14 rows summed
    dewatering: null       # '#REF!' — broken (D3)
    total: null
  corrected:               # defects D1-D5 + D11 fixed; dewatering reconstructed; denominator 86,930,000
    loading: 0.169304
    hauling: 0.702778
    supporting: 0.382450
    dewatering: 0.422150   # RECONSTRUCTED estimate
    total: 1.676682
caveats:
  - equipment quantities are workbook 'DUMMY' placeholder data
  - dewatering fuel rates reconstructed from Ref_fuel (workbook lookups broken)
  - supporting table omits 93 supporting units present in Equipment Summary (D6)
  - single fixed 3.9 km haul distance for entire 415-truck fleet
  - 131 of 524 Ref_fuel unit types have conflicting L/hr values (see 03_REFERENCE_FUEL_CONSUMPTION.md)
  - per expert - name duplication (D4/D5/D8) is an intentional test case; systems must support alias merge/split
  - per expert - DUMMY DATA sheet is the input-data format example; Summary v1 is the calculation target
  - production target is a plain annual user input; never apply a hidden x1.05 multiplier (D11)
```
